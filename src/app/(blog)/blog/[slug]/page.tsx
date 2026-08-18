import { db } from "@/lib/db";
import { notFound } from "next/navigation";
import { Metadata } from "next";
import Link from "next/link";
import { Badge } from "@/components/ui/badge";
import { format } from "date-fns-jalali";
import { Clock } from "lucide-react";
import { BlogBreadcrumb } from "@/components/blog-breadcrumb";
import { calcReadTime } from "@/lib/utils";
import { MDXRenderer } from "@/components/mdx/MDXRenderer";
import { cache } from "react";

export const dynamic = "force-dynamic";

interface PageProps {
  params: Promise<{ slug: string }>;
}

function safeDecodeSlug(rawSlug: string): string {
  try {
    return decodeURIComponent(rawSlug);
  } catch {
    return rawSlug;
  }
}

const getCachedPost = cache(async (rawSlug: string) => {
  const slug = safeDecodeSlug(rawSlug);
  return db.post.findUnique({
    where: { slug },
    include: {
      author: true,
      categories: true,
      tags: true,
    },
  });
});

/**
 * Generates metadata for the blog post page.
 *
 * @param {PageProps} props - The component props.
 * @returns {Promise<Metadata>} The metadata object.
 */
export async function generateMetadata({
  params,
}: PageProps): Promise<Metadata> {
  const { slug: rawSlug } = await params;
  const post = await getCachedPost(rawSlug);

  if (!post || !post.published) {
    return { title: "مطلب یافت نشد" };
  }

  return {
    title: post.metaTitle || post.title,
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
export default async function BlogPostPage({ params }: PageProps) {
  const { slug: rawSlug } = await params;
  const post = await getCachedPost(rawSlug);

  if (!post || !post.published) {
    notFound();
  }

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
        <div className="flex flex-wrap items-center gap-2 sm:gap-4 text-xs sm:text-sm text-muted-foreground">
          <span>{post.author.name}</span>
          <span>•</span>
          <time dateTime={post.publishedAt?.toISOString()}>
            {post.publishedAt ? format(post.publishedAt, "d MMMM yyyy") : ""}
          </time>
          <span>•</span>
          <span className="flex items-center gap-1">
            <Clock className="h-4 w-4" />
            {calcReadTime(post.content)}
          </span>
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
