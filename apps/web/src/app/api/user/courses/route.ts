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
        status: "SUCCESS",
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
              },
            },
          },
        },
      },
    });

    const coursesMap = new Map();

    for (const order of orders) {
      for (const item of order.items) {
        const product = item.product;
        if (product.type === "COURSE") {
          if (product.courses && product.courses.length > 0) {
            for (const course of product.courses) {
              if (!coursesMap.has(course.id)) {
                coursesMap.set(course.id, {
                  id: course.id,
                  title: product.title,
                  instructor: course.instructor?.name || "مدرس جهت",
                  duration: course.duration,
                  thumbnail: product.thumbnail || "/images/math_course_card.jpg",
                  // TODO: Implement dynamic course progress tracker (connect to database-backed progress table later)
                  progress: 0,
                  completedLessons: 0,
                  lessonsCount: 12,
                  lastAccessed: "به‌تازگی",
                });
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
