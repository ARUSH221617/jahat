import { FooterClient } from "./footer-client";
import { db } from "@/lib/db";
import { getCourses } from "@/lib/data-fetching";

export default async function Footer() {
  let courses: { id: string; title: string; slug: string | null }[] = [];
  try {
    const products = await db.product.findMany({
      where: { type: "COURSE" },
      take: 4,
      orderBy: [{ popularity: "desc" }, { createdAt: "desc" }],
      select: {
        id: true,
        title: true,
        slug: true,
      },
    });

    courses = products;
  } catch (error) {
    try {
      const allCourses = await getCourses();
      courses = allCourses.slice(0, 4).map((c) => ({
        id: c.id,
        title: c.title,
        slug: (c as any).slug || null,
      }));
    } catch {
      courses = [];
    }
  }

  return <FooterClient initialCourses={courses} />;
}
