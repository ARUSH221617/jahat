import { db } from "@/lib/db";
import { Metadata } from "next";
import CoursesListNew from "@/components/courses/courses-list";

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

export default async function CoursesPage() {
  const [products, categories] = await Promise.all([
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
  ]);

  const currencySetting = await db.setting.findUnique({ where: { key: "currency" } });
  const currency = currencySetting?.value || "IRR";

  const enrichedItems = products.map((product) => {
    const courseExtension = product.courses?.[0] || null;
    const isCourse = product.type === "COURSE" || !!courseExtension;

    const hash = product.id.split("").reduce((acc, char) => acc + char.charCodeAt(0), 0);
    const rating = isCourse ? 4.5 + (hash % 6) / 10 : 0;
    const students = isCourse ? 100 + (hash % 301) : 0;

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
      <CoursesListNew
        initialItems={enrichedItems}
        totalItems={enrichedItems.length}
        categories={categories.map((category) => category.name)}
      />
    </>
  );
}
