import { db } from "@/lib/db";
import { auth } from "@/lib/auth";
import { NextRequest, NextResponse } from "next/server";
import { productUpdateSchema } from "@/lib/validations";
import { generateSlug } from "@/lib/utils";

export async function GET(
  request: NextRequest,
  props: { params: Promise<{ id: string }> }
) {
  const params = await props.params;
  try {
    const userRole = request.headers.get("x-user-role");
    if (!userRole) {
      return new NextResponse("Unauthorized", { status: 401 });
    }

    const product = await db.product.findUnique({
      where: { id: params.id },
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
          }
        }
      },
    });

    if (!product) {
      return new NextResponse("Not Found", { status: 404 });
    }

    return NextResponse.json(product);
  } catch (error) {
    console.error("[PRODUCT_GET_ID]", error);
    return new NextResponse("Internal Error", { status: 500 });
  }
}

export async function PUT(
  request: NextRequest,
  props: { params: Promise<{ id: string }> }
) {
  const params = await props.params;
  try {
    const userRole = request.headers.get("x-user-role");
    if (!userRole) {
      return new NextResponse("Unauthorized", { status: 401 });
    }

    const json = await request.json();
    const body = productUpdateSchema.parse(json);

    // Parse tags
    const tagNames = body.tags
      ? body.tags.split(",").map(t => t.trim()).filter(t => t.length > 0)
      : [];

    const tagsConnect = [];
    for (const name of tagNames) {
      const slug = name.toLowerCase().replace(/[^a-z0-9\u0600-\u06FF]+/gi, '-').replace(/^-+|-+$/g, '');
      tagsConnect.push({
        where: { slug },
        create: { name, slug },
      });
    }

    const bundleProductIds = [
      ...(body.courseIds || []),
      ...(body.bookIds || []),
      ...(body.podcastIds || []),
    ];

    const existingProduct = await db.product.findUnique({
      where: { id: params.id },
      select: { title: true }
    });

    if (!existingProduct) {
      return new NextResponse("Not Found", { status: 404 });
    }

    // Generate slug from title if not provided/empty, falling back to existing title
    const productSlug = body.slug?.trim()
      ? body.slug.trim()
      : generateSlug(body.title || existingProduct.title);

    // Update base product
    const product = await db.product.update({
      where: { id: params.id },
      data: {
        title: body.title,
        slug: productSlug,
        description: body.description,
        price: body.price,
        thumbnail: body.thumbnail,
        type: body.type,
        categories: {
          set: [],
          connect: body.categoryIds?.map(id => ({ id })) || [],
        },
        tags: {
          set: [],
          connectOrCreate: tagsConnect,
        },
        bundleItems: body.type === "BUNDLE" ? {
          set: bundleProductIds.map(id => ({ id }))
        } : {
          set: []
        }
      },
    });

    // Update or create subtype specifics
    if (body.type === "BOOK") {
      const existingBook = await db.book.findFirst({ where: { productId: product.id } });
      if (existingBook) {
        await db.book.update({
          where: { id: existingBook.id },
          data: {
            author: body.author || "Unknown Author",
            pages: body.pages || 0,
          },
        });
      } else {
        await db.book.create({
          data: {
            productId: product.id,
            author: body.author || "Unknown Author",
            pages: body.pages || 0,
          },
        });
      }
    } else if (body.type === "PODCAST") {
      const existingPodcast = await db.podcast.findFirst({ where: { productId: product.id } });
      if (existingPodcast) {
        await db.podcast.update({
          where: { id: existingPodcast.id },
          data: {
            host: body.host || "Unknown Host",
            episodes: body.episodes || 0,
          },
        });
      } else {
        await db.podcast.create({
          data: {
            productId: product.id,
            host: body.host || "Unknown Host",
            episodes: body.episodes || 0,
          },
        });
      }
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
    console.error("[PRODUCT_PUT_ID]", error);
    return new NextResponse("Internal Error", { status: 500 });
  }
}

export async function DELETE(
  request: NextRequest,
  props: { params: Promise<{ id: string }> }
) {
  const params = await props.params;
  try {
    let userRole = request.headers.get("x-user-role");
    if (!userRole) {
      const session = await auth();
      userRole = session?.user?.role || null;
    }

    if (!userRole) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    await db.$transaction(async (tx) => {
      // Clean up order items
      await tx.orderItem.deleteMany({ where: { productId: params.id } });

      // Clean up linked course/book/podcast if any
      const course = await tx.course.findFirst({ where: { productId: params.id }, select: { id: true } });
      if (course) {
        await tx.certificate.deleteMany({ where: { courseId: course.id } });
        await tx.course.deleteMany({ where: { id: course.id } });
      }

      await tx.book.deleteMany({ where: { productId: params.id } });
      await tx.podcast.deleteMany({ where: { productId: params.id } });

      await tx.product.delete({
        where: { id: params.id },
      });
    });

    return NextResponse.json({ message: "محصول با موفقیت حذف شد" }, { status: 200 });
  } catch (error: any) {
    console.error("[PRODUCT_DELETE]", error);
    return NextResponse.json(
      { error: error?.message || "خطا در حذف محصول" },
      { status: 500 }
    );
  }
}


