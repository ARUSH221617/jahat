"use client";

import { useEffect, useState, use } from "react";
import { useRouter } from "next/navigation";
import { DynamicForm } from "@/components/admin/dynamic-form";
import { testimonialFields, testimonialIcon } from "../../fields";
import { toast } from "sonner";

interface EditTestimonialPageProps {
  params: Promise<{ id: string }>;
}

export default function EditTestimonialPage({ params }: EditTestimonialPageProps) {
  const router = useRouter();
  const { id } = use(params);
  const [testimonial, setTestimonial] = useState<any>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchTestimonial = async () => {
      try {
        const response = await fetch(`/api/admin/testimonials?id=${id}`);
        if (!response.ok) {
          throw new Error("Failed to fetch testimonial details");
        }
        const data = await response.json();
        setTestimonial(data);
      } catch (error) {
        console.error("Error fetching testimonial:", error);
        toast.error("Failed to load testimonial details");
        router.push("/admin/testimonials");
      } finally {
        setLoading(false);
      }
    };

    fetchTestimonial();
  }, [id, router]);

  if (loading) {
    return (
      <div className="p-4 md:p-6 text-center text-muted-foreground text-xs">
        در حال بارگذاری اطلاعات نظر...
      </div>
    );
  }

  return (
    <div className="p-4 md:p-6">
      <DynamicForm
        title="نظر و رضایت‌نامه"
        icon={testimonialIcon}
        fields={testimonialFields}
        initialData={testimonial}
        apiEndpoint="/api/admin/testimonials"
        onSuccess={() => router.push("/admin/testimonials")}
        onCancel={() => router.push("/admin/testimonials")}
      />
    </div>
  );
}
