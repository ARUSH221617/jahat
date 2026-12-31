import { entitledOrder } from "@/lib/enrollment";
import { auth } from "@/lib/auth";
import { db } from "@/lib/db";
import { NextResponse } from "next/server";

export async function GET() {
  const session = await auth();
  if (!session?.user?.id) {
    return new NextResponse("Unauthorized", { status: 401 });
  }

  try {
    const orders = await db.order.findMany({
      where: {
        userId: session.user.id,
        ...entitledOrder,
      },
      include: {
        items: {
          include: {
            product: {
              include: {
                courses: {
                  include: {
                    instructor: {
                      select: {
                        name: true,
                      },
                    },
                  },
                },
                bundleItems: {
                  include: {
                    courses: {
                      include: {
                        instructor: {
                          select: {
                            name: true,
                          },
                        },
                      },
                    },
                  },
                },
              },
            },
          },
        },
      },
    });

    const coursesMap = new Map();

    const addCourseToMap = (course: any, productTitle: string, thumbnail?: string) => {
      if (!coursesMap.has(course.id)) {
        coursesMap.set(course.id, {
          id: course.id,
          title: productTitle || "دوره آموزشی",
          instructor: course.instructor?.name || "مدرس جهت",
          duration: course.duration,
          thumbnail: thumbnail || "/images/math_course_card.jpg",
          progress: 0,
          completedLessons: 0,
          lessonsCount: 12,
          lastAccessed: "به‌تازگی",
        });
      }
    };

    for (const order of orders) {
      for (const item of order.items) {
        const product = item.product;
        if (product.type === "COURSE" && product.courses) {
          for (const course of product.courses) {
            addCourseToMap(course, product.title, product.thumbnail);
          }
        } else if (product.type === "BUNDLE" && product.bundleItems) {
          for (const bp of product.bundleItems) {
            if (bp.courses) {
              for (const course of bp.courses) {
                addCourseToMap(course, bp.title || product.title, bp.thumbnail || product.thumbnail);
              }
            }
          }
        }
      }
    }

    return NextResponse.json(Array.from(coursesMap.values()));
  } catch (error) {
    console.error("Error fetching user courses:", error);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}
