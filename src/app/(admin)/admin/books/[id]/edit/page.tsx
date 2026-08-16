"use client";

import { useEffect, useState, use } from "react";
import { useRouter } from "next/navigation";
import { DynamicForm } from "@/components/admin/dynamic-form";
import { bookFields, bookIcon } from "../../fields";
import { toast } from "sonner";

interface EditBookPageProps {
  params: Promise<{ id: string }>;
}

export default function EditBookPage({ params }: EditBookPageProps) {
  const router = useRouter();
  const { id } = use(params);
  const [book, setBook] = useState<any>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchBook = async () => {
      try {
        const response = await fetch(`/api/admin/books?id=${id}`);
        if (!response.ok) {
          throw new Error("Failed to fetch book details");
        }
        const data = await response.json();
        setBook(data);
      } catch (error) {
        console.error("Error fetching book:", error);
        toast.error("Failed to load book details");
        router.push("/admin/books");
      } finally {
        setLoading(false);
      }
    };

    fetchBook();
  }, [id, router]);

  if (loading) {
    return (
      <div className="p-4 md:p-6 text-center text-muted-foreground text-xs">
        در حال بارگذاری اطلاعات کتاب...
      </div>
    );
  }

  return (
    <div className="p-4 md:p-6">
      <DynamicForm
        title="کتاب الکترونیکی"
        icon={bookIcon}
        fields={bookFields}
        initialData={book}
        apiEndpoint="/api/admin/books"
        onSuccess={() => router.push("/admin/books")}
        onCancel={() => router.push("/admin/books")}
      />
    </div>
  );
}
