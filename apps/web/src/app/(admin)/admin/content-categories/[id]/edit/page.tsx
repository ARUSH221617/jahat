"use client";

import { useEffect, useState, use } from "react";
import { useRouter } from "next/navigation";
import { DynamicForm } from "@/components/admin/dynamic-form";
import { contentCategoryFields, contentCategoryIcon } from "../../fields";
import { toast } from "sonner";

interface EditContentCategoryPageProps {
  params: Promise<{ id: string }>;
}

export default function EditContentCategoryPage({ params }: EditContentCategoryPageProps) {
  const router = useRouter();
  const { id } = use(params);
  const [category, setCategory] = useState<any>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchCategory = async () => {
      try {
        const response = await fetch(`/api/admin/content-categories?id=${id}`);
        if (!response.ok) {
          throw new Error("Failed to fetch category details");
        }
        const data = await response.json();
        setCategory(data);
      } catch (error) {
        console.error("Error fetching category:", error);
        toast.error("خطا در دریافت اطلاعات دسته‌بندی");
        router.push("/admin/content-categories");
      } finally {
        setLoading(false);
      }
    };

    fetchCategory();
  }, [id, router]);

  if (loading) {
    return (
      <div className="p-4 md:p-6 text-center text-muted-foreground text-xs">
        در حال بارگذاری اطلاعات دسته‌بندی...
      </div>
    );
  }

  return (
    <div className="p-4 md:p-6">
      <DynamicForm
        title="دسته‌بندی محتوا"
        icon={contentCategoryIcon}
        fields={contentCategoryFields}
        initialData={category}
        apiEndpoint="/api/admin/content-categories"
        onSuccess={() => router.push("/admin/content-categories")}
        onCancel={() => router.push("/admin/content-categories")}
      />
    </div>
  );
}
