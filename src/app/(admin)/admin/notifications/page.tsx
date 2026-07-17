"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { DataTable } from "@/components/admin/data-table";
import { toast } from "sonner";
import { getNotificationsColumns, NotificationAdminData } from "./notifications-table";

export default function NotificationsPage() {
  const router = useRouter();
  const [refreshTrigger, setRefreshTrigger] = useState(0);

  const fetchNotifications = async ({
    page,
    limit,
    search,
  }: {
    page: number;
    limit: number;
    search: string;
  }) => {
    const response = await fetch(
      `/api/admin/notifications?page=${page}&limit=${limit}&search=${search}`
    );
    if (!response.ok) {
      throw new Error("Failed to fetch notifications");
    }
    const data = await response.json();
    return {
      data: data.notifications,
      pagination: data.pagination,
    };
  };

  const handleAddNotification = () => {
    router.push("/admin/notifications/new");
  };

  const handleDeleteNotification = async (notif: NotificationAdminData) => {
    try {
      const response = await fetch(`/api/admin/notifications?id=${notif.id}`, {
        method: "DELETE",
      });
      if (response.ok) {
        toast.success("Notification log deleted");
        setRefreshTrigger((prev) => prev + 1);
        return Promise.resolve();
      } else {
        const result = await response.json();
        toast.error(result.error || "Failed to delete log");
        return Promise.reject();
      }
    } catch (error) {
      console.error("Error deleting log:", error);
      toast.error("An error occurred");
      return Promise.reject();
    }
  };

  const columns = getNotificationsColumns(handleDeleteNotification);

  return (
    <div className="p-6">
      <DataTable
        key={refreshTrigger}
        title="Notification Logs"
        columns={columns}
        fetchData={fetchNotifications}
        onAdd={handleAddNotification}
        onDelete={handleDeleteNotification}
        addButtonLabel="Send Notification"
        searchPlaceholder="Search notifications..."
      />
    </div>
  );
}
