import { db } from "@/lib/db";
import { getSetting } from "@/lib/settings";
import { swrCache } from "@/lib/cache";
import { format } from "date-fns-jalali";
import { calcReadTime, resolveImageSrc } from "@/lib/utils";
import {
  LandingView,
  LandingCourse,
  LandingArticle,
  LandingTestimonial,
  LandingGrade,
  LandingStats,
  LandingSampleLesson,
} from "@/components/landing/LandingView";
import { Metadata } from "next";

export const revalidate = 3600;

export const metadata: Metadata = {
  title: "مؤسسه آموزشی جهت | شتاب‌دهنده آموزش مفهومی ریاضی و مهارت‌های مطالعه",
  description:
    "شتاب‌دهنده قدرتمند یادگیری و آموزش مفهومی و ریشه‌ای ریاضی متوسطه اول (هفتم، هشتم، نهم)، ویدیوهای کوتاه انیمیشنی و سیستم مطالعه مفهومی در مؤسسه جهت. با جهت، برای موفقیت جهت بگیر.",
  keywords: [
    "مؤسسه جهت",
    "آموزش ریاضی متوسطه اول",
    "ریاضی هفتم",
    "ریاضی هشتم",
    "ریاضی نهم",
    "سیستم مطالعه مفهومی",
    "یادگیری مفهومی ریاضی",
    "آموزش انیمیشنی ریاضی",
    "روش مطالعه و مرور",
    "شتاب دهنده آموزشی",
    "مشاوره تحصیلی دانش‌آموز",
  ],
  alternates: {
    canonical: "/",
  },
  openGraph: {
    title: "مؤسسه آموزشی جهت | شتاب‌دهنده یادگیری و آموزش مفهومی",
    description:
      "آموزش ریشه‌ای و مفهومی ریاضی متوسطه اول و سیستم مطالعه مفهومی همراه با مشاوره و همراهی تحصیلی در مؤسسه جهت.",
    type: "website",
    locale: "fa_IR",
  },
  twitter: {
    card: "summary_large_image",
    title: "مؤسسه آموزشی جهت | مسیر درست یادگیری",
    description:
      "یادگیری در جهت یعنی فهمیدن، نه حفظ کردن. آموزش مفهومی ریاضی هفتم، هشتم، نهم و مهارت‌های مطالعه.",
  },
};

const GRADE_LABELS: Record<string, string> = {
  "grade-7": "پایه هفتم",
  "grade 7": "پایه هفتم",
  "grade-8": "پایه هشتم",
  "grade 8": "پایه هشتم",
  "grade-9": "پایه نهم",
  "grade 9": "پایه نهم",
  "grade-10": "پایه دهم",
  "grade 10": "پایه دهم",
  "grade-11": "پایه یازدهم",
  "grade 11": "پایه یازدهم",
  "grade-12": "پایه دوازدهم",
  "grade 12": "پایه دوازدهم",
};

function localizeGradeName(name: string, slug?: string | null): string {
  const bySlug = slug ? GRADE_LABELS[slug.trim().toLowerCase()] : undefined;
  if (bySlug) return bySlug;
  const byName = GRADE_LABELS[name.trim().toLowerCase()];
  if (byName) return byName;
  return name.replace(/\bGrade\s+(\d+)\b/gi, (_, num) => {
    const n = Number(num);
    return `پایه ${Number.isNaN(n) ? num : n.toLocaleString("fa-IR")}`;
  });
}

async function fetchLandingData() {
  const [
    coursesRes,
    postsRes,
    testimonialsRes,
    commentsRes,
    gradesRes,
    previewRes,
    currencyRes,
  ] = await Promise.allSettled([
    // 1. Courses (Products with type COURSE)
    db.product.findMany({
      where: { type: "COURSE" },
      take: 3,
      orderBy: [
        { popularity: "desc" },
        { createdAt: "desc" },
      ],
      include: {
        courses: {
          include: {
            instructor: { select: { name: true } },
            category: true,
            grade: true,
          },
        },
      },
    }),

    // 2. Published Posts
    db.post.findMany({
      where: { status: "PUBLISHED" },
      take: 3,
      orderBy: { publishedAt: "desc" },
      include: {
        author: { select: { name: true } },
        categories: { select: { name: true, slug: true } },
      },
    }),

    // 3. Testimonials
    db.testimonial.findMany({
      take: 6,
      orderBy: { createdAt: "desc" },
    }),

    // 4. Approved Comments marked for Landing only
    db.comment.findMany({
      where: {
        status: "APPROVED",
        showOnLanding: true,
      },
      take: 6,
      orderBy: { createdAt: "desc" },
      include: {
        user: {
          select: { name: true, avatar: true },
        },
      },
    }),

    // 5. Course Grades
    db.courseGrade.findMany({
      orderBy: { name: "asc" },
      include: {
        _count: {
          select: { courses: true },
        },
      },
    }),

    // 6. Free Preview Lesson
    db.courseLesson.findFirst({
      where: {
        isFreePreview: true,
        OR: [
          { mediaAsset: { isNot: null } },
          { videoUrl: { not: null } },
        ],
      },
      orderBy: [
        { chapter: { course: { product: { popularity: "desc" } } } },
        { order: "asc" },
      ],
      include: {
        mediaAsset: true,
        chapter: {
          include: {
            course: {
              include: {
                product: true,
              },
            },
          },
        },
      },
    }),

    // 7. Settings
    getSetting("currency"),
  ]);

  return {
    rawCourses: coursesRes.status === "fulfilled" ? coursesRes.value : [],
    rawPosts: postsRes.status === "fulfilled" ? postsRes.value : [],
    rawTestimonials: testimonialsRes.status === "fulfilled" ? testimonialsRes.value : [],
    rawComments: commentsRes.status === "fulfilled" ? commentsRes.value : [],
    rawGrades: gradesRes.status === "fulfilled" ? gradesRes.value : [],
    freePreviewLesson: previewRes.status === "fulfilled" ? previewRes.value : null,
    currencySetting: currencyRes.status === "fulfilled" ? currencyRes.value : null,
  };
}

export default async function HomePage() {
  const {
    rawCourses,
    rawPosts,
    rawTestimonials,
    rawComments,
    rawGrades,
    freePreviewLesson,
    currencySetting,
  } = await swrCache("landing:page-data", fetchLandingData, {
    ttlSeconds: 300, // 5 minutes fresh cache
    staleTtlSeconds: 3600, // 1 hour stale-while-revalidate grace
    tags: ["landing", "courses", "posts"],
  });

  const currency = currencySetting || "IRR";
  const isIrt = currency === "IRT";

  // Map courses with real and discounted prices
  const courses: LandingCourse[] = rawCourses.map((product) => {
    const course = product.courses?.[0];
    const courseFeatures = course?.features as any;
    let discountPrice: number | null = null;
    let discountPercent: number | null = null;

    if (courseFeatures && typeof courseFeatures === "object" && !Array.isArray(courseFeatures)) {
      discountPrice = courseFeatures.discountPrice ?? null;
      discountPercent = courseFeatures.discountPercent ?? null;
    }

    const basePrice = product.price;
    const hasDiscount =
      (discountPrice !== null && discountPrice > 0 && discountPrice < basePrice) ||
      (discountPercent !== null && discountPercent > 0 && discountPercent < 100);

    const finalPrice = hasDiscount
      ? (discountPrice && discountPrice > 0 ? discountPrice : Math.round(basePrice * (1 - (discountPercent || 0) / 100)))
      : basePrice;

    const unit = isIrt ? "تومان" : "ریال";
    const priceVal = isIrt ? Math.floor(finalPrice / 10) : finalPrice;
    const origVal = isIrt ? Math.floor(basePrice / 10) : basePrice;

    const priceStr = finalPrice === 0 ? "رایگان" : `${priceVal.toLocaleString("fa-IR")} ${unit}`;
    const origPriceStr = hasDiscount && basePrice > 0 ? `${origVal.toLocaleString("fa-IR")} ${unit}` : "";

    const calculatedDiscountPercent = hasDiscount
      ? (discountPercent || Math.round(((basePrice - finalPrice) / basePrice) * 100))
      : undefined;

    return {
      id: product.id,
      slug: product.slug,
      title: product.title,
      instructor: course?.instructor?.name || "مدرس جهت",
      price: priceStr,
      originalPrice: origPriceStr,
      discountPercent: calculatedDiscountPercent,
      duration: course?.duration || "",
      badge: calculatedDiscountPercent ? `٪${calculatedDiscountPercent.toLocaleString("fa-IR")} تخفیف` : undefined,
      thumbnail: resolveImageSrc(product.thumbnail, "/images/math_course_card.jpg"),
    };
  });

  // Map blog articles
  const articles: LandingArticle[] = rawPosts.map((post) => {
    const plainText = post.content
      ? post.content.replace(/<[^>]*>/g, " ").replace(/\s+/g, " ").trim()
      : "";
    const description =
      post.excerpt ||
      (plainText.length > 130
        ? plainText.slice(0, 130) + "..."
        : plainText);

    const formattedDate = post.publishedAt
      ? format(new Date(post.publishedAt), "d MMMM yyyy")
      : "";

    return {
      id: post.id,
      title: post.title,
      description: description || "",
      date: formattedDate,
      readTime: calcReadTime(post.content || ""),
      slug: post.slug,
      image: post.featuredImage || "",
    };
  });

  // Map testimonials: only comments explicitly selected for landing (showOnLanding: true) + static testimonials
  const testimonials: LandingTestimonial[] = [];

  // 1. Featured comments specifically selected by admin for landing page
  for (const comment of rawComments) {
    if (!comment.user?.name) continue;
    if (testimonials.length >= 6) break;
    testimonials.push({
      id: `comment-${comment.id}`,
      name: comment.user.name,
      role: "دانش‌آموز جهت",
      content: comment.content,
      rating: comment.rating || 5,
      avatar: comment.user?.avatar || null,
    });
  }

  // 2. Add static testimonials
  if (rawTestimonials.length > 0) {
    for (const t of rawTestimonials) {
      if (testimonials.length >= 6) break;
      testimonials.push({
        id: t.id,
        name: t.name,
        role: t.role,
        content: t.content,
        rating: 5,
        avatar: t.avatar || null,
      });
    }
  }

  // Map grades directly from database
  const grades: LandingGrade[] = rawGrades.map((g) => ({
    id: g.id,
    slug: g.slug,
    name: localizeGradeName(g.name, g.slug),
    courseCount: g._count?.courses || 0,
  }));

  // Preview lesson data
  const media = freePreviewLesson?.mediaAsset;
  const videoSrc = media?.hlsMasterUrl || freePreviewLesson?.videoUrl || undefined;

  const sampleLessons: LandingSampleLesson[] = freePreviewLesson
    ? [
        {
          id: freePreviewLesson.id,
          number: 1,
          title: freePreviewLesson.title,
          description:
            freePreviewLesson.description ||
            `آموزش مفهومی و ریشه‌ای مبحث ${freePreviewLesson.title} در دوره ${freePreviewLesson.chapter?.course?.product?.title || ""} مؤسسه جهت`,
        },
      ]
    : [];

  const videoData = videoSrc
    ? {
        src: videoSrc,
        poster: media?.thumbnailUrl || freePreviewLesson?.thumbnailImage || undefined,
        title: freePreviewLesson?.title || "",
        chapterTitle: freePreviewLesson?.chapter?.title || undefined,
        courseTitle: freePreviewLesson?.chapter?.course?.product?.title || undefined,
        courseSlug: freePreviewLesson?.chapter?.course?.product?.slug || null,
        resolutions: media?.resolutions || [],
        durationSec: media?.durationSec || (freePreviewLesson?.duration ? freePreviewLesson.duration * 60 : 0),
      }
    : undefined;

  // Static stats for landing page
  const stats: LandingStats = {
    studentsCount: "1,200+",
    coursesCount: "4+",
    hoursCount: "56+",
    satisfactionRate: "۹۶٪",
  };

  // Schema.org structured data for SEO
  const schemaData = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "Organization",
        "@id": "https://jahatedu.ir/#organization",
        name: "مؤسسه آموزشی جهت",
        alternateName: "Jahat Educational Institute",
        url: "https://jahatedu.ir",
        logo: "https://jahatedu.ir/images/logo-icon-jahat.png",
        description: "شتاب‌دهنده قدرتمند آموزشی برای یادگیری بهتر و رشد دانش‌آموز، آموزش مفهومی ریاضی متوسطه اول و سیستم مطالعه مفهومی",
        slogan: "با جهت، برای موفقیت جهت بگیر",
      },
      ...testimonials.map((testimonial) => ({
        "@type": "Review",
        itemReviewed: {
          "@type": "Organization",
          name: "مؤسسه آموزشی جهت",
        },
        reviewRating: {
          "@type": "Rating",
          ratingValue: (testimonial.rating || 5).toString(),
        },
        author: {
          "@type": "Person",
          name: testimonial.name,
        },
        reviewBody: testimonial.content,
      })),
    ],
  };

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(schemaData) }}
      />
      <LandingView
        courses={courses}
        articles={articles}
        testimonials={testimonials}
        grades={grades}
        stats={stats}
        sampleLessons={sampleLessons}
        videoData={videoData}
      />
    </>
  );
}
