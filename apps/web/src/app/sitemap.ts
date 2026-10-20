import { MetadataRoute } from 'next'
import { db } from '@/lib/db'

export const dynamic = "force-dynamic";

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const baseUrl = process.env.NEXT_PUBLIC_BASE_URL || 'https://jahatedu.ir'

  // Static routes
  const routes = [
    '',
    '/about',
    '/courses',
    '/blog',
  ].map((route) => ({
    url: `${baseUrl}${route}`,
    lastModified: new Date(),
    changeFrequency: 'daily' as const,
    priority: route === '' ? 1 : 0.8,
  }))

  let productRoutes: MetadataRoute.Sitemap = []
  let postRoutes: MetadataRoute.Sitemap = []

  try {
    // Dynamic product routes for all types (COURSE, BOOK, PODCAST, BUNDLE)
    const activeProducts = await db.product.findMany({
      where: {
        slug: { not: null },
      },
      select: {
        id: true,
        slug: true,
        type: true,
        updatedAt: true,
      },
    })

    productRoutes = activeProducts
      .filter((product) => product.slug)
      .map((product) => {
        const pathPrefix = product.type === "COURSE" ? "/courses/" : "/products/";
        return {
          url: `${baseUrl}${pathPrefix}${encodeURIComponent(product.slug!)}`,
          lastModified: product.updatedAt,
          changeFrequency: 'weekly' as const,
          priority: product.type === "COURSE" ? 0.8 : 0.7,
        };
      })
  } catch (error) {
    console.error('Failed to fetch products for sitemap:', error)
  }

  try {
    // Dynamic blog post routes
    const posts = await db.post.findMany({
      where: { status: "PUBLISHED" },
      select: {
        slug: true,
        updatedAt: true,
      },
    })

    postRoutes = posts.map((post) => ({
      url: `${baseUrl}/blog/${post.slug}`,
      lastModified: post.updatedAt,
      changeFrequency: 'weekly' as const,
      priority: 0.7,
    }))
  } catch (error) {
    console.error('Failed to fetch posts for sitemap:', error)
  }

  return [...routes, ...productRoutes, ...postRoutes]
}
