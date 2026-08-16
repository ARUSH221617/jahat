"use client";

import { useRouter } from "next/navigation";
import { DynamicForm } from "@/components/admin/dynamic-form";
import { courseFields, courseIcon } from "../fields";

export default function NewCoursePage() {
  const router = useRouter();

  return (
    <div className="p-4 md:p-6">
      <DynamicForm
        title="دوره آموزشی"
        icon={courseIcon}
        fields={courseFields}
        initialData={null}
        apiEndpoint="/api/admin/courses"
        onSuccess={() => router.push("/admin/courses")}
        onCancel={() => router.push("/admin/courses")}
      />
    </div>
  );
}
