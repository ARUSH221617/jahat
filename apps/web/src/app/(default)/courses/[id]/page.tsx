import { db } from "@/lib/db";
import { getSetting } from "@/lib/settings";
import { swrCache } from "@/lib/cache";
import { Metadata } from "next";
import { notFound } from "next/navigation";
import CourseDetailClient from "./CourseDetailClient";

export const dynamic = "force-dynamic";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ id?: string; slug?: string }>;
}): Promise<Metadata> {
  const resolvedParams = await params;
  const rawSlug = resolvedParams.slug || resolvedParams.id || "";
  const cleanSlug = decodeURIComponent(rawSlug).trim();

  try {
    const course = await db.course.findFirst({
      where: {
        OR: [
          { product: { slug: cleanSlug } },
          { product: { id: cleanSlug } },
          { id: cleanSlug },
        ],
      },
      include: {
        product: true,
      },
    });

    if (!course || !course.product) {
      return {
        title: "دوره آموزشی",
        description: "دوره آموزشی در مؤسسه جهت",
      };
    }

    const title = course.product.title;
    const ogTitle = `${course.product.title} | مؤسسه آموزشی جهت`;
    const description =
      course.product.description?.slice(0, 160) ||
      `دوره آموزشی تخصصی ${course.product.title} در مؤسسه آموزشی جهت`;
    const image = course.product.thumbnail || "/images/jahat-og.png";

    return {
      title,
      description,
      openGraph: {
        title: ogTitle,
        description,
        images: [
          {
            url: image,
            width: 1200,
            height: 630,
            alt: course.product.title,
          },
        ],
        type: "website",
        locale: "fa_IR",
      },
      twitter: {
        card: "summary_large_image",
        title: ogTitle,
        description,
        images: [image],
      },
      alternates: {
        canonical: `/courses/${course.product.slug || course.id}`,
      },
    };
  } catch {
    return {
      title: "دوره آموزشی",
      description: "دوره آموزشی در مؤسسه جهت",
    };
  }
}

async function fetchCourseDetail(cleanSlug: string) {
  const [courseRes, currencyRes] = await Promise.allSettled([
    db.course.findFirst({
      where: {
        OR: [
          { product: { slug: cleanSlug } },
          { product: { id: cleanSlug } },
          { id: cleanSlug },
        ],
      },
      include: {
        product: true,
        instructor: {
          select: {
            name: true,
            avatar: true,
          },
        },
        grade: true,
        category: true,
        chapters: {
          include: {
            lessons: {
              include: {
                mediaAsset: {
                  select: {
                    id: true,
                    title: true,
                    hlsMasterUrl: true,
                    thumbnailUrl: true,
                    storyboardVttUrl: true,
                    durationSec: true,
                    resolutions: true,
                    status: true,
                  },
                },
              },
              orderBy: { order: "asc" },
            },
          },
          orderBy: { order: "asc" },
        },
      },
    }),
    getSetting("currency"),
  ]);

  const course = courseRes.status === "fulfilled" ? courseRes.value : null;
  const currencySetting = currencyRes.status === "fulfilled" ? currencyRes.value : undefined;

  if (!course || !course.product) {
    return null;
  }

  // Calculate rating based on ratingMode
  let calculatedRating = course.manualRating || 5.0;
  if (course.ratingMode === "approved_comments" || course.ratingMode === "all_comments") {
    const agg = await db.comment.aggregate({
      where: {
        type: "course",
        connectId: course.id,
        ...(course.ratingMode === "approved_comments" ? { status: "APPROVED" } : {}),
        rating: { not: null },
      },
      _avg: { rating: true },
      _count: { id: true },
    }).catch(() => null);

    if (agg && agg._count.id > 0 && agg._avg.rating !== null) {
      calculatedRating = parseFloat(agg._avg.rating.toFixed(1));
    }
  }

  const featuresData = course.features;
  let discountPercent = null;
  let discountPrice = null;
  let featuresList = featuresData;

  if (featuresData && typeof featuresData === "object" && !Array.isArray(featuresData)) {
    const obj = featuresData as any;
    discountPercent = obj.discountPercent ?? null;
    discountPrice = obj.discountPrice ?? null;
    featuresList = obj.items ?? [];
  }

  const currency = currencySetting || "IRR";

  return {
    id: course.id,
    productId: course.productId,
    rating: calculatedRating,
    ratingMode: course.ratingMode,
    manualRating: course.manualRating,
    title: course.product.title,
    slug: course.product.slug,
    description: course.product.description,
    price: course.product.price,
    discountPercent,
    discountPrice,
    thumbnail: course.product.thumbnail,
    duration: course.duration,
    instructor: course.instructor,
    category: course.category?.name || "Unknown",
    level: course.grade?.name || "کلاس هفتم",
    grade: course.grade,
    targetAudience: course.targetAudience,
    features: featuresList,
    videoUrl: course.videoUrl,
    gallery: course.gallery,
    selectedComments: course.selectedComments,
    chapters: course.chapters,
    currency,
    createdAt: course.product.createdAt ? course.product.createdAt.toISOString() : null,
    updatedAt: course.product.updatedAt ? course.product.updatedAt.toISOString() : null,
  };
}

export default async function CourseDetailPage({
  params,
}: {
  params: Promise<{ id?: string; slug?: string }>;
}) {
  const resolvedParams = await params;
  const rawSlug = resolvedParams.slug || resolvedParams.id || "";
  const cleanSlug = decodeURIComponent(rawSlug).trim();

  const serializedCourse = await swrCache(
    `course:${cleanSlug}`,
    () => fetchCourseDetail(cleanSlug),
    {
      ttlSeconds: 300, // 5 minutes fresh
      staleTtlSeconds: 3600, // 1 hour grace
      tags: ["courses", `course-${cleanSlug}`],
    }
  );

  if (!serializedCourse) {
    notFound();
  }

  return <CourseDetailClient initialCourse={serializedCourse as any} />;
}
