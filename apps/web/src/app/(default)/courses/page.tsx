import { Suspense } from "react";
import { db } from "@/lib/db";
import { getSetting } from "@/lib/settings";
import { swrCache } from "@/lib/cache";
import { Metadata } from "next";
import CoursesListNew from "@/components/courses/courses-list";
import { CoursesListSkeleton } from "@/components/courses/courses-list-skeleton";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "دوره‌های آموزشی | مؤسسه آموزشی جهت",
  description:
    "مشاهده و ثبت‌نام در دوره‌های آموزش ریاضی متوسطه اول (پایه‌های هفتم، هشتم و نهم)، دوره‌های سیستم مطالعه مفهومی و محصولات آموزشی مؤسسه جهت برای یادگیری عمیق و اصولی.",
  keywords: [
    "دوره‌های مؤسسه جهت",
    "آموزش ریاضی متوسطه اول",
    "دوره ریاضی هفتم",
    "دوره ریاضی هشتم",
    "دوره ریاضی نهم",
    "سیستم مطالعه مفهومی",
    "آموزش انیمیشنی ریاضی",
    "کلاس آنلاین ریاضی",
    "یادگیری مفهومی ریاضی",
  ],
  alternates: {
    canonical: "/courses",
  },
  openGraph: {
    title: "دوره‌های آموزشی مؤسسه جهت | یادگیری مفهومی ریاضی و مهارت مطالعه",
    description:
      "مرور و دسترسی به دوره‌های آموزش مفهومی ریاضی پایه‌های هفتم، هشتم، نهم و متدولوژی مطالعه اصولی مؤسسه جهت.",
    type: "website",
    locale: "fa_IR",
  },
  twitter: {
    card: "summary_large_image",
    title: "دوره‌های آموزشی مؤسسه جهت",
    description:
      "آموزش مفهومی ریاضی متوسطه اول و سیستم مطالعه مفهومی در مؤسسه جهت.",
  },
};

async function fetchCoursesCatalogData() {
  const [productsRes, categoriesRes, orderItemCountsRes, commentAggregatesRes, currencyRes] =
    await Promise.allSettled([
      db.product.findMany({
        orderBy: { createdAt: "desc" },
        include: {
          categories: true,
          courses: {
            include: {
              instructor: { select: { name: true } },
              category: true,
              grade: true,
            },
          },
        },
      }),
      db.contentCategory.findMany({ orderBy: { name: "asc" } }),
      db.orderItem.groupBy({
        by: ["productId"],
        where: {
          order: {
            status: { in: ["SUCCESS", "PAID"] },
          },
        },
        _count: { id: true },
      }),
      db.comment.groupBy({
        by: ["connectId"],
        where: {
          type: "course",
          status: "APPROVED",
          rating: { not: null },
        },
        _avg: { rating: true },
        _count: { id: true },
      }),
      getSetting("currency"),
    ]);

  return {
    products: productsRes.status === "fulfilled" ? productsRes.value : [],
    categories: categoriesRes.status === "fulfilled" ? categoriesRes.value : [],
    orderItemCounts: orderItemCountsRes.status === "fulfilled" ? orderItemCountsRes.value : [],
    commentAggregates: commentAggregatesRes.status === "fulfilled" ? commentAggregatesRes.value : [],
    currencySetting: currencyRes.status === "fulfilled" ? currencyRes.value : undefined,
  };
}

export default async function CoursesPage() {
  const {
    products,
    categories,
    orderItemCounts,
    commentAggregates,
    currencySetting,
  } = await swrCache("courses:catalog", fetchCoursesCatalogData, {
    ttlSeconds: 180, // 3 minutes fresh cache window
    staleTtlSeconds: 3600, // 1 hour grace
    tags: ["courses"],
  });

  const studentCountMap = new Map<string, number>();
  for (const item of orderItemCounts as any[]) {
    studentCountMap.set(item.productId, item._count.id);
  }

  const commentRatingMap = new Map<string, { avg: number | null; count: number }>();
  for (const item of commentAggregates as any[]) {
    if (item.connectId) {
      commentRatingMap.set(item.connectId, {
        avg: item._avg?.rating ?? null,
        count: item._count?.id ?? 0,
      });
    }
  }

  const currency = currencySetting || "IRR";

  const enrichedItems = products.map((product) => {
    const courseExtension = product.courses?.[0] || null;
    const isCourse = product.type === "COURSE" || !!courseExtension;

    // Derive authentic student counts from confirmed orders
    const students = studentCountMap.get(product.id) || 0;

    // Derive authentic ratings from database (approved comments or instructor manual rating)
    let rating = 5.0;
    if (isCourse && courseExtension) {
      const commentAgg = commentRatingMap.get(courseExtension.id);
      if (commentAgg && commentAgg.count > 0 && commentAgg.avg !== null) {
        rating = Math.round(commentAgg.avg * 10) / 10;
      } else if (courseExtension.manualRating) {
        rating = courseExtension.manualRating;
      }
    }

    const courseFeatures = courseExtension?.features as any;
    let discountPrice: number | null = null;
    let discountPercent: number | null = null;

    if (courseFeatures && typeof courseFeatures === "object" && !Array.isArray(courseFeatures)) {
      discountPrice = courseFeatures.discountPrice ?? null;
      discountPercent = courseFeatures.discountPercent ?? null;
    }

    return {
      id: product.id,
      title: product.title,
      slug: product.slug,
      description: product.description,
      thumbnail: product.thumbnail,
      duration: courseExtension?.duration || null,
      instructor: courseExtension?.instructor?.name || (isCourse ? "مدرس جهت" : ""),
      category: courseExtension?.category?.name || product.categories?.[0]?.name || "عمومی",
      grade: courseExtension?.grade?.slug || null,
      rating,
      students,
      price: product.price,
      discountPrice,
      discountPercent,
      currency,
      type: isCourse ? "COURSE" : product.type,
    };
  });

  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "ItemList",
    itemListElement: enrichedItems.map((item, index) => ({
      "@type": item.type === "COURSE" ? "Course" : "Product",
      position: index + 1,
      item: {
        "@type": item.type === "COURSE" ? "Course" : "Product",
        name: item.title,
        description: item.description,
        provider: { "@type": "Organization", name: "مؤسسه آموزشی جهت", alternateName: "Jahat", sameAs: "https://jahatedu.ir" },
        ...(item.type === "COURSE" && {
          hasCourseInstance: { "@type": "CourseInstance", courseMode: "Online", courseWorkload: item.duration },
        }),
        offers: {
          "@type": "Offer",
          price: (currency === "IRT" ? item.price / 10 : item.price).toString(),
          priceCurrency: currency,
        },
      },
    })),
  };

  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }} />
      <Suspense fallback={<CoursesListSkeleton />}>
        <CoursesListNew
          initialItems={enrichedItems}
          totalItems={enrichedItems.length}
          categories={categories.map((category) => category.name)}
        />
      </Suspense>
    </>
  );
}
