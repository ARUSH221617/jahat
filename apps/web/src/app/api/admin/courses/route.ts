import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { invalidateCacheTag } from "@/lib/cache";
import { courseSchema, courseUpdateSchema } from "@/lib/validations";
import { generateSlug } from "@/lib/utils";
import { auth } from "@/lib/auth";

export async function GET(request: NextRequest) {
  try {
    // Verify admin / staff session (fallback to auth() if headers missing)
    let userRole = request.headers.get("x-user-role");
    if (!userRole) {
      const session = await auth();
      userRole = session?.user?.role || null;
    }

    if (!userRole) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { searchParams } = new URL(request.url);
    const id = searchParams.get("id");
    if (id) {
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
                orderBy: { order: "asc" }
              }
            },
            orderBy: { order: "asc" }
          }
        },
      });
      if (!course) {
        return NextResponse.json({ error: "Course not found" }, { status: 404 });
      }
      const currencySetting = await db.setting.findUnique({
        where: { key: "currency" }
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
    }

    const page = parseInt(searchParams.get("page") || "1");
    const limit = parseInt(searchParams.get("limit") || "10");
    const search = searchParams.get("search") || "";

    const skip = (page - 1) * limit;

    // Get courses with optional search on the product parent
    const courses = await db.course.findMany({
      where: {
        product: {
          OR: [
            { title: { contains: search } },
            { description: { contains: search } },
          ],
        }
      },
      skip,
      take: limit,
      orderBy: { product: { createdAt: "desc" } },
      include: {
        product: { include: { tags: { select: { id: true, name: true, slug: true } } } },
        instructor: true,
        grade: true,
        category: true,
      },
    });

    // Get total count for pagination
    const totalCount = await db.course.count({
      where: {
        product: {
          OR: [
            { title: { contains: search } },
            { description: { contains: search } },
          ],
        }
      },
    });

    const currencySetting = await db.setting.findUnique({
      where: { key: "currency" }
    });
    const currency = currencySetting?.value || "IRR";

    const mappedCourses = courses.map((c) => {
      const featuresData = c.features;
      let discountPercent = null;
      let discountPrice = null;
      let featuresList = featuresData;

      if (featuresData && typeof featuresData === "object" && !Array.isArray(featuresData)) {
        const obj = featuresData as any;
        discountPercent = obj.discountPercent ?? null;
        discountPrice = obj.discountPrice ?? null;
        featuresList = obj.items ?? [];
      }

      return {
        id: c.id,
        productId: c.productId,
        title: c.product?.title || "",
        slug: c.product?.slug || "",
        description: c.product?.description || "",
        price: c.product?.price || 0,
        discountPercent,
        discountPrice,
        thumbnail: c.product?.thumbnail || "",
        duration: c.duration,
        grade: c.grade?.name || null,
        gradeId: c.gradeId || (c.grade ? c.grade.id : ""),
        instructorId: c.instructorId,
        instructor: c.instructor,
        category: c.category?.name || "Unknown",
        categoryId: c.categoryId || (c.category ? c.category.id : ""),
        tags: c.product?.tags?.map((t) => t.id) || [],
        features: featuresList,
        currency,
        createdAt: c.product?.createdAt || new Date(),
        updatedAt: c.product?.updatedAt || new Date(),
      };
    });

    invalidateCacheTag("courses");
    invalidateCacheTag("landing");

    return NextResponse.json({
      courses: mappedCourses,
      pagination: {
        page,
        limit,
        totalCount,
        totalPages: Math.ceil(totalCount / limit),
      },
    });
  } catch (error) {
    console.error("Error fetching courses:", error);
    return NextResponse.json({ error: "Failed to fetch courses" }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  try {
    // Verify admin session
    let userRole = request.headers.get("x-user-role");
    let userId = request.headers.get("x-user-id");
    if (!userRole || !userId) {
      const session = await auth();
      userRole = session?.user?.role || null;
      if (!userId && session?.user?.id) {
        userId = session.user.id;
      }
    }

    if (!userRole) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const body = await request.json();

    const result = courseSchema.safeParse(body);
    if (!result.success) {
      return new Response(
        JSON.stringify({ error: "Validation failed", details: result.error.format() }),
        {
          status: 400,
          headers: { "Content-Type": "application/json" },
        }
      );
    }

    const {
      title,
      description,
      slug: rawSlug,
      instructorId: rawInstructorId,
      price,
      discountPercent,
      discountPrice,
      categoryId,
      duration,
      gradeId,
      thumbnail,
      targetAudience,
      features,
      videoUrl,
      gallery,
      selectedComments,
      ratingMode,
      manualRating,
      tags,
      chapters
    } = result.data;

    const tagIds = Array.isArray(tags)
      ? tags.map((t) => (typeof t === "string" ? t : t.id)).filter(Boolean)
      : undefined;

    let instructorId = rawInstructorId?.trim() ? rawInstructorId.trim() : undefined;
    if (!instructorId) {
      if (userId) {
        instructorId = userId;
      } else {
        const defaultAdmin = await db.user.findFirst({
          where: { role: { in: ["ADMIN", "WRITER", "SUPER_WRITER"] } },
          orderBy: { createdAt: "asc" },
        }) || await db.user.findFirst({ orderBy: { createdAt: "asc" } });
        if (defaultAdmin) {
          instructorId = defaultAdmin.id;
        }
      }
    }

    if (!instructorId) {
      return new Response(
        JSON.stringify({
          error: "Validation failed",
          details: {
            instructorId: { _errors: ["Instructor is required"] },
          },
        }),
        {
          status: 400,
          headers: { "Content-Type": "application/json" },
        }
      );
    }

    // Generate slug from title if not provided
    const slug = rawSlug?.trim()
      ? rawSlug.trim()
      : generateSlug(title);

    // 1. Create parent Product
    const product = await db.product.create({
      data: {
        title,
        slug,
        description,
        price,
        thumbnail: thumbnail || "",
        type: "COURSE",
        ...(tagIds && tagIds.length > 0
          ? { tags: { connect: tagIds.map((tagId) => ({ id: tagId })) } }
          : {}),
      }
    });

    const featuresPayload = features || discountPercent !== undefined || discountPrice !== undefined
      ? {
          items: Array.isArray(features) ? features : (features as any)?.items || [],
          discountPercent: discountPercent !== undefined && discountPercent !== null ? Number(discountPercent) : null,
          discountPrice: discountPrice !== undefined && discountPrice !== null ? Number(discountPrice) : null,
        }
      : null;

    // Build chapters nested create payload if chapters are provided
    const chaptersCreatePayload = chapters && Array.isArray(chapters) && chapters.length > 0
      ? {
          create: chapters.map((ch) => ({
            title: ch.title,
            description: ch.description || null,
            order: ch.order || 0,
            lessons: ch.lessons && Array.isArray(ch.lessons) && ch.lessons.length > 0
              ? {
                  create: ch.lessons.map((les) => ({
                    title: les.title,
                    description: les.description || null,
                    thumbnailImage: les.thumbnailImage || null,
                    videoUrl: les.videoUrl || null,
                    duration: les.duration || 0,
                    order: les.order || 0,
                  }))
                }
              : undefined,
          }))
        }
      : undefined;

    // 2. Create Course subtype record with nested chapters & lessons
    const course = await db.course.create({
      data: {
        duration,
        instructorId,
        productId: product.id,
        gradeId: gradeId || null,
        categoryId: categoryId || null,
        targetAudience: targetAudience || null,
        features: featuresPayload ? JSON.parse(JSON.stringify(featuresPayload)) : null,
        videoUrl: videoUrl || null,
        gallery: gallery ? JSON.parse(JSON.stringify(gallery)) : null,
        selectedComments: selectedComments ? JSON.parse(JSON.stringify(selectedComments)) : null,
        ratingMode: ratingMode || "approved_comments",
        manualRating: manualRating !== undefined ? manualRating : 5.0,
        chapters: chaptersCreatePayload,
      },
      include: {
        product: true,
        instructor: true,
        grade: true,
        category: true,
      }
    });

    const currencySetting = await db.setting.findUnique({ where: { key: "currency" } });
    const currency = currencySetting?.value || "IRR";

    const mappedCourse = {
      id: course.id,
      title: course.product.title,
      slug: course.product.slug,
      description: course.product.description,
      price: course.product.price,
      thumbnail: course.product.thumbnail,
      duration: course.duration,
      grade: course.grade?.name || null,
      gradeId: course.gradeId || "",
      instructorId: course.instructorId,
      instructor: course.instructor,
      category: course.category?.name || "Unknown",
      categoryId: course.categoryId || "",
      currency,
      createdAt: course.product.createdAt,
      updatedAt: course.product.updatedAt,
    };

    invalidateCacheTag("courses");
    invalidateCacheTag("landing");

    return new Response(JSON.stringify(mappedCourse), {
      status: 201,
      headers: { "Content-Type": "application/json" },
    });
  } catch (error: any) {
    console.error("Error creating course:", error);
    if (error?.code === "P2003") {
      return new Response(
        JSON.stringify({
          error: "Validation failed",
          details: {
            instructorId: { _errors: ["Selected instructor does not exist"] },
          },
        }),
        {
          status: 400,
          headers: { "Content-Type": "application/json" },
        }
      );
    }
    return new Response(JSON.stringify({ error: "Failed to create course" }), {
      status: 500,
      headers: { "Content-Type": "application/json" },
    });
  }
}

export async function PUT(request: NextRequest) {
  try {
    // Verify admin session
    let userRole = request.headers.get("x-user-role");
    if (!userRole) {
      const session = await auth();
      userRole = session?.user?.role || null;
    }

    if (!userRole) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const body = await request.json();

    const result = courseUpdateSchema.safeParse(body);
    if (!result.success) {
       return new Response(
        JSON.stringify({ error: "Validation failed", details: result.error.format() }),
        {
          status: 400,
          headers: { "Content-Type": "application/json" },
        }
      );
    }

    const {
      id,
      title,
      description,
      slug: rawSlug,
      instructorId,
      price,
      discountPercent,
      discountPrice,
      categoryId,
      duration,
      gradeId,
      thumbnail,
      targetAudience,
      features,
      videoUrl,
      gallery,
      selectedComments,
      ratingMode,
      manualRating,
      tags,
      chapters
    } = result.data;

    const tagIds = Array.isArray(tags)
      ? tags.map((t) => (typeof t === "string" ? t : t.id)).filter(Boolean)
      : undefined;

    // Fetch existing course to get productId and current product details
    const existingCourse = await db.course.findUnique({
      where: { id },
      include: { product: true }
    });

    if (!existingCourse) {
      return new Response(JSON.stringify({ error: "Course not found" }), {
        status: 404,
        headers: { "Content-Type": "application/json" },
      });
    }

    // Generate slug if empty or missing, using new title or existing title
    const slug = rawSlug?.trim()
      ? rawSlug.trim()
      : generateSlug(title || existingCourse.product?.title || "");

    // 1. Update parent Product
    await db.product.update({
      where: { id: existingCourse.productId },
      data: {
        title: title || undefined,
        slug: slug || undefined,
        description: description || undefined,
        price: price !== undefined ? price : undefined,
        thumbnail: thumbnail || undefined,
        ...(tagIds !== undefined
          ? { tags: { set: tagIds.map((tagId) => ({ id: tagId })) } }
          : {}),
      }
    });

    // Merge features payload with discount if provided
    let featuresPayload: any = undefined;
    if (features !== undefined || discountPercent !== undefined || discountPrice !== undefined) {
      const existingFeatures = existingCourse.features as any;
      const currentItems = Array.isArray(features)
        ? features
        : Array.isArray(existingFeatures)
          ? existingFeatures
          : existingFeatures?.items || [];
      const currentDiscountPercent = discountPercent !== undefined
        ? (discountPercent !== null ? Number(discountPercent) : null)
        : existingFeatures?.discountPercent ?? null;
      const currentDiscountPrice = discountPrice !== undefined
        ? (discountPrice !== null ? Number(discountPrice) : null)
        : existingFeatures?.discountPrice ?? null;

      featuresPayload = {
        items: currentItems,
        discountPercent: currentDiscountPercent,
        discountPrice: currentDiscountPrice,
      };
    }

    // 2. Update Course subtype
    const updatedCourse = await db.course.update({
      where: { id },
      data: {
        instructorId: instructorId || undefined,
        duration: duration || undefined,
        gradeId: gradeId !== undefined ? (gradeId || null) : undefined,
        categoryId: categoryId !== undefined ? (categoryId || null) : undefined,
        targetAudience: targetAudience !== undefined ? targetAudience : undefined,
        features: featuresPayload !== undefined ? JSON.parse(JSON.stringify(featuresPayload)) : undefined,
        videoUrl: videoUrl !== undefined ? videoUrl : undefined,
        gallery: gallery !== undefined ? (gallery ? JSON.parse(JSON.stringify(gallery)) : null) : undefined,
        selectedComments: selectedComments !== undefined ? (selectedComments ? JSON.parse(JSON.stringify(selectedComments)) : null) : undefined,
        ratingMode: ratingMode !== undefined ? ratingMode : undefined,
        manualRating: manualRating !== undefined ? manualRating : undefined,
      },
      include: {
        product: true,
        instructor: true,
        grade: true,
        category: true,
      }
    });

    // 3. Update Chapters and Lessons if provided
    if (chapters !== undefined && Array.isArray(chapters)) {
      // Delete existing chapters (which cascade deletes lessons)
      await db.courseChapter.deleteMany({
        where: { courseId: id }
      });

      // Re-create chapters and lessons
      for (const ch of chapters) {
        const lessonsData = Array.isArray(ch.lessons)
          ? ch.lessons.map((les: any) => ({
              title: les.title,
              description: les.description || null,
              thumbnailImage: les.thumbnailImage || null,
              videoUrl: les.videoUrl || null,
              duration: les.duration || 0,
              order: les.order || 0,
            }))
          : [];

        await db.courseChapter.create({
          data: {
            title: ch.title,
            description: ch.description || null,
            order: ch.order || 0,
            courseId: id,
            lessons: lessonsData.length > 0 ? { create: lessonsData } : undefined,
          }
        });
      }
    }

    const currencySetting = await db.setting.findUnique({ where: { key: "currency" } });
    const currency = currencySetting?.value || "IRR";

    const mappedCourse = {
      id: updatedCourse.id,
      title: updatedCourse.product.title,
      slug: updatedCourse.product.slug,
      description: updatedCourse.product.description,
      price: updatedCourse.product.price,
      thumbnail: updatedCourse.product.thumbnail,
      duration: updatedCourse.duration,
      grade: updatedCourse.grade?.name || null,
      gradeId: updatedCourse.gradeId || "",
      instructorId: updatedCourse.instructorId,
      instructor: updatedCourse.instructor,
      category: updatedCourse.category?.name || "Unknown",
      categoryId: updatedCourse.categoryId || "",
      currency,
      createdAt: updatedCourse.product.createdAt,
      updatedAt: updatedCourse.product.updatedAt,
    };

    invalidateCacheTag("courses");
    invalidateCacheTag("landing");

    return new Response(JSON.stringify(mappedCourse), {
      status: 200,
      headers: { "Content-Type": "application/json" },
    });
  } catch (error) {
    console.error("Error updating course:", error);
    return new Response(JSON.stringify({ error: "Failed to update course" }), {
      status: 500,
      headers: { "Content-Type": "application/json" },
    });
  }
}

export async function DELETE(request: NextRequest) {
  try {
    // Verify admin session
    let userRole = request.headers.get("x-user-role");
    if (!userRole) {
      const session = await auth();
      userRole = session?.user?.role || null;
    }

    if (!userRole) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { searchParams } = new URL(request.url);
    const id = searchParams.get("id");

    if (!id) {
      return NextResponse.json({ error: "شناسه دوره الزامی است" }, { status: 400 });
    }

    // Fetch course to get productId
    const course = await db.course.findUnique({
      where: { id },
    });

    if (!course) {
      return NextResponse.json({ error: "دوره مورد نظر یافت نشد" }, { status: 404 });
    }

    await db.$transaction(async (tx) => {
      // Clean up certificates
      await tx.certificate.deleteMany({ where: { courseId: id } });

      // Clean up order items linked to the product
      if (course.productId) {
        await tx.orderItem.deleteMany({ where: { productId: course.productId } });
        // Delete parent product (which cascades course if configured, or delete both)
        await tx.course.deleteMany({ where: { id } });
        await tx.product.deleteMany({ where: { id: course.productId } });
      } else {
        await tx.course.delete({ where: { id } });
      }
    });

    invalidateCacheTag("courses");
    invalidateCacheTag("landing");

    return NextResponse.json(
      { message: "دوره با موفقیت حذف شد" },
      { status: 200 }
    );
  } catch (error: any) {
    console.error("Error deleting course:", error);
    return NextResponse.json(
      { error: error?.message || "خطا در حذف دوره آموزشی" },
      { status: 500 }
    );
  }
}
