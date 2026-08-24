import { db } from "@/lib/db";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";

const courseGradeSchema = z.object({
  id: z.string().optional(),
  name: z.string().min(1, "Name is required"),
  slug: z.string().optional().or(z.literal("")),
  description: z.string().optional().or(z.literal("")),
});

function normalizeSlug(rawSlug: unknown, name: string) {
  const slugSource = typeof rawSlug === "string" && rawSlug.trim() !== "" ? rawSlug : name;
  return slugSource
    .toLowerCase()
    .replace(/[^a-z0-9\u0600-\u06FF]+/gi, "-")
    .replace(/^-+|-+$/g, "");
}

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const id = searchParams.get("id");
    const isAll = searchParams.get("all") === "true";
    const hasLimit = searchParams.has("limit");
    const page = parseInt(searchParams.get("page") || "1");
    const limit = isAll ? 100 : hasLimit ? parseInt(searchParams.get("limit")!) : 100;
    const search = searchParams.get("search") || "";

    if (id) {
      const grade = await db.courseGrade.findUnique({
        where: { id },
      });

      if (!grade) {
        return NextResponse.json({ error: "Grade not found" }, { status: 404 });
      }

      return NextResponse.json(grade);
    }

    const skip = (page - 1) * limit;

    const where = search
      ? {
          OR: [
            { name: { contains: search, mode: "insensitive" as const } },
            { slug: { contains: search, mode: "insensitive" as const } },
          ],
        }
      : undefined;

    const [grades, totalCount] = await Promise.all([
      db.courseGrade.findMany({
        where,
        orderBy: { name: "asc" },
        skip,
        take: limit,
        include: {
          _count: {
            select: { courses: true },
          },
        },
      }),
      db.courseGrade.count({ where }),
    ]);

    return NextResponse.json({
      grades,
      pagination: {
        page,
        limit,
        totalCount,
        totalPages: Math.ceil(totalCount / limit),
      },
    });
  } catch (error) {
    console.error("[COURSE_GRADES_GET]", error);
    return new NextResponse("Internal Error", { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const parseResult = courseGradeSchema.safeParse(body);

    if (!parseResult.success) {
      return NextResponse.json(
        { error: "Validation failed", details: parseResult.error.format() },
        { status: 400 },
      );
    }

    const { name, slug: rawSlug, description } = parseResult.data;
    const slug = normalizeSlug(rawSlug, name);

    const grade = await db.courseGrade.create({
      data: { name, slug, description: description || null },
    });

    return NextResponse.json(grade, { status: 201 });
  } catch (error) {
    console.error("[COURSE_GRADES_POST]", error);
    return new NextResponse("Internal Error", { status: 500 });
  }
}

export async function PUT(request: NextRequest) {
  try {
    const body = await request.json();
    const parseResult = courseGradeSchema.safeParse(body);

    if (!parseResult.success || !parseResult.data.id) {
      return NextResponse.json(
        { error: "Validation failed", details: parseResult.error?.format() },
        { status: 400 },
      );
    }

    const { id, name, slug: rawSlug, description } = parseResult.data;
    const slug = normalizeSlug(rawSlug, name);

    const existing = await db.courseGrade.findUnique({
      where: { id },
    });

    if (!existing) {
      return NextResponse.json({ error: "Grade not found" }, { status: 404 });
    }

    const updated = await db.courseGrade.update({
      where: { id },
      data: {
        name,
        slug,
        description: description || null,
      },
    });

    return NextResponse.json(updated);
  } catch (error) {
    console.error("[COURSE_GRADES_PUT]", error);
    return new NextResponse("Internal Error", { status: 500 });
  }
}

export async function DELETE(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const id = searchParams.get("id");

    if (!id) {
      return NextResponse.json({ error: "شناسه پایه تحصیلی الزامی است" }, { status: 400 });
    }

    const existing = await db.courseGrade.findUnique({
      where: { id },
      include: { _count: { select: { courses: true } } },
    });

    if (!existing) {
      return NextResponse.json({ error: "پایه تحصیلی یافت نشد" }, { status: 404 });
    }

    if (existing._count.courses > 0) {
      return NextResponse.json(
        { error: `این پایه تحصیلی به ${existing._count.courses} دوره متصل است. ابتدا دوره‌ها را تغییر دهید.` },
        { status: 400 },
      );
    }

    await db.courseGrade.delete({ where: { id } });

    return NextResponse.json({ message: "پایه تحصیلی با موفقیت حذف شد" });
  } catch (error: any) {
    console.error("[COURSE_GRADES_DELETE]", error);
    return NextResponse.json(
      { error: error?.message || "خطا در حذف پایه تحصیلی" },
      { status: 500 },
    );
  }
}
