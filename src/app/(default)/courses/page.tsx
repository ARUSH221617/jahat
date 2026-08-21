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
