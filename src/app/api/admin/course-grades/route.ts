import { auth } from "@/lib/auth";
import { db } from "@/lib/db";
import { NextRequest, NextResponse } from "next/server";

export async function GET(request: NextRequest) {
  try {
    const session = await auth();
    if (!session || (session.user.role !== "admin" && session.user.role !== "ADMIN")) {
      return new NextResponse("Unauthorized", { status: 401 });
    }

    const grades = await db.courseGrade.findMany({
      orderBy: { name: "asc" },
    });

    return NextResponse.json(grades);
  } catch (error) {
    console.error("[COURSE_GRADES_GET]", error);
    return new NextResponse("Internal Error", { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  try {
    const session = await auth();
    if (!session || (session.user.role !== "admin" && session.user.role !== "ADMIN")) {
      return new NextResponse("Unauthorized", { status: 401 });
    }

    const body = await request.json();
    const { name, slug: rawSlug } = body;

    if (!name || name.trim() === "") {
      return NextResponse.json({ error: "Name is required" }, { status: 400 });
    }

    const slug = rawSlug && rawSlug.trim() !== ""
      ? rawSlug.toLowerCase().replace(/[^a-z0-9\u0600-\u06FF]+/gi, '-').replace(/^-+|-+$/g, '')
      : name.toLowerCase().replace(/[^a-z0-9\u0600-\u06FF]+/gi, '-').replace(/^-+|-+$/g, '');

    const grade = await db.courseGrade.create({
      data: { name, slug },
    });

    return NextResponse.json(grade);
  } catch (error) {
    console.error("[COURSE_GRADES_POST]", error);
    return new NextResponse("Internal Error", { status: 500 });
  }
}
