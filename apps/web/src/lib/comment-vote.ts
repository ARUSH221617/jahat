import { db } from "@/lib/db";
import { Prisma } from "@prisma/client";
import crypto from "crypto";

export interface CommentVoteStats {
  likes: number;
  dislikes: number;
  userVote: "LIKE" | "DISLIKE" | null;
}

/**
 * Retrieves like/dislike counts and user's vote for multiple comments in a single batch query.
 * Resilient to database errors by returning zero counts if query fails.
 */
export async function getBatchCommentVoteStats(
  commentIds: string[],
  userId?: string | null
): Promise<Record<string, CommentVoteStats>> {
  const result: Record<string, CommentVoteStats> = {};

  if (!commentIds || commentIds.length === 0) {
    return result;
  }

  // Pre-populate with default zero stats
  for (const id of commentIds) {
    result[id] = { likes: 0, dislikes: 0, userVote: null };
  }

  if (typeof db.$queryRaw !== "function") {
    return result;
  }

  try {
    // 1. Fetch aggregated like and dislike counts for all requested comments
    const countRows = await db.$queryRaw<
      Array<{
        commentId: string;
        likes: string | number | bigint;
        dislikes: string | number | bigint;
      }>
    >`
      SELECT 
        "commentId",
        COUNT(CASE WHEN "type" = 'LIKE'::"VoteType" THEN 1 END) as likes,
        COUNT(CASE WHEN "type" = 'DISLIKE'::"VoteType" THEN 1 END) as dislikes
      FROM "CommentVote"
      WHERE "commentId" IN (${Prisma.join(commentIds)})
      GROUP BY "commentId"
    `;

    for (const row of countRows) {
      if (result[row.commentId]) {
        result[row.commentId].likes = Number(row.likes || 0);
        result[row.commentId].dislikes = Number(row.dislikes || 0);
      }
    }

    // 2. If authenticated user provided, fetch their votes
    if (userId) {
      const userRows = await db.$queryRaw<
        Array<{
          commentId: string;
          type: string;
        }>
      >`
        SELECT "commentId", "type"::text as "type"
        FROM "CommentVote"
        WHERE "userId" = ${userId} AND "commentId" IN (${Prisma.join(commentIds)})
      `;

      for (const row of userRows) {
        if (result[row.commentId]) {
          result[row.commentId].userVote =
            row.type === "DISLIKE" ? "DISLIKE" : "LIKE";
        }
      }
    }
  } catch (error) {
    console.warn("Failed to query CommentVote stats (falling back to 0):", error);
  }

  return result;
}

/**
 * Retrieves vote stats for a single comment.
 */
export async function getCommentVoteStats(
  commentId: string,
  userId?: string | null
): Promise<CommentVoteStats> {
  const batch = await getBatchCommentVoteStats([commentId], userId);
  return batch[commentId] || { likes: 0, dislikes: 0, userVote: null };
}

/**
 * Submits or toggles a vote on a comment.
 * If user votes the same type again, it un-votes (toggles off).
 * If user votes different type, it switches the vote.
 */
export async function submitCommentVote(
  commentId: string,
  userId: string,
  rawType: string
): Promise<CommentVoteStats> {
  // Verify comment exists
  const comment = await db.comment.findUnique({
    where: { id: commentId },
    select: { id: true },
  });

  if (!comment) {
    throw new Error("Comment not found");
  }

  const normalized = (rawType || "LIKE").toString().toUpperCase();

  // Find existing vote
  const existingRows = await db.$queryRaw<
    Array<{ id: string; type: string }>
  >`
    SELECT "id", "type"::text as "type"
    FROM "CommentVote"
    WHERE "userId" = ${userId} AND "commentId" = ${commentId}
    LIMIT 1
  `;
  const existingVote = existingRows[0] || null;

  let newUserVote: "LIKE" | "DISLIKE" | null = null;

  if (normalized === "UNLIKE" || normalized === "NONE") {
    // Explicit removal
    if (existingVote) {
      await db.$executeRaw`
        DELETE FROM "CommentVote"
        WHERE "userId" = ${userId} AND "commentId" = ${commentId}
      `;
    }
    newUserVote = null;
  } else {
    const voteType = normalized === "DISLIKE" ? "DISLIKE" : "LIKE";

    if (existingVote && existingVote.type === voteType) {
      // Toggle off when clicking same vote
      await db.$executeRaw`
        DELETE FROM "CommentVote"
        WHERE "userId" = ${userId} AND "commentId" = ${commentId}
      `;
      newUserVote = null;
    } else if (existingVote && existingVote.type !== voteType) {
      // Switch vote
      await db.$executeRaw`
        UPDATE "CommentVote"
        SET "type" = ${voteType}::"VoteType", "updatedAt" = CURRENT_TIMESTAMP
        WHERE "userId" = ${userId} AND "commentId" = ${commentId}
      `;
      newUserVote = voteType;
    } else {
      // Insert new vote
      const newId = crypto.randomUUID();
      await db.$executeRaw`
        INSERT INTO "CommentVote" ("id", "commentId", "userId", "type", "createdAt", "updatedAt")
        VALUES (${newId}, ${commentId}, ${userId}, ${voteType}::"VoteType", CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)
      `;
      newUserVote = voteType;
    }
  }

  // Query updated totals
  const countRows = await db.$queryRaw<
    Array<{
      likes: string | number | bigint;
      dislikes: string | number | bigint;
    }>
  >`
    SELECT 
      COUNT(CASE WHEN "type" = 'LIKE'::"VoteType" THEN 1 END) as likes,
      COUNT(CASE WHEN "type" = 'DISLIKE'::"VoteType" THEN 1 END) as dislikes
    FROM "CommentVote"
    WHERE "commentId" = ${commentId}
  `;

  const counts = countRows[0] || { likes: 0, dislikes: 0 };

  return {
    likes: Number(counts.likes || 0),
    dislikes: Number(counts.dislikes || 0),
    userVote: newUserVote,
  };
}
