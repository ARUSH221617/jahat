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
    rawFreeLessons,
    userCount,
    courseCount,
    lessonStats,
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
  const courses: LandingCourse[] = rawCourses.map((product) => {
    const course = product.courses?.[0];
    const rawPrice = product.price;
    const priceVal = isIrt ? Math.floor(rawPrice / 10) : rawPrice;
    const unit = isIrt ? "تومان" : "ریال";
    const priceStr =
      rawPrice === 0
        ? "رایگان"
        : `${priceVal.toLocaleString("fa-IR")} ${unit}`;

    return {
      id: product.id,
      slug: product.slug,
      title: product.title,
      instructor: course?.instructor?.name || "مدرس جهت",
      price: priceStr,
      originalPrice: "",
      duration: course?.duration || "",
      badge: undefined,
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

  // Supplement with approved user reviews if testimonials are few
  if (testimonials.length < 3 && rawComments.length > 0) {
    for (const comment of rawComments) {
      if (testimonials.length >= 6) break;
      if (!comment.user?.name) continue;
      testimonials.push({
        id: `comment-${comment.id}`,
        name: comment.user.name,
        role: "",
        content: comment.content,
        rating: comment.rating || 0,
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
      description: lesson.description || "",
    })
  );

  // Map stats — use real values only
  const totalMinutes = lessonStats._sum.duration || 0;
  const totalHours = Math.ceil(totalMinutes / 60);

  const stats: LandingStats = {
    studentsCount: userCount > 0 ? `${userCount.toLocaleString("fa-IR")}+` : "۰",
    coursesCount: courseCount > 0 ? `${courseCount.toLocaleString("fa-IR")}+` : "۰",
    hoursCount: totalHours > 0 ? `${totalHours.toLocaleString("fa-IR")}+` : "۰",
    satisfactionRate: "",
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
        videoUrl={videoUrlSetting || undefined}
      />
    </>
  );
}
