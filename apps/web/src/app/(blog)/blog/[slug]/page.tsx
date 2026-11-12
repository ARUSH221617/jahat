import { db } from "@/lib/db";
import { swrCache } from "@/lib/cache";
import { notFound } from "next/navigation";
import { Metadata } from "next";
import Link from "next/link";
import { Badge } from "@/components/ui/badge";
import { Clock, Eye } from "lucide-react";
import { BlogBreadcrumb } from "@/components/blog-breadcrumb";
import { calcReadTime } from "@/lib/utils";
import { MDXRenderer } from "@/components/mdx/MDXRenderer";
import { cache } from "react";
import { auth } from "@/lib/auth";

export const dynamic = "force-dynamic";

interface PageProps {
  params: Promise<{ slug: string }>;
  searchParams?: Promise<{ actionId?: string }>;
}

function safeDecodeSlug(rawSlug: string): string {
  try {
    return decodeURIComponent(rawSlug);
  } catch {
    return rawSlug;
  }
}

const getCachedPost = async (rawSlug: string) => {
  const slug = safeDecodeSlug(rawSlug);
  return swrCache(
    `post:${slug}`,
    () =>
      db.post.findUnique({
        where: { slug },
        include: {
          author: true,
          categories: true,
          tags: true,
        },
      }),
    {
      ttlSeconds: 600, // 10 minutes fresh
      staleTtlSeconds: 86400, // 24 hours stale grace
      tags: ["blog", `post-${slug}`],
    }
  );
};

async function getPreviewActionPost(actionId?: string, rawSlug?: string) {
  if (actionId) {
    const postAction = await db.postAction.findUnique({
      where: { id: actionId },
      include: { user: { select: { name: true } } },
    });
    if (postAction) {
      const data: any = postAction.data || {};
      const catIds: string[] = Array.isArray(data.categoryIds) ? data.categoryIds : [];
      const categories = catIds.length > 0
        ? await db.category.findMany({ where: { id: { in: catIds } } })
        : [];

      return {
        id: postAction.id,
        title: data.title || "پیش‌نویس بدون عنوان",
        slug: data.slug || rawSlug || "preview",
        excerpt: data.excerpt || "",
        content: data.content || "",
        featuredImage: data.featuredImage || data.imageUrl || null,
        metaTitle: data.metaTitle || data.title,
        metaDescription: data.metaDescription || data.excerpt,
        status: "PREVIEW" as const,
        publishedAt: postAction.createdAt,
        updatedAt: postAction.updatedAt,
        author: { name: postAction.user?.name || "نویسنده تحریریه" },
        categories,
        tags: [],
        isPendingAction: true,
      };
    }
  }

  // Also check if any pending PostAction has this slug
  if (rawSlug) {
    const slug = safeDecodeSlug(rawSlug);
    const postAction = await db.postAction.findFirst({
      where: {
        status: "PENDING",
        OR: [
          { id: slug },
          { data: { path: ["slug"], equals: slug } },
        ],
      },
      include: { user: { select: { name: true } } },
    });

    if (postAction) {
      const data: any = postAction.data || {};
      const catIds: string[] = Array.isArray(data.categoryIds) ? data.categoryIds : [];
      const categories = catIds.length > 0
        ? await db.category.findMany({ where: { id: { in: catIds } } })
        : [];

      return {
        id: postAction.id,
        title: data.title || "پیش‌نویس بدون عنوان",
        slug: data.slug || slug,
        excerpt: data.excerpt || "",
        content: data.content || "",
        featuredImage: data.featuredImage || data.imageUrl || null,
        metaTitle: data.metaTitle || data.title,
        metaDescription: data.metaDescription || data.excerpt,
        status: "PREVIEW" as const,
        publishedAt: postAction.createdAt,
        updatedAt: postAction.updatedAt,
        author: { name: postAction.user?.name || "نویسنده تحریریه" },
        categories,
        tags: [],
        isPendingAction: true,
      };
    }
  }

  return null;
}

/**
 * Generates metadata for the blog post page.
 *
 * @param {PageProps} props - The component props.
 * @returns {Promise<Metadata>} The metadata object.
 */
export async function generateMetadata({
  params,
  searchParams,
}: PageProps): Promise<Metadata> {
  const { slug: rawSlug } = await params;
  const sParams = searchParams ? await searchParams : {};
  let post: any = await getCachedPost(rawSlug);

  const session = await auth();
  const role = session?.user?.role;
  const canSeePreview =
    role === "ADMIN" || role === "SUPER_WRITER" || role === "WRITER";

  if (!post && canSeePreview) {
    post = await getPreviewActionPost(sParams.actionId, rawSlug);
  }

  const isVisible =
    post && (post.status === "PUBLISHED" || (post.status === "PREVIEW" && canSeePreview));

  if (!post || !isVisible) {
    return { title: "مطلب یافت نشد" };
  }

  return {
    title: `${post.metaTitle || post.title}${post.status === "PREVIEW" ? " (پیش‌نمایش)" : ""}`,
    description: post.metaDescription || post.excerpt,
    openGraph: {
      title: post.metaTitle || post.title,
      description: post.metaDescription || post.excerpt || undefined,
      type: "article",
      publishedTime: post.publishedAt?.toISOString(),
      authors: post.author?.name ? [post.author.name] : undefined,
    },
  };
}

/**
 * Blog Post Detail Page - Server Component
 * Fetches and displays a single blog post.
 *
 * @param {PageProps} props - The component props.
 */
export default async function BlogPostPage({ params, searchParams }: PageProps) {
  const { slug: rawSlug } = await params;
  const sParams = searchParams ? await searchParams : {};
  let post: any = await getCachedPost(rawSlug);

  const session = await auth();
  const role = session?.user?.role;
  const canSeePreview =
    role === "ADMIN" || role === "SUPER_WRITER" || role === "WRITER";

  if (!post && canSeePreview) {
    post = await getPreviewActionPost(sParams.actionId, rawSlug);
  }

  const isVisible =
    post && (post.status === "PUBLISHED" || (post.status === "PREVIEW" && canSeePreview));

  if (!post || !isVisible) {
    notFound();
  }

  const isPreview = post.status === "PREVIEW" || (post.status !== "PUBLISHED" && canSeePreview);

  // JSON-LD structured data
  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "BlogPosting",
    headline: post.title,
    image: post.featuredImage ? [post.featuredImage] : [],
    datePublished: post.publishedAt?.toISOString(),
    dateModified: post.updatedAt.toISOString(),
    author: [
      {
        "@type": "Person",
        name: post.author.name,
      },
    ],
    description: post.excerpt,
    articleBody: post.content,
  };

  return (
    <article className="container px-4 sm:px-6 lg:px-8 pt-20 pb-10 lg:pt-24 lg:pb-16 max-w-3xl mx-auto space-y-8 min-w-0 overflow-hidden">
      {isPreview && (
        <div
          dir="rtl"
          className="bg-sky-500/10 border-2 border-sky-500/30 rounded-xl p-3.5 flex items-center justify-between gap-3 text-sky-800 dark:text-sky-300"
        >
          <div className="flex items-center gap-2 text-xs md:text-sm font-semibold">
            <Eye className="w-4 h-4 shrink-0 text-sky-600 animate-pulse" />
            <span>
              حالت پیش‌نمایش تحریریه: این نوشته هنوز منتشر نشده است و فقط برای مدیران و نویسندگان قابل مشاهده است.
            </span>
          </div>
          <Badge variant="outline" className="bg-sky-500 text-white border-none text-[11px] shrink-0">
            پیش‌نمایش
          </Badge>
        </div>
      )}

      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
      />

      <BlogBreadcrumb
        items={[{ label: "وبلاگ", href: "/blog" }, { label: post.title }]}
      />

      <header className="space-y-4 min-w-0">
        <div className="flex flex-wrap gap-2">
          {post.categories.map((c) => (
            <Link key={c.id} href={`/blog?category=${c.slug}`}>
              <Badge variant="secondary">{c.name}</Badge>
            </Link>
          ))}
        </div>
        <h1 className="text-3xl sm:text-4xl lg:text-5xl font-extrabold tracking-tight break-words">
          {post.title}
        </h1>
        <div className="flex items-center gap-1.5 text-xs sm:text-sm text-muted-foreground">
          <Clock className="h-4 w-4 text-primary" />
          <span>زمان تقریبی مطالعه: {calcReadTime(post.content)}</span>
        </div>
      </header>

      {/* GEO: Key Takeaways / Quick Summary */}
      {post.excerpt && (
        <section className="bg-muted/50 p-4 sm:p-6 rounded-lg border border-primary/20 break-words">
          <h2 className="text-base sm:text-lg font-semibold mb-2 flex items-center gap-2">
            💡 نکات کلیدی
          </h2>
          <p className="text-base sm:text-lg leading-relaxed text-muted-foreground">
            {post.excerpt}
          </p>
        </section>
      )}

      {post.featuredImage && (
        <div className="w-full overflow-hidden rounded-xl bg-muted">
          <img
            src={post.featuredImage}
            alt={post.title}
            className="w-full h-auto max-h-[70vh] object-contain mx-auto"
          />
        </div>
      )}

      <div className="prose prose-lg dark:prose-invert max-w-none break-words min-w-0 overflow-x-auto">
        <MDXRenderer content={post.content} />
      </div>

      {post.tags.length > 0 && (
        <div className="pt-8 border-t mt-8">
          <h3 className="text-sm font-medium text-muted-foreground mb-3">
            برچسب‌ها
          </h3>
          <div className="flex flex-wrap gap-2">
            {post.tags.map((tag) => (
              <Badge key={tag.id} variant="outline">
                #{tag.name}
              </Badge>
            ))}
          </div>
        </div>
      )}
    </article>
  );
}
