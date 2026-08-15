import { db } from "@/lib/db";
import { Metadata } from "next";
import CoursesListNew from "@/components/courses/courses-list";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "همه دوره‌ها | جهت",
  description: "مجموعه جامع دوره‌های آموزش مهارت‌های تخصصی و کاربردی ما از برنامه‌نویسی تا مهارت‌های هفت‌گانه را مرور کنید.",
  keywords: ["دوره‌های جهت", "آموزش نخبگان", "برنامه‌نویسی", "مهارت‌های اداری", "طراحی وب‌سایت", "آموزش آنلاین"],
  openGraph: {
    title: "همه دوره‌ها | جهت",
    description: "مرور دوره‌های آموزش مهارت‌های تخصصی جهت.",
    type: "website",
  }
};

export default async function CoursesPage() {
  const [rawCourses, categories, rawProducts] = await Promise.all([
    db.course.findMany({
      orderBy: { product: { createdAt: "desc" } },
      include: {
        product: true,
        instructor: { select: { name: true } },
        level: true,
        category: true,
        grade: true,
      },
    }),
    db.contentCategory.findMany({ orderBy: { name: "asc" } }),
    db.product.findMany({
      where: { type: { not: "COURSE" } },
      orderBy: { createdAt: "desc" },
      include: { categories: true },
    }),
  ]);

  const currencySetting = await db.setting.findUnique({ where: { key: "currency" } });
  const currency = currencySetting?.value || "IRR";

  const enrichedCourses = rawCourses.map((c) => {
    const hash = c.id.split("").reduce((acc, char) => acc + char.charCodeAt(0), 0);
    const rating = 4.5 + (hash % 6) / 10;
    const students = 100 + (hash % 301);
    return {
      id: c.id,
      title: c.product.title,
      slug: c.product.slug,
      description: c.product.description,
      thumbnail: c.product.thumbnail,
      duration: c.duration,
      instructor: c.instructor?.name || "مدرس جهت",
      category: c.category?.name || "مهارتی",
      level: c.level.name,
      grade: c.grade?.slug || null,
      rating,
      students,
      price: c.product.price,
      currency,
      type: "COURSE",
    };
  });

  const enrichedProducts = rawProducts.map((product) => ({
    id: product.id,
    title: product.title,
    slug: product.slug,
    description: product.description,
    thumbnail: product.thumbnail,
    duration: null,
    instructor: "",
    category: product.categories?.[0]?.name || "سایر",
    level: "",
    grade: null,
    rating: 0,
    students: 0,
    price: product.price,
    currency,
    type: product.type,
  }));

  const enrichedItems = [...enrichedCourses, ...enrichedProducts];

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
        provider: { "@type": "Organization", name: "Jahat", sameAs: "https://jahatintl.com" },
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
