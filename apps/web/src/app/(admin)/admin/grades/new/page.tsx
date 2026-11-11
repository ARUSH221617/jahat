"use client";

import { useRouter } from "next/navigation";
import { DynamicForm } from "@/components/admin/dynamic-form";
import { courseGradeFields, courseGradeIcon } from "../fields";

export default function NewGradePage() {
  const router = useRouter();

  return (
    <div className="p-4 md:p-6">
      <DynamicForm
        title="پایه تحصیلی"
        icon={courseGradeIcon}
        fields={courseGradeFields}
        initialData={null}
        apiEndpoint="/api/admin/course-grades"
        onSuccess={() => router.push("/admin/grades")}
        onCancel={() => router.push("/admin/grades")}
      />
    </div>
  );
}
