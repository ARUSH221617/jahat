import { entitledOrder } from "@/lib/enrollment";
import { auth } from "@/lib/auth";
import { db } from "@/lib/db";
import { redirect } from "next/navigation";
import Link from "next/link";
import {
  BookOpen,
  GraduationCap,
  Headphones,
  Package,
  FileText,
  Play,
  ExternalLink,
  Book,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { MyPurchasesClient } from "./my-purchases-client";

export default async function CoursesPage() {
  const session = await auth();
  const userId = session?.user?.id;
  if (!userId) {
    redirect("/login");
  }

  // Fetch all successful orders with product details
  const dbOrders = await db.order.findMany({
    where: {
      userId,
      ...entitledOrder,
    },
    include: {
      items: {
        include: {
          product: {
            include: {
              courses: {
                include: {
                  instructor: {
                    select: {
                      name: true,
                    },
                  },
                },
              },
              books: true,
              podcasts: true,
              bundleItems: {
                include: {
                  courses: {
                    include: {
                      instructor: {
                        select: { name: true },
                      },
                    },
                  },
                  books: true,
                  podcasts: true,
                },
              },
            },
          },
        },
      },
    },
  });

  const productsMap = new Map();

  const addProductToMap = (product: any) => {
    if (!product || productsMap.has(product.id)) return;

    const courseObj = product.courses?.[0];
    const bookObj = product.books?.[0];
    const podcastObj = product.podcasts?.[0];

    productsMap.set(product.id, {
      id: product.id,
      title: product.title,
      type: product.type, // COURSE | BOOK | PODCAST | BUNDLE
      thumbnail: product.thumbnail || "/images/placeholder.jpg",
      description: product.description,
      slug: product.slug || product.id,
      // Course specific
      courseId: courseObj?.id,
      instructor: courseObj?.instructor?.name || "مدرس جهت",
      duration: courseObj?.duration || "",
      // Book specific
      author: bookObj?.author || "",
      pages: bookObj?.pages || 0,
      pdfUrl: bookObj?.pdfUrl || "",
      // Podcast specific
      host: podcastObj?.host || "",
      episodes: podcastObj?.episodes || 0,
      audioUrl: podcastObj?.audioUrl || "",
      // Bundle specific
      bundleItemsCount: product.bundleItems?.length || 0,
      bundleItems: product.bundleItems || [],
    });
  };

  for (const order of dbOrders) {
    for (const item of order.items) {
      const product = item.product;
      if (product) {
        addProductToMap(product);

        // If product is a bundle, also add nested products
        if (product.type === "BUNDLE" && Array.isArray(product.bundleItems)) {
          for (const subItem of product.bundleItems) {
            addProductToMap(subItem);
          }
        }
      }
    }
  }

  const purchasedProducts = Array.from(productsMap.values());

  return <MyPurchasesClient products={purchasedProducts} />;
}
