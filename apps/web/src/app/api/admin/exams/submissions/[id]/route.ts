import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { auth } from "@/lib/auth";

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    let userRole = request.headers.get("x-user-role");
    if (!userRole) {
      const session = await auth();
      userRole = session?.user?.role || null;
    }
    if (!userRole) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const submission = await db.examSubmission.findUnique({
      where: { id },
      include: {
        user: {
          select: {
            id: true,
            name: true,
            mobile: true,
            avatar: true,
          },
        },
        exam: {
          include: {
            course: {
              include: {
                product: {
                  select: {
                    id: true,
                    title: true,
                    thumbnail: true,
                  },
                },
              },
            },
            questions: {
              orderBy: { order: "asc" },
            },
          },
        },
        answers: {
          include: {
            question: true,
          },
        },
      },
    });

    if (!submission) {
      return NextResponse.json({ error: "پاسخنامه یافت نشد" }, { status: 404 });
    }

    return NextResponse.json(submission);
  } catch (error: any) {
    console.error("Error fetching single submission:", error);
    return NextResponse.json({ error: "خطا در دریافت جزئیات آزمون کاربر" }, { status: 500 });
  }
}
