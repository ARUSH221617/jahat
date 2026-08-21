import { db } from "@/lib/db";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";

const contentCategorySchema = z.object({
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
    const page = parseInt(searchParams.get("page") || "1");
    const limit = parseInt(searchParams.get("limit") || "10");
    const search = searchParams.get("search") || "";

    if (id) {
      const category = await db.contentCategory.findUnique({
        where: { id },
      });

      if (!category) {
        return NextResponse.json({ error: "Category not found" }, { status: 404 });
      }

      return NextResponse.json(category);
    }

    const skip = (page - 1) * limit;

    const where = search
      ? {
          OR: [
            { name: { contains: search, mode: "insensitive" } },
            { slug: { contains: search, mode: "insensitive" } },
          ],
        }
      : undefined;

    const [categories, totalCount] = await Promise.all([
      db.contentCategory.findMany({
        where,
        orderBy: { name: "asc" },
        skip,
        take: limit,
      }),
      db.contentCategory.count({ where }),
    ]);

    return NextResponse.json({
      categories,
      pagination: {
        page,
        limit,
        totalCount,
        totalPages: Math.ceil(totalCount / limit),
      },
    });
  } catch (error) {
    console.error("[CONTENT_CATEGORIES_GET]", error);
    return new NextResponse("Internal Error", { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const parseResult = contentCategorySchema.safeParse(body);

    if (!parseResult.success) {
      return NextResponse.json(
        { error: "Validation failed", details: parseResult.error.format() },
        { status: 400 },
      );
    }

    const { name, slug: rawSlug, description } = parseResult.data;
    const slug = normalizeSlug(rawSlug, name);

    const category = await db.contentCategory.create({
      data: { name, slug, description: description || null },
    });

    return NextResponse.json(category, { status: 201 });
  } catch (error) {
    console.error("[CONTENT_CATEGORIES_POST]", error);
    return new NextResponse("Internal Error", { status: 500 });
  }
}

export async function PUT(request: NextRequest) {
  try {
    const body = await request.json();
    const parseResult = contentCategorySchema.safeParse(body);

    if (!parseResult.success || !parseResult.data.id) {
      return NextResponse.json(
        { error: "Validation failed", details: parseResult.error.format() },
        { status: 400 },
      );
    }

    const { id, name, slug: rawSlug, description } = parseResult.data;
    const slug = normalizeSlug(rawSlug, name);

    const existingCategory = await db.contentCategory.findUnique({
      where: { id },
    });

    if (!existingCategory) {
      return NextResponse.json({ error: "Category not found" }, { status: 404 });
    }

    const updatedCategory = await db.contentCategory.update({
      where: { id },
      data: {
        name,
        slug,
        description: description || null,
      },
    });

    return NextResponse.json(updatedCategory);
  } catch (error) {
    console.error("[CONTENT_CATEGORIES_PUT]", error);
    return new NextResponse("Internal Error", { status: 500 });
  }
}

export async function DELETE(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const id = searchParams.get("id");

    if (!id) {
      return NextResponse.json({ error: "شناسه دسته‌بندی الزامی است" }, { status: 400 });
    }

    const existingCategory = await db.contentCategory.findUnique({
      where: { id },
    });

    if (!existingCategory) {
      return NextResponse.json({ error: "دسته‌بندی یافت نشد" }, { status: 404 });
    }

    await db.$transaction(async (tx) => {
      // Unlink category from courses, books, and podcasts
      await tx.course.updateMany({
        where: { categoryId: id },
        data: { categoryId: null },
      });

      await tx.book.updateMany({
        where: { categoryId: id },
        data: { categoryId: null },
      });

      await tx.podcast.updateMany({
        where: { categoryId: id },
        data: { categoryId: null },
      });

      // Disconnect implicit many-to-many products
      await tx.contentCategory.update({
        where: { id },
        data: { products: { set: [] } },
      });

      await tx.contentCategory.delete({
        where: { id },
      });
    });

    return NextResponse.json({ message: "دسته‌بندی با موفقیت حذف شد" });
  } catch (error: any) {
    console.error("[CONTENT_CATEGORIES_DELETE]", error);
    return NextResponse.json(
      { error: error?.message || "خطا در حذف دسته‌بندی" },
      { status: 500 }
    );
  }
}
