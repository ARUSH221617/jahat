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
    '/certificate',
  ].map((route) => ({
    url: `${baseUrl}${route}`,
    lastModified: new Date(),
    changeFrequency: 'daily' as const,
    priority: route === '' ? 1 : 0.8,
  }))

  let courseRoutes: MetadataRoute.Sitemap = []
  let postRoutes: MetadataRoute.Sitemap = []

  try {
    // Dynamic course routes (Products with type COURSE)
    const courseProducts = await db.product.findMany({
      where: {
        type: "COURSE",
        slug: { not: null },
      },
      select: {
        slug: true,
        updatedAt: true,
      },
    })

    courseRoutes = courseProducts
      .filter((product) => product.slug)
      .map((product) => ({
        url: `${baseUrl}/courses/${encodeURIComponent(product.slug!)}`,
        lastModified: product.updatedAt,
        changeFrequency: 'weekly' as const,
        priority: 0.6,
      }))
  } catch (error) {
    console.error('Failed to fetch courses for sitemap:', error)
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

  return [...routes, ...courseRoutes, ...postRoutes]
}
