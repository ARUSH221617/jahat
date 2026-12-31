import sharp from "sharp";
import { auth } from "@/lib/auth";
import { db } from "@/lib/db";
import { hasPermission } from "@/lib/permissions";

type Context = {
  params: Promise<{ submissionId: string; questionId: string }>;
};
const missing = () => new Response(null, { status: 404 });
export async function GET(_: Request, { params }: Context) {
  const user = (await auth())?.user;
  if (!user?.id) return missing();
  const key = await params;
  const attempt = await db.examSubmission.findUnique({
    where: { id: key.submissionId },
    select: { userId: true, submittedAt: true },
  });
  if (!attempt) return missing();
  if (user.id !== attempt.userId) {
    const viewer = await db.user.findUnique({
      where: { id: user.id },
      select: { role: true },
    });
    if (
      !attempt.submittedAt ||
      !viewer ||
      !(await hasPermission(viewer.role, "exams.access"))
    )
      return missing();
  }
  const file = await db.examPaper.findUnique({
    where: { submissionId_questionId: key },
  });
  if (!file) return missing();
  return new Response(new Uint8Array(file.image), {
    headers: {
      "Content-Type": "image/jpeg",
      "X-Content-Type-Options": "nosniff",
      "Cache-Control": "private, no-store",
      "Cross-Origin-Resource-Policy": "same-origin",
    },
  });
}

export async function POST(request: Request, { params }: Context) {
  const userId = (await auth())?.user?.id;
  if (
    !userId ||
    request.headers.get("sec-fetch-site") !== "same-origin" ||
    request.headers.get("x-student-upload") !== "1"
  )
    return missing();
  const size = Number(request.headers.get("content-length"));
  if (!Number.isInteger(size) || size <= 0 || size > 4194304)
    return new Response(null, { status: 413 });
  const key = await params;
  const active = await db.examSubmission.findFirst({
    where: {
      id: key.submissionId,
      userId,
      submittedAt: null,
      exam: {
        questions: {
          some: { id: key.questionId, submissionType: "PAPER_UPLOAD" },
        },
      },
    },
    select: { startedAt: true, exam: { select: { durationMin: true } } },
  });
  if (!active) return missing();
  let image: Buffer;
  try {
    const buffer = Buffer.from(await request.arrayBuffer());
    if (buffer.length !== size) throw Error("size");
    const input = sharp(buffer, { limitInputPixels: 16000000 });
    if (
      !["jpeg", "png", "webp"].includes((await input.metadata()).format || "")
    )
      throw Error("format");
    image = await input
      .rotate()
      .resize({
        width: 2200,
        height: 2200,
        fit: "inside",
        withoutEnlargement: true,
      })
      .jpeg({ quality: 85 })
      .toBuffer();
    if (image.length > 4194304) throw Error("size");
  } catch {
    return new Response(null, { status: 415 });
  }
  const saved = await db.$transaction(async (tx) => {
    const result = await tx.examSubmission.updateMany({
      where: { id: key.submissionId, userId, submittedAt: null },
      data: { updatedAt: new Date() },
    });
    if (
      !result.count ||
      (active.exam.durationMin > 0 &&
        Date.now() >=
          active.startedAt.getTime() + active.exam.durationMin * 60000)
    )
      return false;
    const uploadedFileUrl =
      "/api/learn/paper/" + key.submissionId + "/" + key.questionId;
    const where = { submissionId_questionId: key };
    await tx.questionAnswer.upsert({
      where,
      create: { ...key, uploadedFileUrl },
      update: { uploadedFileUrl },
    });
    await tx.examPaper.upsert({
      where,
      create: { ...key, image },
      update: { image },
    });
    return true;
  });
  return new Response(null, { status: saved ? 204 : 409 });
}
