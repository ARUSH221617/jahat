import { NextRequest, NextResponse } from 'next/server';
import { db } from '@/lib/db';

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;

    let course = await db.course.findUnique({
      where: {
        id: id,
      },
      include: {
        product: true,
        instructor: {
          select: {
            name: true,
            avatar: true,
          }
        },
        level: true,
        category: true,
        chapters: {
          include: {
            lessons: {
              orderBy: { order: "asc" }
            }
          },
          orderBy: { order: "asc" }
        }
      }
    });

    // Fallback: search by product slug
    if (!course) {
      course = await db.course.findFirst({
        where: {
          product: {
            slug: id,
          }
        },
        include: {
          product: true,
          instructor: {
            select: {
              name: true,
              avatar: true,
            }
          },
          level: true,
          category: true,
          chapters: {
            include: {
              lessons: {
                orderBy: { order: "asc" }
              }
            },
            orderBy: { order: "asc" }
          }
        }
      });
    }

    if (!course) {
      return NextResponse.json(
        { error: 'Course not found' },
        { status: 404 }
      );
    }

    const currencySetting = await db.setting.findUnique({
      where: { key: "currency" }
    });
    const currency = currencySetting?.value || "IRR";

    // Calculate rating based on ratingMode
    let calculatedRating = course.manualRating || 5.0;

    if (course.ratingMode === "approved_comments") {
      const approvedComments = await db.comment.findMany({
        where: {
          type: "course",
          connectId: course.id,
          status: "APPROVED",
          rating: { not: null },
        },
        select: { rating: true },
      });
      if (approvedComments.length > 0) {
        const sum = approvedComments.reduce((acc, c) => acc + (c.rating || 0), 0);
        calculatedRating = parseFloat((sum / approvedComments.length).toFixed(1));
      }
    } else if (course.ratingMode === "all_comments") {
      const allComments = await db.comment.findMany({
        where: {
          type: "course",
          connectId: course.id,
          rating: { not: null },
        },
        select: { rating: true },
      });
      if (allComments.length > 0) {
        const sum = allComments.reduce((acc, c) => acc + (c.rating || 0), 0);
        calculatedRating = parseFloat((sum / allComments.length).toFixed(1));
      }
    }

    const mappedCourse = {
      id: course.id,
      rating: calculatedRating,
      ratingMode: course.ratingMode,
      manualRating: course.manualRating,
      title: course.product.title,
      slug: course.product.slug,
      description: course.product.description,
      price: course.product.price,
      thumbnail: course.product.thumbnail,
      duration: course.duration,
      instructor: course.instructor,
      category: course.category?.name || "Unknown",
      level: course.level.name,
      grade: course.grade,
      targetAudience: course.targetAudience,
      features: course.features,
      videoUrl: course.videoUrl,
      gallery: course.gallery,
      selectedComments: course.selectedComments,
      chapters: course.chapters,
      currency,
      createdAt: course.product.createdAt,
      updatedAt: course.product.updatedAt,
    };

    return NextResponse.json(mappedCourse);
  } catch (error) {
    console.error('Error fetching course:', error);
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    );
  }
}
