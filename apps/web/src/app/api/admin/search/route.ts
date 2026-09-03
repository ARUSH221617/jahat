import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { auth } from "@/lib/auth";

export async function GET(request: NextRequest) {
  try {
    let userRole = request.headers.get("x-user-role");
    if (!userRole) {
      const session = await auth();
      userRole = session?.user?.role || null;
    }

    if (!userRole) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { searchParams } = new URL(request.url);
    const query = (searchParams.get("q") || "").trim();

    if (!query) {
      return NextResponse.json({
        posts: [],
        products: [],
        users: [],
        categories: [],
        exams: [],
        coupons: [],
      });
    }

    // Run parallel queries with fault-tolerance
    const [
      postsResult,
      productsResult,
      usersResult,
      categoriesResult,
      examsResult,
      couponsResult,
    ] = await Promise.allSettled([
      // 1. Posts (Blog)
      db.post.findMany({
        where: {
          OR: [
            { title: { contains: query, mode: "insensitive" } },
            { slug: { contains: query, mode: "insensitive" } },
          ],
        },
        take: 6,
        orderBy: { createdAt: "desc" },
        select: {
          id: true,
          title: true,
          slug: true,
          status: true,
          publishedAt: true,
        },
      }),

      // 2. Products (including courses, books, podcasts, bundles)
      db.product.findMany({
        where: {
          OR: [
            { title: { contains: query, mode: "insensitive" } },
            { slug: { contains: query, mode: "insensitive" } },
            { description: { contains: query, mode: "insensitive" } },
          ],
        },
        take: 6,
        orderBy: { createdAt: "desc" },
        select: {
          id: true,
          title: true,
          slug: true,
          type: true,
          price: true,
          thumbnail: true,
          courses: { select: { id: true } },
          books: { select: { id: true } },
          podcasts: { select: { id: true } },
        },
      }),

      // 3. Users
      db.user.findMany({
        where: {
          OR: [
            { name: { contains: query, mode: "insensitive" } },
            { mobile: { contains: query, mode: "insensitive" } },
          ],
        },
        take: 6,
        orderBy: { createdAt: "desc" },
        select: {
          id: true,
          name: true,
          mobile: true,
          role: true,
          avatar: true,
        },
      }),

      // 4. Content Categories
      db.contentCategory.findMany({
        where: {
          OR: [
            { name: { contains: query, mode: "insensitive" } },
            { slug: { contains: query, mode: "insensitive" } },
          ],
        },
        take: 5,
        select: {
          id: true,
          name: true,
          slug: true,
        },
      }),

      // 5. Exams
      db.exam.findMany({
        where: {
          title: { contains: query, mode: "insensitive" },
        },
        take: 5,
        orderBy: { createdAt: "desc" },
        select: {
          id: true,
          title: true,
          type: true,
        },
      }),

      // 6. Coupons
      db.coupon.findMany({
        where: {
          code: { contains: query, mode: "insensitive" },
        },
        take: 5,
        select: {
          id: true,
          code: true,
          discountPercent: true,
          active: true,
        },
      }),
    ]);

    const posts =
      postsResult.status === "fulfilled"
        ? postsResult.value.map((p) => ({
            id: p.id,
            title: p.title,
            slug: p.slug,
            status: p.status,
            type: "post" as const,
            href: `/admin/blog/${p.id}/edit`,
            subtitle:
              p.status === "PUBLISHED"
                ? "وبلاگ • منتشر شده"
                : p.status === "PREVIEW"
                ? "وبلاگ • پیش‌نمایش"
                : "وبلاگ • پیش‌نویس",
          }))
        : [];

    const products =
      productsResult.status === "fulfilled"
        ? productsResult.value.map((prod) => {
            let href = `/admin/products/${prod.id}/edit`;
            let typeLabel = "محصول";
            if (prod.type === "COURSE" && prod.courses?.[0]?.id) {
              href = `/admin/courses/${prod.courses[0].id}/edit`;
              typeLabel = "دوره آموزشی";
            } else if (prod.type === "BOOK" && prod.books?.[0]?.id) {
              href = `/admin/books/${prod.books[0].id}/edit`;
              typeLabel = "کتاب الکترونیکی";
            } else if (prod.type === "PODCAST" && prod.podcasts?.[0]?.id) {
              href = `/admin/podcasts/${prod.podcasts[0].id}/edit`;
              typeLabel = "پادکست صوتی";
            } else if (prod.type === "BUNDLE") {
              typeLabel = "بسته آموزشی (باندل)";
            }

            return {
              id: prod.id,
              title: prod.title,
              slug: prod.slug,
              productType: prod.type,
              type: "product" as const,
              price: prod.price,
              thumbnail: prod.thumbnail,
              href,
              subtitle: `${typeLabel} • ${prod.price ? prod.price.toLocaleString("fa-IR") + " تومان" : "رایگان"}`,
            };
          })
        : [];

    const users =
      usersResult.status === "fulfilled"
        ? usersResult.value.map((u) => ({
            id: u.id,
            title: u.name || "کاربر بدون نام",
            mobile: u.mobile,
            role: u.role,
            avatar: u.avatar,
            type: "user" as const,
            href: `/admin/users/${u.id}/edit`,
            subtitle: `کاربر • ${u.mobile} (${u.role})`,
          }))
        : [];

    const categories =
      categoriesResult.status === "fulfilled"
        ? categoriesResult.value.map((c) => ({
            id: c.id,
            title: c.name,
            slug: c.slug,
            type: "category" as const,
            href: `/admin/content-categories/${c.id}/edit`,
            subtitle: `دسته‌بندی سامانه • ${c.slug}`,
          }))
        : [];

    const exams =
      examsResult.status === "fulfilled"
        ? examsResult.value.map((e) => ({
            id: e.id,
            title: e.title,
            examType: e.type,
            type: "exam" as const,
            href: `/admin/exams`,
            subtitle: `آزمون • ${e.type}`,
          }))
        : [];

    const coupons =
      couponsResult.status === "fulfilled"
        ? couponsResult.value.map((c) => ({
            id: c.id,
            title: c.code,
            type: "coupon" as const,
            href: `/admin/coupons`,
            subtitle: `کد تخفیف ${c.discountPercent}٪ • ${c.active ? "فعال" : "غیرفعال"}`,
          }))
        : [];

    return NextResponse.json({
      posts,
      products,
      users,
      categories,
      exams,
      coupons,
    });
  } catch (error) {
    console.error("[ADMIN_SEARCH_GET]", error);
    return NextResponse.json(
      { error: "Internal Server Error" },
      { status: 500 }
    );
  }
}
