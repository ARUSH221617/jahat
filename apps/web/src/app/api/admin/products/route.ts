import { db } from "@/lib/db";
import { NextRequest, NextResponse } from "next/server";
import { productSchema } from "@/lib/validations";
import { generateSlug } from "@/lib/utils";

export async function GET(request: NextRequest) {
  try {
    const userRole = request.headers.get("x-user-role");
    if (!userRole) {
      return new NextResponse("Unauthorized", { status: 401 });
    }

    const { searchParams } = new URL(request.url);
    const page = parseInt(searchParams.get("page") || "1");
    const limit = parseInt(searchParams.get("limit") || "10");
    const search = searchParams.get("search") || "";
    const typeParam = searchParams.get("type"); // all, COURSE, BOOK, PODCAST, BUNDLE
    const skip = (page - 1) * limit;

    const where: any = {};

    if (typeParam && typeParam !== "all") {
      where.type = typeParam;
    }

    if (search.trim()) {
      where.OR = [
        { title: { contains: search } },
        { description: { contains: search } },
      ];
    }

    const [products, total] = await Promise.all([
      db.product.findMany({
        where,
        skip,
        take: limit,
        orderBy: { createdAt: "desc" },
        include: {
          categories: true,
          tags: true,
          books: true,
          podcasts: true,
          bundleItems: true,
          courses: {
            include: {
              instructor: { select: { id: true, name: true } },
              grade: true,
              chapters: { select: { id: true } },
            },
          },
        },
      }),
      db.product.count({ where }),
    ]);

    // Expose global currency setting to the client
    const currencySetting = await db.setting.findUnique({
      where: { key: "currency" }
    });
    const currency = currencySetting?.value || "IRR";

    const productsWithCurrency = products.map((product) => {
      const course = product.courses?.[0];
      const book = product.books?.[0];
      const podcast = product.podcasts?.[0];

      const courseFeatures = course?.features as any;
      let discountPrice = null;
      let discountPercent = null;
      if (courseFeatures && typeof courseFeatures === "object" && !Array.isArray(courseFeatures)) {
        discountPrice = courseFeatures.discountPrice ?? null;
        discountPercent = courseFeatures.discountPercent ?? null;
      }

      return {
        ...product,
        currency,
        discountPrice,
        discountPercent,
        courseId: course?.id || null,
        bookId: book?.id || null,
        podcastId: podcast?.id || null,
        instructorName: course?.instructor?.name || null,
        gradeName: course?.grade?.name || null,
        chaptersCount: course?.chapters?.length || 0,
        pagesCount: book?.pages || null,
        episodesCount: podcast?.episodes || null,
      };
    });

    return NextResponse.json({
      products: productsWithCurrency,
      pagination: {
        totalCount: total,
        totalPages: Math.ceil(total / limit),
        page,
        limit,
      },
    });
  } catch (error) {
    console.error("[PRODUCTS_GET]", error);
    return new NextResponse("Internal Error", { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  try {
    const userRole = request.headers.get("x-user-role");
    if (!userRole) {
      return new NextResponse("Unauthorized", { status: 401 });
    }

    const json = await request.json();
    const body = productSchema.parse(json);

    // Parse tags
    const tagNames = body.tags
      ? body.tags.split(",").map(t => t.trim()).filter(t => t.length > 0)
      : [];

    const tagsConnect = tagNames.map(name => {
      const slug = name.toLowerCase().replace(/[^a-z0-9\u0600-\u06FF]+/gi, '-').replace(/^-+|-+$/g, '');
      return {
        where: { slug },
        create: { name, slug },
      };
    });

    const bundleProductIds = [
      ...(body.courseIds || []),
      ...(body.bookIds || []),
      ...(body.podcastIds || []),
    ];

    // Generate slug from title if not provided
    const slug = body.slug?.trim()
      ? body.slug.trim()
      : generateSlug(body.title);

    // Create base product
    const product = await db.product.create({
      data: {
        title: body.title,
        slug,
        description: body.description,
        price: body.price,
        thumbnail: body.thumbnail || "",
        type: body.type,
        categories: {
          connect: body.categoryIds?.map(id => ({ id })) || [],
        },
        tags: {
          connectOrCreate: tagsConnect,
        },
        bundleItems: body.type === "BUNDLE" ? {
          connect: bundleProductIds.map(id => ({ id }))
        } : undefined,
      },
    });

    // Create subtype-specific records
    if (body.type === "BOOK") {
      await db.book.create({
        data: {
          productId: product.id,
          author: body.author || "Unknown Author",
          pages: body.pages || 0,
        },
      });
    } else if (body.type === "PODCAST") {
      await db.podcast.create({
        data: {
          productId: product.id,
          host: body.host || "Unknown Host",
          episodes: body.episodes || 0,
        },
      });
    } else if (body.type === "COURSE") {
      if (body.courseId) {
        await db.course.update({
          where: { id: body.courseId },
          data: { productId: product.id },
        });
      }
    }

    return NextResponse.json(product);
  } catch (error) {
    console.error("[PRODUCTS_POST]", error);
    return new NextResponse("Internal Error", { status: 500 });
  }
}



