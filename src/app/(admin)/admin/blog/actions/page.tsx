"use client";

import { useState } from "react";
import { DataTable } from "@/components/admin/data-table";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";

export default function BlogActionsPage() {
  const [refreshTrigger, setRefreshTrigger] = useState(0);

  const fetchActions = async ({
    page,
    limit,
    search,
  }: {
    page: number;
    limit: number;
    search: string;
  }) => {
    const url = "/api/admin/blog/actions?page=" + page + "&limit=" + limit + "&search=" + encodeURIComponent(search);
    const response = await fetch(url);
    if (!response.ok) {
      throw new Error("Failed to fetch actions");
    }
    const data = await response.json();
    return {
      data: data.actions,
      pagination: data.pagination,
    };
  };

  const handleAction = async (id: string, action: "APPROVE" | "REJECT") => {
    try {
      const response = await fetch("/api/admin/blog/actions/" + id, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action }),
      });

      if (response.ok) {
        toast.success("Action " + action + " completed successfully");
        setRefreshTrigger((prev) => prev + 1);
      } else {
        const result = await response.text();
        toast.error(result || "Failed to process action");
      }
    } catch (error) {
      console.error("Error processing action:", error);
      toast.error("An error occurred");
    }
  };

  const columns = [
    {
        key: "user_name",
        title: "Writer",
        render: (item: any) => item?.user?.name || "Unknown",
    },
    {
        key: "action",
        title: "Action Type",
    },
    {
        key: "status",
        title: "Status",
    },
    {
        key: "actions",
        title: "Actions",
        render: (data: any) => {
            if (data.status !== "PENDING") return null;
            return (
                <div className="flex gap-2">
                    <Button size="sm" onClick={() => handleAction(data.id, "APPROVE")}>Approve</Button>
                    <Button size="sm" variant="destructive" onClick={() => handleAction(data.id, "REJECT")}>Reject</Button>
                </div>
            );
        }
    }
  ];

  return (
    <div className="p-6">
      <DataTable
        key={refreshTrigger}
        title="Writer Actions Log"
        columns={columns}
        fetchData={fetchActions}
        searchPlaceholder="Search by writer name..."
      />
    </div>
  );
}
