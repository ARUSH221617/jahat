import { db } from "@/lib/db";

export interface BrokenLinkGuardResult {
  sanitizedContent: string;
  removed404LinksCount: number;
  validLinksCount: number;
  removedLinks: Array<{ url: string; anchorText: string; reason: string }>;
  validLinks: Array<{ url: string; anchorText: string }>;
}

/**
 * Validates all internal markdown and HTML links against live database entities.
 * If a link points to a non-existent blog post, course, or product (causing a 404),
 * it heals the content by safely unwrapping the link (leaving the anchor text intact)
 * so that no broken 404 links ever reach published content.
 */
export async function guardAgainst404Links(
  content: string
): Promise<BrokenLinkGuardResult> {
  if (!content || !content.trim()) {
    return {
      sanitizedContent: content,
      removed404LinksCount: 0,
      validLinksCount: 0,
      removedLinks: [],
      validLinks: [],
    };
  }

  // 1. Extract all internal markdown links: [anchor](url)
  // Matches internal paths starting with /blog/, /courses/, /products/
  const mdLinkRegex = /\[([^\]]+)\]\((\/(?:blog|courses|products)\/[^\s\)]+)\)/g;
  const htmlLinkRegex = /<a\s+[^>]*href=["'](\/(?:blog|courses|products)\/[^"']+)["'][^>]*>([\s\S]*?)<\/a>/gi;

  const internalLinks: Array<{ fullMatch: string; anchor: string; url: string; isHtml: boolean }> = [];

  let match: RegExpExecArray | null;
  while ((match = mdLinkRegex.exec(content)) !== null) {
    internalLinks.push({
      fullMatch: match[0],
      anchor: match[1],
      url: match[2].trim(),
      isHtml: false,
    });
  }

  while ((match = htmlLinkRegex.exec(content)) !== null) {
    internalLinks.push({
      fullMatch: match[0],
      anchor: match[2].trim(),
      url: match[1].trim(),
      isHtml: true,
    });
  }

  if (internalLinks.length === 0) {
    return {
      sanitizedContent: content,
      removed404LinksCount: 0,
      validLinksCount: 0,
      removedLinks: [],
      validLinks: [],
    };
  }

  // 2. Collect unique slugs to query in batch for performance
  const blogSlugs = new Set<string>();
  const courseSlugs = new Set<string>();
  const productSlugs = new Set<string>();

  for (const item of internalLinks) {
    const cleanUrl = item.url.replace(/[?#].*$/, "");
    if (cleanUrl.startsWith("/blog/")) {
      const slug = decodeURIComponent(cleanUrl.slice("/blog/".length).replace(/\/+$/, ""));
      if (slug) blogSlugs.add(slug);
    } else if (cleanUrl.startsWith("/courses/")) {
      const slug = decodeURIComponent(cleanUrl.slice("/courses/".length).replace(/\/+$/, ""));
      if (slug) courseSlugs.add(slug);
    } else if (cleanUrl.startsWith("/products/")) {
      const slug = decodeURIComponent(cleanUrl.slice("/products/".length).replace(/\/+$/, ""));
      if (slug) productSlugs.add(slug);
    }
  }

  // 3. Query DB for existing entities
  const [existingPosts, existingCourses, existingProducts] = await Promise.all([
    blogSlugs.size > 0
      ? db.post.findMany({
          where: {
            slug: { in: Array.from(blogSlugs) },
            status: "PUBLISHED",
          },
          select: { slug: true },
        })
      : Promise.resolve([]),
    courseSlugs.size > 0
      ? db.course.findMany({
          where: {
            OR: [
              { id: { in: Array.from(courseSlugs) } },
              { product: { slug: { in: Array.from(courseSlugs) } } },
            ],
          },
          select: { id: true, product: { select: { slug: true } } },
        })
      : Promise.resolve([]),
    productSlugs.size > 0
      ? db.product.findMany({
          where: {
            OR: [
              { id: { in: Array.from(productSlugs) } },
              { slug: { in: Array.from(productSlugs) } },
            ],
          },
          select: { id: true, slug: true },
        })
      : Promise.resolve([]),
  ]);

  const validBlogSlugs = new Set(existingPosts.map((p) => p.slug.toLowerCase()));
  const validCourseSlugs = new Set<string>();
  for (const c of existingCourses) {
    if (c.id) validCourseSlugs.add(c.id.toLowerCase());
    if (c.product?.slug) validCourseSlugs.add(c.product.slug.toLowerCase());
  }
  const validProductSlugs = new Set<string>();
  for (const p of existingProducts) {
    if (p.id) validProductSlugs.add(p.id.toLowerCase());
    if (p.slug) validProductSlugs.add(p.slug.toLowerCase());
  }

  // 4. Verify each link and heal broken 404 links
  let sanitizedContent = content;
  const removedLinks: Array<{ url: string; anchorText: string; reason: string }> = [];
  const validLinks: Array<{ url: string; anchorText: string }> = [];

  for (const item of internalLinks) {
    const cleanUrl = item.url.replace(/[?#].*$/, "");
    let isValid = false;
    let notFoundReason = "Entity does not exist in database";

    if (cleanUrl.startsWith("/blog/")) {
      const slug = decodeURIComponent(cleanUrl.slice("/blog/".length).replace(/\/+$/, "")).toLowerCase();
      isValid = validBlogSlugs.has(slug);
      if (!isValid) notFoundReason = `مقاله با شناسه '${slug}' در وبلاگ منتشر نشده است (404)`;
    } else if (cleanUrl.startsWith("/courses/")) {
      const slug = decodeURIComponent(cleanUrl.slice("/courses/".length).replace(/\/+$/, "")).toLowerCase();
      isValid = validCourseSlugs.has(slug);
      if (!isValid) notFoundReason = `دوره آموزشی '${slug}' در دیتابیس یافت نشد (404)`;
    } else if (cleanUrl.startsWith("/products/")) {
      const slug = decodeURIComponent(cleanUrl.slice("/products/".length).replace(/\/+$/, "")).toLowerCase();
      isValid = validProductSlugs.has(slug);
      if (!isValid) notFoundReason = `محصول '${slug}' در فروشگاه یافت نشد (404)`;
    }

    if (isValid) {
      validLinks.push({ url: item.url, anchorText: item.anchor });
    } else {
      removedLinks.push({ url: item.url, anchorText: item.anchor, reason: notFoundReason });

      // Heal: replace [Anchor](broken-url) with Anchor
      if (item.isHtml) {
        sanitizedContent = sanitizedContent.replace(item.fullMatch, item.anchor);
      } else {
        sanitizedContent = sanitizedContent.replace(item.fullMatch, item.anchor);
      }
    }
  }

  // 5. Clean up any empty callout blocks left without links
  sanitizedContent = sanitizedContent
    .replace(/:::(?:info|tip)\[[^\]]*\]\s*\n(?:\s*-\s*\n)*\s*:::/g, "")
    .replace(/:::(?:info|tip)\[[^\]]*\]\s*:::/g, "");

  return {
    sanitizedContent,
    removed404LinksCount: removedLinks.length,
    validLinksCount: validLinks.length,
    removedLinks,
    validLinks,
  };
}
