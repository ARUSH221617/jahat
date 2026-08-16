"use client";

import { useEffect, useState, use } from "react";
import { useRouter } from "next/navigation";
import { DynamicForm } from "@/components/admin/dynamic-form";
import { productFields, productIcon } from "../../fields";
import { toast } from "sonner";

interface EditProductPageProps {
  params: Promise<{ id: string }>;
}

export default function EditProductPage({ params }: EditProductPageProps) {
  const router = useRouter();
  const { id } = use(params);
  const [product, setProduct] = useState<any>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchProduct = async () => {
      try {
        const response = await fetch(`/api/admin/products/${id}`);
        if (!response.ok) {
          throw new Error("Failed to fetch product details");
        }
        const data = await response.json();

        // Flatten the API response into the shape the DynamicForm expects
        const formData: Record<string, any> = {
          ...data,
          categoryIds: data.categories?.map((c: any) => c.id) || [],
          tags: data.tags?.map((t: any) => t.name).join(", ") || "",
          courseId: data.courses?.[0]?.id || "",
          author: data.books?.[0]?.author || "",
          pages: data.books?.[0]?.pages || 0,
          host: data.podcasts?.[0]?.host || "",
          episodes: data.podcasts?.[0]?.episodes || 0,
          courseIds:
            data.bundleItems
              ?.filter((item: any) => item.type === "COURSE")
              .map((item: any) => item.id) || [],
          bookIds:
            data.bundleItems
              ?.filter((item: any) => item.type === "BOOK")
              .map((item: any) => item.id) || [],
          podcastIds:
            data.bundleItems
              ?.filter((item: any) => item.type === "PODCAST")
              .map((item: any) => item.id) || [],
        };

        setProduct(formData);
      } catch (error) {
        console.error("Error fetching product:", error);
        toast.error("Failed to load product details");
        router.push("/admin/products");
      } finally {
        setLoading(false);
      }
    };

    fetchProduct();
  }, [id, router]);

  if (loading) {
    return (
      <div className="p-4 md:p-6 text-center text-muted-foreground text-xs">
        در حال بارگذاری اطلاعات محصول...
      </div>
    );
  }

  return (
    <div className="p-4 md:p-6">
      <DynamicForm
        title="محصول"
        icon={productIcon}
        fields={productFields}
        initialData={product}
        apiEndpoint="/api/admin/products"
        appendIdToUrl={true}
        onSuccess={() => router.push("/admin/products")}
        onCancel={() => router.push("/admin/products")}
      />
    </div>
  );
}
