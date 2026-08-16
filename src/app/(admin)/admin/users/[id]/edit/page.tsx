"use client";

import { useEffect, useState, use } from "react";
import { useRouter } from "next/navigation";
import { DynamicForm } from "@/components/admin/dynamic-form";
import { getUserFields, userIcon } from "../../fields";
import { toast } from "sonner";

interface EditUserPageProps {
  params: Promise<{ id: string }>;
}

export default function EditUserPage({ params }: EditUserPageProps) {
  const router = useRouter();
  const { id } = use(params);
  const [user, setUser] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const fields = getUserFields(true);

  useEffect(() => {
    const fetchUser = async () => {
      try {
        const response = await fetch(`/api/admin/users?id=${id}`);
        if (!response.ok) {
          throw new Error("Failed to fetch user details");
        }
        const data = await response.json();
        setUser(data);
      } catch (error) {
        console.error("Error fetching user:", error);
        toast.error("Failed to load user details");
        router.push("/admin/users");
      } finally {
        setLoading(false);
      }
    };

    fetchUser();
  }, [id, router]);

  if (loading) {
    return (
      <div className="p-4 md:p-6 text-center text-muted-foreground text-xs">
        در حال بارگذاری اطلاعات کاربر...
      </div>
    );
  }

  return (
    <div className="p-4 md:p-6">
      <DynamicForm
        title="کاربر"
        icon={userIcon}
        fields={fields}
        initialData={user}
        apiEndpoint="/api/admin/users"
        onSuccess={() => router.push("/admin/users")}
        onCancel={() => router.push("/admin/users")}
      />
    </div>
  );
}
