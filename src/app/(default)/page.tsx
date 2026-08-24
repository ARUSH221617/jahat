import { db } from "@/lib/db";
import { getSetting } from "@/lib/settings";
import { format } from "date-fns-jalali";
import { calcReadTime } from "@/lib/utils";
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

export default async function HomePage() {
  // Fetch all sections concurrently from database
  const [
    rawCourses,
    rawPosts,
    rawTestimonials,
    rawComments,
    rawGrades,
    math7Course,
    freePreviewLessons,
    currencySetting,
    videoUrlSetting,
  ] = await Promise.all([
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

    // 6. Lesson One of آموزش-ریاضی-هفتم
    db.course.findFirst({
      where: {
        OR: [
          { product: { slug: "آموزش-ریاضی-هفتم" } },
          { product: { slug: "amoozesh-riazi-haftom" } },
          { product: { slug: "riazi-haftom" } },
          { product: { slug: "math-7" } },
          { product: { title: { contains: "ریاضی هفتم" } } },
          { grade: { slug: "grade-7" } },
        ],
      },
      include: {
        product: true,
        chapters: {
          orderBy: { order: "asc" },
          include: {
            lessons: {
              orderBy: { order: "asc" },
              include: {
                mediaAsset: true,
              },
            },
          },
        },
      },
    }),

    // 7. Free Preview Lessons across all courses
    db.courseLesson.findMany({
      where: {
        OR: [
          { isFreePreview: true },
          { videoUrl: { not: null } },
          { mediaAsset: { isNot: null } },
        ],
      },
      orderBy: [
        { isFreePreview: "desc" },
        { chapter: { course: { product: { popularity: "desc" } } } },
        { order: "asc" },
      ],
      take: 6,
      include: {
        mediaAsset: true,
        chapter: {
          include: {
            course: {
              include: {
                product: true,
                instructor: { select: { name: true } },
              },
            },
          },
        },
      },
    }),

    // 8. Settings
    getSetting("currency"),
    getSetting("landing_video_url", "APARAT_VIDEO_URL"),
  ]);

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
      thumbnail: product.thumbnail || "",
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
    name: g.name,
    courseCount: g._count?.courses || 0,
  }));

  // Find the primary free preview lesson across courses
  const primaryFreeLesson =
    freePreviewLessons.find(
      (l) => l.mediaAsset?.hlsMasterUrl || l.videoUrl || l.chapter?.course?.videoUrl
    ) ||
    freePreviewLessons[0] ||
    null;

  const primaryCourse = primaryFreeLesson?.chapter?.course || math7Course;
  const primaryMedia = primaryFreeLesson?.mediaAsset;

  const chapter1 = primaryCourse?.chapters?.[0] || math7Course?.chapters?.[0];
  const lesson1 = primaryFreeLesson || chapter1?.lessons?.[0];

  const sampleLessons: LandingSampleLesson[] = freePreviewLessons.length > 0
    ? freePreviewLessons.slice(0, 3).map((lesson, index) => ({
        id: lesson.id,
        number: index + 1,
        title: lesson.title,
        description:
          lesson.description ||
          `آموزش مفهومی و ریشه‌ای مبحث ${lesson.title} در دوره ${lesson.chapter?.course?.product?.title || "آموزش ریاضی هفتم"} مؤسسه جهت`,
      }))
    : chapter1?.lessons?.length
    ? chapter1.lessons.slice(0, 3).map((lesson, index) => ({
        id: lesson.id,
        number: index + 1,
        title: lesson.title,
        description:
          lesson.description ||
          `آموزش مفهومی و ریشه‌ای مبحث ${lesson.title} در دوره آموزش ریاضی هفتم مؤسسه جهت`,
      }))
    : [
        {
          id: "math7-lesson-1",
          number: 1,
          title: "جلسه اول: راهبردهای حل مسئله (رسم شکل و الگوسازی)",
          description:
            "آموزش مفهومی و گام‌به‌گام روش‌های حل مسئله پایه هفتم به شیوه انیمیشنی، بدون نیاز به حفظ فرمول همراه با تحلیل نمونه سوالات پرتکرار امتحانی.",
        },
        {
          id: "math7-lesson-2",
          number: 2,
          title: "جلسه دوم: راهبرد الگویابی و جدول نظام‌دار",
          description:
            "بررسی الگوهای هندسی و عددی، تکنیک جدول نظام‌دار و روش‌های ساده‌سازی مسائل چالشی ریاضی هفتم.",
        },
        {
          id: "math7-lesson-3",
          number: 3,
          title: "جلسه سوم: حل تشریحی مسائل کاربردی و مهارت‌محور",
          description:
            "تثبیت یادگیری با حل تمرین‌های کتاب درسی و تدریس تکنیک‌های مدیریت زمان در حل مسئله ریاضی.",
        },
      ];

  const sampleVideoUrl =
    primaryMedia?.hlsMasterUrl ||
    primaryFreeLesson?.videoUrl ||
    lesson1?.mediaAsset?.hlsMasterUrl ||
    lesson1?.videoUrl ||
    primaryCourse?.videoUrl ||
    math7Course?.videoUrl ||
    videoUrlSetting ||
    "https://www.aparat.com/video/video/embed/videohash/X9eLw/vt/frame";

  const videoPoster =
    primaryMedia?.thumbnailUrl ||
    primaryFreeLesson?.thumbnailImage ||
    lesson1?.mediaAsset?.thumbnailUrl ||
    lesson1?.thumbnailImage ||
    primaryCourse?.product?.thumbnail ||
    math7Course?.product?.thumbnail ||
    "/images/sample-lesson-cover.jpg";

  const videoTitle =
    primaryFreeLesson?.title
      ? `${primaryFreeLesson.title} (${primaryCourse?.product?.title || "آموزش ریاضی هفتم"})`
      : lesson1?.title
      ? `${lesson1.title} (${primaryCourse?.product?.title || "آموزش ریاضی هفتم"})`
      : "جلسه اول: راهبردهای حل مسئله (آموزش ریاضی هفتم)";

  const chapterTitle =
    primaryFreeLesson?.chapter?.title ||
    chapter1?.title ||
    "فصل اول: راهبردهای حل مسئله";

  const courseTitle = primaryCourse?.product?.title || "آموزش ریاضی هفتم";
  const courseSlug = primaryCourse?.product?.slug || "math-7";

  const videoData = {
    src: sampleVideoUrl,
    poster: videoPoster,
    title: videoTitle,
    chapterTitle,
    courseTitle,
    courseSlug,
    resolutions: primaryMedia?.resolutions || [],
    durationSec:
      primaryMedia?.durationSec ||
      (primaryFreeLesson?.duration ? primaryFreeLesson.duration * 60 : 0),
  };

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
        videoUrl={sampleVideoUrl}
        videoData={videoData}
      />
    </>
  );
}
