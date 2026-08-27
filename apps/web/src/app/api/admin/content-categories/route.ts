import { db } from "@/lib/db";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";

const contentCategorySchema = z.object({
  id: z.string().optional(),
  name: z.string().min(1, "Name is required"),
  slug: z.string().optional().or(z.literal("")),
  description: z.string().optional().or(z.literal("")),
  type: z.enum(["CONTENT", "BLOG", "GRADE"]).optional().default("CONTENT"),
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
    const typeParam = searchParams.get("type"); // CONTENT, BLOG, GRADE, or undefined (all)
    const page = parseInt(searchParams.get("page") || "1");
    const limit = parseInt(searchParams.get("limit") || "10");
    const search = searchParams.get("search") || "";

    if (id) {
      // Check ContentCategory, Category, and CourseGrade
      const [contentCat, blogCat, gradeCat] = await Promise.all([
        db.contentCategory.findUnique({ where: { id } }),
        db.category.findUnique({ where: { id } }),
        db.courseGrade.findUnique({ where: { id } }),
      ]);

      if (contentCat) {
        return NextResponse.json({ ...contentCat, type: "CONTENT" });
      }
      if (blogCat) {
        return NextResponse.json({ ...blogCat, type: "BLOG" });
      }
      if (gradeCat) {
        return NextResponse.json({ ...gradeCat, type: "GRADE" });
      }

      return NextResponse.json({ error: "Category not found" }, { status: 404 });
    }

    const searchFilter = search.trim().toLowerCase();
    const typeUpper = typeParam ? typeParam.trim().toUpperCase() : undefined;

    // Query each table based on typeParam (COURSE and CONTENT only query ContentCategory)
    const shouldFetchContent = !typeUpper || typeUpper === "CONTENT" || typeUpper === "COURSE" || typeUpper === "ALL";
    const shouldFetchBlog = (!typeUpper || typeUpper === "BLOG" || typeUpper === "POST" || typeUpper === "ALL") && typeUpper !== "CONTENT" && typeUpper !== "COURSE";
    const shouldFetchGrade = (!typeUpper || typeUpper === "GRADE" || typeUpper === "ALL") && typeUpper !== "CONTENT" && typeUpper !== "COURSE";

    const [contentCategories, blogCategories, gradeCategories] = await Promise.all([
      shouldFetchContent
        ? db.contentCategory.findMany({
            include: {
              _count: {
                select: {
                  courses: true,
                  books: true,
                  podcasts: true,
                  products: true,
                },
              },
            },
          })
        : Promise.resolve([]),
      shouldFetchBlog
        ? db.category.findMany({
            include: {
              _count: {
                select: {
                  posts: true,
                },
              },
            },
          })
        : Promise.resolve([]),
      shouldFetchGrade
        ? db.courseGrade.findMany({
            include: {
              _count: {
                select: {
                  courses: true,
                },
              },
            },
          })
        : Promise.resolve([]),
    ]);

    // Map into unified Category items
    const unified = [
      ...contentCategories.map((c) => ({
        id: c.id,
        name: c.name,
        slug: c.slug,
        description: c.description,
        type: "CONTENT" as const,
        typeLabel: "محتوا و دوره",
        itemCount:
          (c._count?.courses || 0) +
          (c._count?.books || 0) +
          (c._count?.podcasts || 0) +
          (c._count?.products || 0),
        createdAt: (c as any).createdAt || new Date().toISOString(),
        updatedAt: (c as any).updatedAt || new Date().toISOString(),
      })),
      ...blogCategories.map((c) => ({
        id: c.id,
        name: c.name,
        slug: c.slug,
        description: c.description,
        type: "BLOG" as const,
        typeLabel: "وبلاگ و مقالات",
        itemCount: c._count?.posts || 0,
        createdAt: (c as any).createdAt || new Date().toISOString(),
        updatedAt: (c as any).updatedAt || new Date().toISOString(),
      })),
      ...gradeCategories.map((c) => ({
        id: c.id,
        name: c.name,
        slug: c.slug,
        description: c.description,
        type: "GRADE" as const,
        typeLabel: "پایه تحصیلی",
        itemCount: c._count?.courses || 0,
        createdAt: (c as any).createdAt || new Date().toISOString(),
        updatedAt: (c as any).updatedAt || new Date().toISOString(),
      })),
    ];

    // Filter by search query
    const filtered = searchFilter
      ? unified.filter(
          (c) =>
            c.name.toLowerCase().includes(searchFilter) ||
            (c.slug && c.slug.toLowerCase().includes(searchFilter)) ||
            (c.description && c.description.toLowerCase().includes(searchFilter)) ||
            c.typeLabel.toLowerCase().includes(searchFilter)
        )
      : unified;

    // Sort alphabetically by name
    filtered.sort((a, b) => a.name.localeCompare(b.name, "fa"));

    const isAll = searchParams.get("all") === "true" || (!searchParams.has("page") && !searchParams.has("limit"));
    const totalCount = filtered.length;
    const effectiveLimit = isAll ? totalCount || 1 : limit;
    const skip = isAll ? 0 : (page - 1) * limit;
    const paginated = isAll ? filtered : filtered.slice(skip, skip + limit);

    return NextResponse.json({
      categories: paginated,
      pagination: {
        page: isAll ? 1 : page,
        limit: effectiveLimit,
        totalCount,
        totalPages: isAll ? 1 : Math.ceil(totalCount / limit) || 1,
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

    const { name, slug: rawSlug, description, type } = parseResult.data;
    const slug = normalizeSlug(rawSlug, name);

    let createdCategory: any;
    if (type === "BLOG") {
      createdCategory = await db.category.create({
        data: { name, slug, description: description || null },
      });
    } else if (type === "GRADE") {
      createdCategory = await db.courseGrade.create({
        data: { name, slug, description: description || null },
      });
    } else {
      createdCategory = await db.contentCategory.create({
        data: { name, slug, description: description || null },
      });
    }

    return NextResponse.json({ ...createdCategory, type }, { status: 201 });
  } catch (error: any) {
    console.error("[CONTENT_CATEGORIES_POST]", error);
    return NextResponse.json(
      { error: error?.message || "Internal Error" },
      { status: 500 }
    );
  }
}

export async function PUT(request: NextRequest) {
  try {
    const body = await request.json();
    const parseResult = contentCategorySchema.safeParse(body);

    if (!parseResult.success || !parseResult.data.id) {
      return NextResponse.json(
        { error: "Validation failed", details: parseResult.error?.format?.() },
        { status: 400 },
      );
    }

    const { id, name, slug: rawSlug, description, type } = parseResult.data;
    const slug = normalizeSlug(rawSlug, name);

    // Identify which table holds this ID
    const [contentCat, blogCat, gradeCat] = await Promise.all([
      db.contentCategory.findUnique({ where: { id } }),
      db.category.findUnique({ where: { id } }),
      db.courseGrade.findUnique({ where: { id } }),
    ]);

    let updatedCategory: any;

    if (contentCat || type === "CONTENT") {
      updatedCategory = await db.contentCategory.update({
        where: { id },
        data: { name, slug, description: description || null },
      });
    } else if (blogCat || type === "BLOG") {
      updatedCategory = await db.category.update({
        where: { id },
        data: { name, slug, description: description || null },
      });
    } else if (gradeCat || type === "GRADE") {
      updatedCategory = await db.courseGrade.update({
        where: { id },
        data: { name, slug, description: description || null },
      });
    } else {
      return NextResponse.json({ error: "Category not found" }, { status: 404 });
    }

    return NextResponse.json(updatedCategory);
  } catch (error: any) {
    console.error("[CONTENT_CATEGORIES_PUT]", error);
    return NextResponse.json(
      { error: error?.message || "Internal Error" },
      { status: 500 }
    );
  }
}

export async function DELETE(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const id = searchParams.get("id");

    if (!id) {
      return NextResponse.json({ error: "شناسه دسته‌بندی الزامی است" }, { status: 400 });
    }

    // Check which table it belongs to
    const [contentCat, blogCat, gradeCat] = await Promise.all([
      db.contentCategory.findUnique({ where: { id } }),
      db.category.findUnique({ where: { id } }),
      db.courseGrade.findUnique({ where: { id } }),
    ]);

    if (contentCat) {
      await db.$transaction(async (tx) => {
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
        await tx.contentCategory.update({
          where: { id },
          data: { products: { set: [] } },
        });
        await tx.contentCategory.delete({ where: { id } });
      });
      return NextResponse.json({ message: "دسته‌بندی محتوا با موفقیت حذف شد" });
    }

    if (blogCat) {
      await db.$transaction(async (tx) => {
        await tx.category.update({
          where: { id },
          data: { posts: { set: [] } },
        });
        await tx.category.delete({ where: { id } });
      });
      return NextResponse.json({ message: "دسته‌بندی وبلاگ با موفقیت حذف شد" });
    }

    if (gradeCat) {
      await db.$transaction(async (tx) => {
        await tx.course.updateMany({
          where: { gradeId: id },
          data: { gradeId: null },
        });
        await tx.courseGrade.delete({ where: { id } });
      });
      return NextResponse.json({ message: "پایه تحصیلی با موفقیت حذف شد" });
    }

    return NextResponse.json({ error: "دسته‌بندی یافت نشد" }, { status: 404 });
  } catch (error: any) {
    console.error("[CONTENT_CATEGORIES_DELETE]", error);
    return NextResponse.json(
      { error: error?.message || "خطا در حذف دسته‌بندی" },
      { status: 500 }
    );
  }
}
