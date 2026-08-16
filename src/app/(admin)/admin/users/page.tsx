"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { DataTable } from "@/components/admin/data-table";
import { toast } from "sonner";
import { UserAdminData, getUsersColumns } from "./users-table";

export default function UsersPage() {
  const router = useRouter();
  const [refreshTrigger, setRefreshTrigger] = useState(0);

  const fetchUsers = async ({
    page,
    limit,
    search,
  }: {
    page: number;
    limit: number;
    search: string;
  }) => {
    const response = await fetch(
      `/api/admin/users?page=${page}&limit=${limit}&search=${search}`,
    );
    if (!response.ok) {
      throw new Error("Failed to fetch users");
    }
    const data = await response.json();
    return {
      data: data.users,
      pagination: data.pagination,
    };
  };

  const handleAddUser = () => {
    router.push("/admin/users/new");
  };

  const handleEditUser = (user: UserAdminData) => {
    router.push(`/admin/users/${user.id}/edit`);
  };

  const handleDeleteUser = async (user: UserAdminData) => {
    try {
      const response = await fetch(`/api/admin/users?id=${user.id}`, {
        method: "DELETE",
      });

      if (response.ok) {
        toast.success("User deleted successfully");
        setRefreshTrigger((prev) => prev + 1);
        return Promise.resolve();
      } else {
        const result = await response.json();
        toast.error(result.error || "Failed to delete user");
        return Promise.reject();
      }
    } catch (error) {
      console.error("Error deleting user:", error);
      toast.error("An error occurred while deleting the user");
      return Promise.reject();
    }
  };

  const columns = getUsersColumns(handleEditUser, handleDeleteUser);

  return (
    <div className="p-4 md:p-6">
      <DataTable
        key={refreshTrigger}
        title="کاربران سامانه"
        columns={columns}
        fetchData={fetchUsers}
        onAdd={handleAddUser}
        onEdit={handleEditUser}
        onDelete={handleDeleteUser}
        addButtonLabel="افزودن کاربر جدید"
        searchPlaceholder="جستجوی کاربران..."
      />
    </div>
  );
}
