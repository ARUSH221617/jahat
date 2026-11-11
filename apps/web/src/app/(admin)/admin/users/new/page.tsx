"use client";

import { useRouter } from "next/navigation";
import { DynamicForm } from "@/components/admin/dynamic-form";
import { getUserFields, userIcon } from "../fields";

export default function NewUserPage() {
  const router = useRouter();
  const fields = getUserFields(false);

  return (
    <div className="p-4 md:p-6">
      <DynamicForm
        title="کاربر"
        icon={userIcon}
        fields={fields}
        initialData={null}
        apiEndpoint="/api/admin/users"
        onSuccess={() => router.push("/admin/users")}
        onCancel={() => router.push("/admin/users")}
      />
    </div>
  );
}
