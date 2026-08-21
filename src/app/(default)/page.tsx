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

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "مؤسسه آموزشی جهت | آموزش مهارت‌های تخصصی و کاربردی",
  description:
    "آموزش مهارت‌های کاربردی، برنامه‌نویسی، آفیس و تقویت شیوه مطالعه همراه با مشاوره و پشتیبانی در دوره‌های مؤسسه جهت.",
  keywords: [
    "مؤسسه جهت",
    "آموزش مهارت‌های کاربردی",
    "آموزش برنامه‌نویسی",
    "آموزش ICDL",
    "تایپ ده‌انگشتی",
    "آموزش فتوشاپ",
    "هدایت تحصیلی",
  ],
  openGraph: {
    title: "مؤسسه آموزشی جهت",
    description:
      "آموزش مهارت‌های تخصصی و کاربردی همراه با مشاوره و پشتیبانی در دوره‌های مؤسسه جهت.",
    type: "website",
    locale: "fa_IR",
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
    rawFreeLessons,
    userCount,
    courseCount,
    lessonStats,
    currencySetting,
    videoUrlSetting,
  ] = await Promise.all([
    // 1. Courses
    db.course.findMany({
      take: 6,
      orderBy: [
        { product: { popularity: "desc" } },
        { product: { createdAt: "desc" } },
      ],
      include: {
        product: true,
        instructor: {
          select: { name: true },
        },
        level: true,
        category: true,
        grade: true,
      },
    }),

    // 2. Published Posts
    db.post.findMany({
      where: { published: true },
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

    // 4. Approved Comments with Ratings (supplement for testimonials)
    db.comment.findMany({
      where: {
        status: "APPROVED",
        rating: { gte: 4 },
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

    // 6. Free Preview Lessons
    db.courseLesson.findMany({
      where: { isFreePreview: true },
      take: 3,
      orderBy: { order: "asc" },
      include: {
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

    // 7. Stats
    db.user.count({ where: { role: "USER" } }),
    db.course.count(),
    db.courseLesson.aggregate({
      _sum: { duration: true },
      _count: true,
    }),

    // 8. Settings
    getSetting("currency"),
    getSetting("landing_video_url", "APARAT_VIDEO_URL"),
  ]);

  const currency = currencySetting || "IRR";
  const isIrt = currency === "IRT";

  // Map courses
  const badges = [
    "ویژه بازار کار",
    "پرفروش‌ترین",
    "دوره جدید",
    "پروژه‌محور",
    "ویژه نخبگان",
  ];

  const courses: LandingCourse[] = rawCourses.map((c, index) => {
    const rawPrice = c.product.price;
    const priceVal = isIrt ? Math.floor(rawPrice / 10) : rawPrice;
    const unit = isIrt ? "تومان" : "ریال";
    const priceStr =
      rawPrice === 0
        ? "رایگان"
        : `${priceVal.toLocaleString("fa-IR")} ${unit}`;
    const originalPriceStr =
      rawPrice === 0
        ? ""
        : `${Math.floor(priceVal * 1.3).toLocaleString("fa-IR")} ${unit}`;

    const thumbnail =
      c.product.thumbnail &&
      !c.product.thumbnail.startsWith("//") &&
      !/^(https?:)?\/\//.test(c.product.thumbnail) &&
      !c.product.thumbnail.startsWith("/")
        ? "/images/math_course_card.jpg"
        : c.product.thumbnail || "/images/math_course_card.jpg";

    return {
      id: c.id,
      slug: c.product.slug || c.id,
      title: c.product.title,
      instructor: c.instructor?.name || "مدرس مؤسسه جهت",
      price: priceStr,
      originalPrice: originalPriceStr,
      duration: c.duration || "آموزش جامع",
      level: c.level?.name || "مقدماتی تا پیشرفته",
      badge: badges[index % badges.length],
      thumbnail,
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
        : plainText || "مطالعه مقاله آموزشی و تخصصی مؤسسه جهت.");

    const formattedDate = post.publishedAt
      ? format(new Date(post.publishedAt), "d MMMM yyyy")
      : "به‌تازگی";

    return {
      id: post.id,
      title: post.title,
      description,
      date: formattedDate,
      readTime: calcReadTime(post.content || ""),
      slug: post.slug,
      image: post.featuredImage || "/images/math_course_card.jpg",
    };
  });

  // Map testimonials: combine db.testimonial + approved comments
  const testimonials: LandingTestimonial[] = [];

  if (rawTestimonials.length > 0) {
    for (const t of rawTestimonials) {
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

  // If testimonials are few, enrich with approved user reviews
  if (testimonials.length < 3 && rawComments.length > 0) {
    for (const comment of rawComments) {
      if (testimonials.length >= 6) break;
      testimonials.push({
        id: `comment-${comment.id}`,
        name: comment.user?.name || "دانش‌آموز دوره",
        role: "دانش‌آموز دوره تخصصی",
        content: comment.content,
        rating: comment.rating || 5,
        avatar: comment.user?.avatar || null,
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

  // Map free sample lessons
  const sampleLessons: LandingSampleLesson[] = rawFreeLessons.map(
    (lesson, index) => ({
      id: lesson.id,
      number: index + 1,
      title: lesson.title,
      description:
        lesson.description ||
        `درس نمونه از ${lesson.chapter?.course?.product?.title || "دوره آموزشی"}`,
    })
  );

  // Map stats
  const baseStudents = Math.max(userCount, 2380);
  const baseCourses = Math.max(courseCount, courses.length, 5);
  const totalMinutes = lessonStats._sum.duration || 0;
  const baseHours = Math.max(Math.ceil(totalMinutes / 60), 150);

  const stats: LandingStats = {
    studentsCount: `${baseStudents.toLocaleString("fa-IR")}+`,
    coursesCount: `${baseCourses.toLocaleString("fa-IR")}+`,
    hoursCount: `${baseHours.toLocaleString("fa-IR")}+`,
    satisfactionRate: "۹۷٪",
  };

  // Schema.org structured data for SEO
  const schemaData = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "Organization",
        "@id": "https://jahatintl.com/#organization",
        name: "مؤسسه آموزشی جهت",
        url: "https://jahatintl.com",
        logo: "https://jahatintl.com/images/logo-icon-jahat.png",
        description: "مرکز آموزش مهارت‌های تخصصی و کاربردی",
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
        videoUrl={videoUrlSetting || undefined}
      />
    </>
  );
}
