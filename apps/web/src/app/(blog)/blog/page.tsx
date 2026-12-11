import { db } from "@/lib/db";
import { swrCache } from "@/lib/cache";
import {
  Card,
  CardContent,
  CardFooter,
  CardHeader,
  CardTitle,
  CardDescription,
} from "@/components/ui/card";
import Link from "next/link";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { BlogBreadcrumb } from "@/components/blog-breadcrumb";
import { BlogToolbar } from "@/components/blog/blog-toolbar";
import { cn, calcReadTime, isValidImageSrc } from "@/lib/utils";
import { Clock } from "lucide-react";

import { Metadata } from "next";

import { auth } from "@/lib/auth";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "وبلاگ و مقالات آموزشی",
  description:
    "مجموعه مقالات آموزشی درباره روش‌های مطالعه مفهومی، یادگیری عمیق ریاضی متوسطه اول، راهکارهای غلبه بر فراموشی و راهنمای تحصیلی ویژه دانش‌آموزان و والدین.",
  keywords: [
    "وبلاگ آموزشی جهت",
    "روش مطالعه مفهومی",
    "یادگیری مفهومی ریاضی",
    "آموزش ریاضی متوسطه اول",
    "تکنیک‌های مطالعه و مرور",
    "راهنمای والدین دانش‌آموز",
  ],
  alternates: {
    canonical: "/blog",
  },
  openGraph: {
    title: "وبلاگ آموزشی مؤسسه جهت | مقالات و راهنمای یادگیری مفهومی",
    description:
      "دیدگاه‌ها، مقالات و راهکارهای کاربردی برای یادگیری اصولی ریاضی و روش مطالعه درست.",
    type: "website",
    locale: "fa_IR",
  },
  twitter: {
    card: "summary_large_image",
    title: "وبلاگ آموزشی مؤسسه جهت",
    description:
      "مقالات و راهنمای یادگیری مفهومی و روش مطالعه در مؤسسه آموزشی جهت.",
  },
};

/**
 * Blog Page - Server Component
 * Fetches and displays blog posts with pagination, search, and category filtering.
 *
 * @param {object} props - The component props.
 * @param {Promise<{ page?: string; category?: string; search?: string }>} props.searchParams - Search parameters for pagination and filtering.
 */
export default async function BlogPage({
  searchParams,
}: {
  searchParams: Promise<{ page?: string; category?: string; search?: string }>;
}) {
  const { page, category, search } = await searchParams;

  const session = await auth();
  const role = session?.user?.role;
  const canSeePreview =
    role === "ADMIN" || role === "SUPER_WRITER" || role === "WRITER";

  const pageNum = Number(page) || 1;
  const limit = 9;
  const skip = (pageNum - 1) * limit;

  // Build the where clause
  const baseVisibility = canSeePreview
    ? { status: { in: ["PUBLISHED", "PREVIEW"] } }
    : { status: "PUBLISHED" };

  const andFilters: any[] = [baseVisibility];

  if (category) {
    andFilters.push({ categories: { some: { slug: category } } });
  }

  if (search) {
    andFilters.push({
      OR: [
        { title: { contains: search } },
        { excerpt: { contains: search } },
        { content: { contains: search } },
      ],
    });
  }

  const where = { AND: andFilters };

  // Fetch posts, count, and categories with SWR caching for public visitors
  const fetchBlogData = async () => {
    const [postsRes, totalRes, categoriesRes] = await Promise.allSettled([
      db.post.findMany({
        where,
        include: {
          author: {
            select: { name: true },
          },
          categories: true,
          tags: true,
        },
        orderBy: { publishedAt: "desc" },
        skip,
        take: limit,
      }),
      db.post.count({ where }),
      db.category.findMany({
        orderBy: { name: "asc" },
      }),
    ]);

    return {
      posts: postsRes.status === "fulfilled" ? postsRes.value : [],
      total: totalRes.status === "fulfilled" ? totalRes.value : 0,
      categories: categoriesRes.status === "fulfilled" ? categoriesRes.value : [],
    };
  };

  const cacheKey = canSeePreview
    ? `blog:preview:${pageNum}:${category || "all"}:${search || "none"}`
    : `blog:list:${pageNum}:${category || "all"}:${search || "none"}`;

  const { posts, total, categories } = await swrCache(
    cacheKey,
    fetchBlogData,
    {
      ttlSeconds: canSeePreview ? 5 : 300, // 5 minutes for visitors, 5s for previewers
      staleTtlSeconds: 3600,
      tags: ["blog"],
    }
  );

  const totalPages = Math.ceil(total / limit);

  return (
    <div className="container mx-auto px-4 sm:px-6 lg:px-8 pt-20 pb-10 lg:pt-24 lg:pb-16 space-y-8">
      <BlogBreadcrumb items={[{ label: "وبلاگ" }]} />
      <div className="flex flex-col gap-2">
        <h1 className="text-4xl font-black tracking-tight text-[#004e75] dark:text-sky-300">وبلاگ و مقالات آموزشی</h1>
        <p className="text-lg text-muted-foreground">
          راهنمای یادگیری مفهومی، شیوه مطالعه اصولی و نکات درسی برای دانش‌آموزان و والدین.
        </p>
      </div>

      {/* Filter and Search Bar */}
      <BlogToolbar categories={categories} />

      {posts.length === 0 ? (
        <div className="py-20 text-center text-muted-foreground">
          هیچ مقاله‌ای یافت نشد.
        </div>
      ) : (
        <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {posts.map((post) => (
            <Card
              key={post.id}
              className={cn(
                "flex flex-col h-full hover:shadow-md transition-shadow min-w-0 overflow-hidden",
                post.featuredImage ? "pt-0" : "",
              )}
            >
              {/* Image placeholder if needed, or if featuredImage exists */}
              {isValidImageSrc(post.featuredImage) && (
                <div className="aspect-video w-full overflow-hidden rounded-t-xl bg-muted">
                  {/* Using regular img for simplicity or Next Image if configured */}
                  <img
                    src={post.featuredImage}
                    alt={post.title || "تصویر مقاله"}
                    className="h-full w-full object-cover"
                  />
                </div>
              )}
              <CardHeader className="min-w-0">
                <div className="flex flex-wrap gap-2 mb-2">
                  {post.status === "PREVIEW" && (
                    <Badge
                      variant="outline"
                      className="bg-sky-500/10 text-sky-600 border-sky-500/30 font-medium text-[11px]"
                    >
                      👁 پیش‌نمایش
                    </Badge>
                  )}
                  {post.categories.slice(0, 2).map((cat) => (
                    <Badge
                      key={cat.id}
                      variant="outline"
                      className="font-normal truncate max-w-full"
                    >
                      {cat.name}
                    </Badge>
                  ))}
                </div>
                <CardTitle className="line-clamp-2 text-xl wrap-break-word">
                  <Link
                    href={`/blog/${post.slug}`}
                    className="hover:underline decoration-accent decoration-2 underline-offset-4"
                  >
                    {post.title}
                  </Link>
                </CardTitle>
                <CardDescription className="line-clamp-3 mt-2 wrap-break-word">
                  {post.excerpt}
                </CardDescription>
              </CardHeader>
              <CardContent className="flex-1">
                {/* Spacer to push footer down */}
              </CardContent>
              <CardFooter className="text-sm text-muted-foreground justify-between border-t pt-4 mx-6 px-0 mb-0 pb-0 gap-2 flex-wrap sm:flex-nowrap">
                <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
                  <Clock className="h-3.5 w-3.5 text-primary" />
                  <span>زمان مطالعه: {calcReadTime(post.content)}</span>
                </div>
                <Link
                  href={`/blog/${post.slug}`}
                  className="text-xs font-semibold text-primary hover:underline"
                >
                  مطالعه مقاله
                </Link>
              </CardFooter>
            </Card>
          ))}
        </div>
      )}

      {/* Pagination */}
      {totalPages > 1 && (
        <div className="flex justify-center gap-2 mt-8">
          {pageNum > 1 && (
            <Button variant="outline" asChild>
              <Link
                href={`/blog?page=${pageNum - 1}${category ? `&category=${category}` : ""}${search ? `&search=${search}` : ""}`}
              >
                قبلی
              </Link>
            </Button>
          )}
          <Button variant="outline" disabled>
            صفحه {pageNum} از {totalPages}
          </Button>
          {pageNum < totalPages && (
            <Button variant="outline" asChild>
              <Link
                href={`/blog?page=${pageNum + 1}${category ? `&category=${category}` : ""}${search ? `&search=${search}` : ""}`}
              >
                بعدی
              </Link>
            </Button>
          )}
        </div>
      )}
    </div>
  );
}
