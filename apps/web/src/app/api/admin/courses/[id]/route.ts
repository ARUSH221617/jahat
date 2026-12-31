import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { auth } from "@/lib/auth";

export const dynamic = "force-dynamic";

interface RouteParams {
  params: Promise<{ id: string }>;
}

export async function GET(request: NextRequest, { params }: RouteParams) {
  try {
    let userRole = request.headers.get("x-user-role");
    if (!userRole) {
      const session = await auth();
      userRole = session?.user?.role || null;
    }

    if (!userRole) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { id } = await params;

    const course = await db.course.findUnique({
      where: { id },
      include: {
        product: { include: { tags: { select: { id: true, name: true, slug: true } } } },
        instructor: true,
        grade: true,
        category: true,
        chapters: {
          include: {
            lessons: {
              orderBy: { order: "asc" },
            },
          },
          orderBy: { order: "asc" },
        },
      },
    });

    if (!course) {
      return NextResponse.json({ error: "Course not found" }, { status: 404 });
    }

    const currencySetting = await db.setting.findUnique({
      where: { key: "currency" },
    });
    const currency = currencySetting?.value || "IRR";

    const featuresData = course.features;
    let discountPercent = null;
    let discountPrice = null;
    let featuresList = featuresData;

    if (featuresData && typeof featuresData === "object" && !Array.isArray(featuresData)) {
      const obj = featuresData as any;
      discountPercent = obj.discountPercent ?? null;
      discountPrice = obj.discountPrice ?? null;
      featuresList = obj.items ?? [];
    }

    return NextResponse.json({
      id: course.id,
      productId: course.productId,
      title: course.product?.title || "",
      slug: course.product?.slug || "",
      description: course.product?.description || "",
      price: course.product?.price || 0,
      discountPercent,
      discountPrice,
      thumbnail: course.product?.thumbnail || "",
      duration: course.duration,
      grade: course.grade?.name || null,
      gradeId: course.gradeId || (course.grade ? course.grade.id : ""),
      instructorId: course.instructorId,
      instructor: course.instructor,
      category: course.category?.name || "Unknown",
      categoryId: course.categoryId || (course.category ? course.category.id : ""),
      tags: course.product?.tags?.map((t) => t.id) || [],
      targetAudience: course.targetAudience,
      features: featuresList,
      videoUrl: course.videoUrl,
      gallery: course.gallery,
      selectedComments: course.selectedComments,
      ratingMode: course.ratingMode,
      manualRating: course.manualRating,
      chapters: course.chapters,
      currency,
      createdAt: course.product?.createdAt || new Date(),
      updatedAt: course.product?.updatedAt || new Date(),
    });
  } catch (error: any) {
    console.error("Error fetching course details:", error);
    return NextResponse.json(
      { error: error.message || "Failed to fetch course details" },
      { status: 500 }
    );
  }
}
