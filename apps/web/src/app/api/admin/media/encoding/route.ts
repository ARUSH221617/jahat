import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { auth } from "@/lib/auth";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  try {
    let userRole = request.headers.get("x-user-role");
    if (!userRole) {
      const session = await auth();
      userRole = session?.user?.role || null;
    }

    if (!userRole) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { searchParams } = new URL(request.url);
    const status = searchParams.get("status") || "ALL";
    const search = searchParams.get("search") || "";
    const page = parseInt(searchParams.get("page") || "1");
    const limit = parseInt(searchParams.get("limit") || "15");
    const skip = (page - 1) * limit;

    // 1. Build where clause
    const where: any = {};

    if (status !== "ALL") {
      where.status = status;
    }

    if (search.trim()) {
      where.OR = [
        { title: { contains: search.trim() } },
        { originalFilename: { contains: search.trim() } },
        { rawS3Key: { contains: search.trim() } },
        {
          lesson: {
            OR: [
              { title: { contains: search.trim() } },
              {
                chapter: {
                  OR: [
                    { title: { contains: search.trim() } },
                    {
                      course: {
                        product: {
                          title: { contains: search.trim() },
                        },
                      },
                    },
                  ],
                },
              },
            ],
          },
        },
      ];
    }

    // 2. Fetch Assets & Total Count
    const [assets, totalCount, statsCounts, allDurationAndSize] = await Promise.all([
      db.mediaAsset.findMany({
        where,
        skip,
        take: limit,
        orderBy: { createdAt: "desc" },
        include: {
          lesson: {
            select: {
              id: true,
              title: true,
              duration: true,
              chapter: {
                select: {
                  id: true,
                  title: true,
                  course: {
                    select: {
                      id: true,
                      product: {
                        select: {
                          title: true,
                        },
                      },
                    },
                  },
                },
              },
            },
          },
        },
      }),
      db.mediaAsset.count({ where }),
      db.mediaAsset.groupBy({
        by: ["status"],
        _count: {
          _all: true,
        },
      }),
      db.mediaAsset.aggregate({
        _sum: {
          durationSec: true,
          fileSize: true,
        },
      }),
    ]);

    // 3. Process Stats
    const stats: Record<string, number> = {
      TOTAL: 0,
      READY: 0,
      PROCESSING: 0,
      QUEUED: 0,
      FAILED: 0,
      UPLOADING: 0,
      DRAFT: 0,
    };

    let totalAllAssets = 0;
    statsCounts.forEach((group) => {
      stats[group.status] = group._count._all;
      totalAllAssets += group._count._all;
    });
    stats.TOTAL = totalAllAssets;

    const formattedAssets = assets.map((asset) => ({
      id: asset.id,
      title: asset.title,
      originalFilename: asset.originalFilename,
      rawS3Key: asset.rawS3Key,
      hlsMasterUrl: asset.hlsMasterUrl,
      thumbnailUrl: asset.thumbnailUrl,
      storyboardVttUrl: asset.storyboardVttUrl,
      durationSec: asset.durationSec,
      fileSize: asset.fileSize ? asset.fileSize.toString() : "0",
      resolutions: asset.resolutions,
      status: asset.status,
      encodingProgress: asset.encodingProgress,
      errorMessage: asset.errorMessage,
      createdAt: asset.createdAt,
      updatedAt: asset.updatedAt,
      lesson: asset.lesson
        ? {
            id: asset.lesson.id,
            title: asset.lesson.title,
            chapterTitle: asset.lesson.chapter?.title || null,
            courseId: asset.lesson.chapter?.course?.id || null,
            courseTitle: asset.lesson.chapter?.course?.product?.title || null,
          }
        : null,
    }));

    return NextResponse.json({
      assets: formattedAssets,
      pagination: {
        page,
        limit,
        totalCount,
        totalPages: Math.ceil(totalCount / limit) || 1,
      },
      stats: {
        ...stats,
        totalDurationSec: allDurationAndSize._sum.durationSec || 0,
        totalFileSizeBytes: allDurationAndSize._sum.fileSize ? allDurationAndSize._sum.fileSize.toString() : "0",
      },
    });
  } catch (error: any) {
    console.error("Error fetching media encoding list:", error);
    return NextResponse.json(
      { error: error.message || "Failed to fetch transcoding assets" },
      { status: 500 }
    );
  }
}

export async function DELETE(request: NextRequest) {
  try {
    let userRole = request.headers.get("x-user-role");
    if (!userRole) {
      const session = await auth();
      userRole = session?.user?.role || null;
    }

    if (!userRole) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { searchParams } = new URL(request.url);
    const assetId = searchParams.get("assetId");

    if (!assetId) {
      return NextResponse.json({ error: "assetId is required" }, { status: 400 });
    }

    await db.mediaAsset.delete({
      where: { id: assetId },
    });

    return NextResponse.json({ success: true, message: "Asset deleted successfully" });
  } catch (error: any) {
    console.error("Error deleting media asset:", error);
    return NextResponse.json(
      { error: error.message || "Failed to delete media asset" },
      { status: 500 }
    );
  }
}
