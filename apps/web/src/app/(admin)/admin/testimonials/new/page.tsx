"use client";

import { useRouter } from "next/navigation";
import { DynamicForm } from "@/components/admin/dynamic-form";
import { testimonialFields, testimonialIcon } from "../fields";

export default function NewTestimonialPage() {
  const router = useRouter();

  return (
    <div className="p-4 md:p-6">
      <DynamicForm
        title="نظر و رضایت‌نامه"
        icon={testimonialIcon}
        fields={testimonialFields}
        initialData={null}
        apiEndpoint="/api/admin/testimonials"
        onSuccess={() => router.push("/admin/testimonials")}
        onCancel={() => router.push("/admin/testimonials")}
      />
    </div>
  );
}
