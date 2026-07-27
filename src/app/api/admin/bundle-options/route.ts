import { db } from "@/lib/db";
import { NextRequest, NextResponse } from "next/server";

/**
 * Returns a flat array of products filtered by type.
 * Used by the DynamicForm relation-badges field for bundle item selection.
 *
 * Query params:
 *   type  – "COURSE" | "BOOK" | "PODCAST"
 */
export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const type = searchParams.get("type");

    if (type === "COURSE") {
      // Courses live in a separate table with a linked product record
      const courses = await db.course.findMany({
        where: { productId: { not: null } },
        select: { title: true, product: { select: { id: true } } },
        orderBy: { title: "asc" },
      });

      const items = courses
        .filter((c) => c.product)
        .map((c) => ({
          id: c.product!.id,
          name: c.title,
        }));

      return NextResponse.json(items);
    }

    // Books and Podcasts are stored as products with the matching type
    const products = await db.product.findMany({
      where: type ? { type } : undefined,
      select: { id: true, title: true },
      orderBy: { title: "asc" },
      take: 200,
    });

    const items = products.map((p) => ({ id: p.id, name: p.title }));

    return NextResponse.json(items);
  } catch (error) {
    console.error("[BUNDLE_OPTIONS_GET]", error);
    return new NextResponse("Internal Error", { status: 500 });
  }
}
