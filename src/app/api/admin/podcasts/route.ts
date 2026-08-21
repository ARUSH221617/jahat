import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { auth } from "@/lib/auth";
import { podcastSchema, podcastUpdateSchema } from "@/lib/validations";
import { generateSlug } from "@/lib/utils";

export async function GET(request: NextRequest) {
  try {
    const userRole = request.headers.get("x-user-role");
    if (!userRole) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { searchParams } = new URL(request.url);
    const id = searchParams.get("id");
    if (id) {
      const podcast = await db.podcast.findUnique({
        where: { id },
        include: {
          product: true,
          category: true,
        },
      });
      if (!podcast) {
        return NextResponse.json({ error: "Podcast not found" }, { status: 404 });
      }
      const currencySetting = await db.setting.findUnique({ where: { key: "currency" } });
      const currency = currencySetting?.value || "IRR";
      return NextResponse.json({
        id: podcast.id,
        productId: podcast.productId,
        title: podcast.product.title,
        slug: podcast.product.slug,
        description: podcast.product.description,
        price: podcast.product.price,
        thumbnail: podcast.product.thumbnail,
        host: podcast.host || "",
        episodes: podcast.episodes || 0,
        category: podcast.category?.name || "Unknown",
        categoryId: podcast.categoryId || "",
        currency,
        createdAt: podcast.product.createdAt,
        updatedAt: podcast.product.updatedAt,
      });
    }

    const page = parseInt(searchParams.get("page") || "1");
    const limit = parseInt(searchParams.get("limit") || "10");
    const search = searchParams.get("search") || "";
    const skip = (page - 1) * limit;

    const podcasts = await db.podcast.findMany({
      where: {
        product: {
          OR: [
            { title: { contains: search } },
            { description: { contains: search } },
          ],
        }
      },
      skip,
      take: limit,
      orderBy: { product: { createdAt: "desc" } },
      include: {
        product: true,
        category: true,
      },
    });

    const totalCount = await db.podcast.count({
      where: {
        product: {
          OR: [
            { title: { contains: search } },
            { description: { contains: search } },
          ],
        }
      },
    });

    const currencySetting = await db.setting.findUnique({ where: { key: "currency" } });
    const currency = currencySetting?.value || "IRR";

    const mappedPodcasts = podcasts.map(p => ({
      id: p.id,
      productId: p.productId,
      title: p.product.title,
      slug: p.product.slug,
      description: p.product.description,
      price: p.product.price,
      thumbnail: p.product.thumbnail,
      host: p.host || "",
      episodes: p.episodes || 0,
      audioUrl: p.audioUrl || "",
      category: p.category?.name || "Unknown",
      categoryId: p.categoryId || "",
      currency,
      createdAt: p.product.createdAt,
      updatedAt: p.product.updatedAt,
    }));

    return NextResponse.json({
      podcasts: mappedPodcasts,
      pagination: {
        page,
        limit,
        totalCount,
        totalPages: Math.ceil(totalCount / limit),
      },
    });
  } catch (error) {
    console.error("Error fetching podcasts:", error);
    return NextResponse.json({ error: "Failed to fetch podcasts" }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  try {
    const userRole = request.headers.get("x-user-role");
    if (!userRole) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const body = await request.json();
    const result = podcastSchema.safeParse(body);
    if (!result.success) {
      return NextResponse.json({ error: "Validation failed", details: result.error.format() }, { status: 400 });
    }

    const { title, description, slug: rawSlug, price, categoryId, host, episodes, audioUrl, thumbnail } = result.data;

    // Generate slug from title if not provided
    const slug = rawSlug?.trim()
      ? rawSlug.trim()
      : generateSlug(title);

    // 1. Create parent Product
    const product = await db.product.create({
      data: {
        title,
        slug,
        description,
        price,
        thumbnail: thumbnail || "",
        type: "PODCAST",
      }
    });

    // 2. Create Podcast subtype record
    const podcast = await db.podcast.create({
      data: {
        host,
        episodes,
        audioUrl,
        productId: product.id,
        categoryId: categoryId || null,
      },
      include: {
        product: true,
        category: true,
      }
    });

    const currencySetting = await db.setting.findUnique({ where: { key: "currency" } });
    const currency = currencySetting?.value || "IRR";

    const mappedPodcast = {
      id: podcast.id,
      productId: podcast.productId,
      title: podcast.product.title,
      slug: podcast.product.slug,
      description: podcast.product.description,
      price: podcast.product.price,
      thumbnail: podcast.product.thumbnail,
      host: podcast.host || "",
      episodes: podcast.episodes || 0,
      audioUrl: podcast.audioUrl || "",
      category: podcast.category?.name || "Unknown",
      categoryId: podcast.categoryId || "",
      currency,
      createdAt: podcast.product.createdAt,
      updatedAt: podcast.product.updatedAt,
    };

    return NextResponse.json(mappedPodcast, { status: 201 });
  } catch (error) {
    console.error("Error creating podcast:", error);
    return NextResponse.json({ error: "Failed to create podcast" }, { status: 500 });
  }
}

export async function PUT(request: NextRequest) {
  try {
    const userRole = request.headers.get("x-user-role");
    if (!userRole) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const body = await request.json();
    const result = podcastUpdateSchema.safeParse(body);
    if (!result.success) {
      return NextResponse.json({ error: "Validation failed", details: result.error.format() }, { status: 400 });
    }

    const { id, title, description, slug: rawSlug, price, categoryId, host, episodes, audioUrl, thumbnail } = result.data;

    const existingPodcast = await db.podcast.findUnique({
      where: { id },
      include: { product: true }
    });
    if (!existingPodcast) {
      return NextResponse.json({ error: "Podcast not found" }, { status: 404 });
    }

    // Generate slug if empty or missing, using new title or existing title
    const slug = rawSlug?.trim()
      ? rawSlug.trim()
      : generateSlug(title || existingPodcast.product.title);

    // 1. Update Product
    await db.product.update({
      where: { id: existingPodcast.productId },
      data: {
        title: title || undefined,
        slug: slug || undefined,
        description: description || undefined,
        price: price !== undefined ? price : undefined,
        thumbnail: thumbnail || undefined,
      }
    });

    // 2. Update Podcast subtype
    const updatedPodcast = await db.podcast.update({
      where: { id },
      data: {
        host: host || undefined,
        episodes: episodes !== undefined ? episodes : undefined,
        audioUrl: audioUrl !== undefined ? audioUrl : undefined,
        categoryId: categoryId !== undefined ? (categoryId || null) : undefined,
      },
      include: {
        product: true,
        category: true,
      }
    });

    const currencySetting = await db.setting.findUnique({ where: { key: "currency" } });
    const currency = currencySetting?.value || "IRR";

    const mappedPodcast = {
      id: updatedPodcast.id,
      productId: updatedPodcast.productId,
      title: updatedPodcast.product.title,
      slug: updatedPodcast.product.slug,
      description: updatedPodcast.product.description,
      price: updatedPodcast.product.price,
      thumbnail: updatedPodcast.product.thumbnail,
      host: updatedPodcast.host || "",
      episodes: updatedPodcast.episodes || 0,
      audioUrl: updatedPodcast.audioUrl || "",
      category: updatedPodcast.category?.name || "Unknown",
      categoryId: updatedPodcast.categoryId || "",
      currency,
      createdAt: updatedPodcast.product.createdAt,
      updatedAt: updatedPodcast.product.updatedAt,
    };

    return NextResponse.json(mappedPodcast);
  } catch (error) {
    console.error("Error updating podcast:", error);
    return NextResponse.json({ error: "Failed to update podcast" }, { status: 500 });
  }
}

export async function DELETE(request: NextRequest) {
  try {
    let userRole = request.headers.get("x-user-role");
    if (!userRole) {
      const session = await auth();
      userRole = session?.user?.role || null;
    }

    if (!userRole) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { searchParams } = new URL(request.url);
    const id = searchParams.get("id");
    if (!id) {
      return NextResponse.json({ error: "شناسه پادکست الزامی است" }, { status: 400 });
    }

    const podcast = await db.podcast.findUnique({ where: { id } });
    if (!podcast) {
      return NextResponse.json({ error: "پادکست مورد نظر یافت نشد" }, { status: 404 });
    }

    await db.$transaction(async (tx) => {
      if (podcast.productId) {
        await tx.orderItem.deleteMany({ where: { productId: podcast.productId } });
        await tx.podcast.deleteMany({ where: { id } });
        await tx.product.deleteMany({ where: { id: podcast.productId } });
      } else {
        await tx.podcast.delete({ where: { id } });
      }
    });

    return NextResponse.json({ message: "پادکست با موفقیت حذف شد" });
  } catch (error: any) {
    console.error("Error deleting podcast:", error);
    return NextResponse.json(
      { error: error?.message || "خطا در حذف پادکست" },
      { status: 500 }
    );
  }
}



