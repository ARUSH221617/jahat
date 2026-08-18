import { db } from "@/lib/db";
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
import { format } from "date-fns-jalali";
import { BlogBreadcrumb } from "@/components/blog-breadcrumb";
import { BlogToolbar } from "@/components/blog/blog-toolbar";
import { cn, calcReadTime } from "@/lib/utils";
import { Clock } from "lucide-react";

export const dynamic = "force-dynamic";

export const metadata = {
  title: "وبلاگ - انتقال دانش | جهت",
  description:
    "دیدگاه‌ها و مقالات درباره آموزش، فناوری و یادگیری در مؤسسه جهت.",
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

  const pageNum = Number(page) || 1;
  const limit = 9;
  const skip = (pageNum - 1) * limit;

  // Build the where clause
  const where: any = {
    published: true,
  };

  if (category) {
    where.categories = { some: { slug: category } };
  }

  if (search) {
    where.OR = [
      { title: { contains: search } },
      { excerpt: { contains: search } },
      { content: { contains: search } },
    ];
  }

  // Fetch posts, count, and categories in parallel
  const [posts, total, categories] = await Promise.all([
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

  const totalPages = Math.ceil(total / limit);

  return (
    <div className="container mx-auto px-4 sm:px-6 lg:px-8 pt-20 pb-10 lg:pt-24 lg:pb-16 space-y-8">
      <BlogBreadcrumb items={[{ label: "وبلاگ" }]} />
      <div className="flex flex-col gap-2">
        <h1 className="text-4xl font-bold tracking-tight">وبلاگ</h1>
        <p className="text-xl text-muted-foreground">
          آخرین به‌روزرسانی‌ها، مقالات و دیدگاه‌های آموزشی جهت.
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
              {post.featuredImage && (
                <div className="aspect-video w-full overflow-hidden rounded-t-xl bg-muted">
                  {/* Using regular img for simplicity or Next Image if configured */}
                  <img
                    src={post.featuredImage}
                    alt={post.title}
                    className="h-full w-full object-cover"
                  />
                </div>
              )}
              <CardHeader className="min-w-0">
                <div className="flex flex-wrap gap-2 mb-2">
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
                <span className="truncate max-w-30 sm:max-w-none">
                  {post.author.name}
                </span>
                <div className="flex items-center gap-2 sm:gap-3 shrink-0 text-xs sm:text-sm">
                  <span className="flex items-center gap-1">
                    <Clock className="h-3.5 w-3.5" />
                    {calcReadTime(post.content)}
                  </span>
                  <time dateTime={post.publishedAt?.toISOString()}>
                    {post.publishedAt
                      ? format(post.publishedAt, "d MMMM yyyy")
                      : ""}
                  </time>
                </div>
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
