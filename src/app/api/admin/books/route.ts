import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { auth } from "@/lib/auth";
import { bookSchema, bookUpdateSchema } from "@/lib/validations";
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
      const book = await db.book.findUnique({
        where: { id },
        include: {
          product: true,
          category: true,
        },
      });
      if (!book) {
        return NextResponse.json({ error: "Book not found" }, { status: 404 });
      }
      const currencySetting = await db.setting.findUnique({ where: { key: "currency" } });
      const currency = currencySetting?.value || "IRR";
      return NextResponse.json({
        id: book.id,
        productId: book.productId,
        title: book.product.title,
        slug: book.product.slug,
        description: book.product.description,
        price: book.product.price,
        thumbnail: book.product.thumbnail,
        author: book.author || "",
        pages: book.pages || 0,
        pdfUrl: book.pdfUrl || "",
        category: book.category?.name || "Unknown",
        categoryId: book.categoryId || "",
        currency,
        createdAt: book.product.createdAt,
        updatedAt: book.product.updatedAt,
      });
    }

    const page = parseInt(searchParams.get("page") || "1");
    const limit = parseInt(searchParams.get("limit") || "10");
    const search = searchParams.get("search") || "";
    const skip = (page - 1) * limit;

    const books = await db.book.findMany({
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

    const totalCount = await db.book.count({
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

    const mappedBooks = books.map(b => ({
      id: b.id,
      productId: b.productId,
      title: b.product.title,
      slug: b.product.slug,
      description: b.product.description,
      price: b.product.price,
      thumbnail: b.product.thumbnail,
      author: b.author || "",
      pages: b.pages || 0,
      pdfUrl: b.pdfUrl || "",
      category: b.category?.name || "Unknown",
      categoryId: b.categoryId || "",
      currency,
      createdAt: b.product.createdAt,
      updatedAt: b.product.updatedAt,
    }));

    return NextResponse.json({
      books: mappedBooks,
      pagination: {
        page,
        limit,
        totalCount,
        totalPages: Math.ceil(totalCount / limit),
      },
    });
  } catch (error) {
    console.error("Error fetching books:", error);
    return NextResponse.json({ error: "Failed to fetch books" }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  try {
    const userRole = request.headers.get("x-user-role");
    if (!userRole) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const body = await request.json();
    const result = bookSchema.safeParse(body);
    if (!result.success) {
      return NextResponse.json({ error: "Validation failed", details: result.error.format() }, { status: 400 });
    }

    const { title, description, slug: rawSlug, price, categoryId, author, pages, pdfUrl, thumbnail } = result.data;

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
        type: "BOOK",
      }
    });

    // 2. Create Book subtype record
    const book = await db.book.create({
      data: {
        author,
        pages,
        pdfUrl,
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

    const mappedBook = {
      id: book.id,
      productId: book.productId,
      title: book.product.title,
      slug: book.product.slug,
      description: book.product.description,
      price: book.product.price,
      thumbnail: book.product.thumbnail,
      author: book.author || "",
      pages: book.pages || 0,
      pdfUrl: book.pdfUrl || "",
      category: book.category?.name || "Unknown",
      categoryId: book.categoryId || "",
      currency,
      createdAt: book.product.createdAt,
      updatedAt: book.product.updatedAt,
    };

    return NextResponse.json(mappedBook, { status: 201 });
  } catch (error) {
    console.error("Error creating book:", error);
    return NextResponse.json({ error: "Failed to create book" }, { status: 500 });
  }
}

export async function PUT(request: NextRequest) {
  try {
    const userRole = request.headers.get("x-user-role");
    if (!userRole) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const body = await request.json();
    const result = bookUpdateSchema.safeParse(body);
    if (!result.success) {
      return NextResponse.json({ error: "Validation failed", details: result.error.format() }, { status: 400 });
    }

    const { id, title, description, slug: rawSlug, price, categoryId, author, pages, pdfUrl, thumbnail } = result.data;

    const existingBook = await db.book.findUnique({
      where: { id },
      include: { product: true }
    });
    if (!existingBook) {
      return NextResponse.json({ error: "Book not found" }, { status: 404 });
    }

    // Generate slug if empty or missing, using new title or existing title
    const slug = rawSlug?.trim()
      ? rawSlug.trim()
      : generateSlug(title || existingBook.product.title);

    // 1. Update Product
    await db.product.update({
      where: { id: existingBook.productId },
      data: {
        title: title || undefined,
        slug: slug || undefined,
        description: description || undefined,
        price: price !== undefined ? price : undefined,
        thumbnail: thumbnail || undefined,
      }
    });

    // 2. Update Book subtype
    const updatedBook = await db.book.update({
      where: { id },
      data: {
        author: author || undefined,
        pages: pages !== undefined ? pages : undefined,
        pdfUrl: pdfUrl !== undefined ? pdfUrl : undefined,
        categoryId: categoryId !== undefined ? (categoryId || null) : undefined,
      },
      include: {
        product: true,
        category: true,
      }
    });

    const currencySetting = await db.setting.findUnique({ where: { key: "currency" } });
    const currency = currencySetting?.value || "IRR";

    const mappedBook = {
      id: updatedBook.id,
      productId: updatedBook.productId,
      title: updatedBook.product.title,
      slug: updatedBook.product.slug,
      description: updatedBook.product.description,
      price: updatedBook.product.price,
      thumbnail: updatedBook.product.thumbnail,
      author: updatedBook.author || "",
      pages: updatedBook.pages || 0,
      pdfUrl: updatedBook.pdfUrl || "",
      category: updatedBook.category?.name || "Unknown",
      categoryId: updatedBook.categoryId || "",
      currency,
      createdAt: updatedBook.product.createdAt,
      updatedAt: updatedBook.product.updatedAt,
    };

    return NextResponse.json(mappedBook);
  } catch (error) {
    console.error("Error updating book:", error);
    return NextResponse.json({ error: "Failed to update book" }, { status: 500 });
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
      return NextResponse.json({ error: "شناسه کتاب الزامی است" }, { status: 400 });
    }

    const book = await db.book.findUnique({ where: { id } });
    if (!book) {
      return NextResponse.json({ error: "کتاب مورد نظر یافت نشد" }, { status: 404 });
    }

    await db.$transaction(async (tx) => {
      if (book.productId) {
        await tx.orderItem.deleteMany({ where: { productId: book.productId } });
        await tx.book.deleteMany({ where: { id } });
        await tx.product.deleteMany({ where: { id: book.productId } });
      } else {
        await tx.book.delete({ where: { id } });
      }
    });

    return NextResponse.json({ message: "کتاب با موفقیت حذف شد" });
  } catch (error: any) {
    console.error("Error deleting book:", error);
    return NextResponse.json(
      { error: error?.message || "خطا در حذف کتاب" },
      { status: 500 }
    );
  }
}



