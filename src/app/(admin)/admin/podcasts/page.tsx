"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { DataTable } from "@/components/admin/data-table";
import { toast } from "sonner";
import { getPodcastsColumns, PodcastAdminData } from "./podcasts-table";

export default function PodcastsPage() {
  const router = useRouter();
  const [refreshTrigger, setRefreshTrigger] = useState(0);

  const fetchPodcasts = async ({
    page,
    limit,
    search,
  }: {
    page: number;
    limit: number;
    search: string;
  }) => {
    const response = await fetch(
      `/api/admin/podcasts?page=${page}&limit=${limit}&search=${search}`,
    );
    if (!response.ok) {
      throw new Error("Failed to fetch podcasts");
    }
    const data = await response.json();
    return {
      data: data.podcasts,
      pagination: data.pagination,
    };
  };

  const handleAddPodcast = () => {
    router.push("/admin/podcasts/new");
  };

  const handleEditPodcast = (podcast: PodcastAdminData) => {
    router.push(`/admin/podcasts/${podcast.id}/edit`);
  };

  const handleDeletePodcast = async (podcast: PodcastAdminData) => {
    try {
      const response = await fetch(`/api/admin/podcasts?id=${podcast.id}`, {
        method: "DELETE",
      });
      if (response.ok) {
        toast.success("Podcast deleted successfully");
        setRefreshTrigger((prev) => prev + 1);
        return Promise.resolve();
      } else {
        const result = await response.json();
        toast.error(result.error || "Failed to delete podcast");
        return Promise.reject();
      }
    } catch (error) {
      console.error("Error deleting podcast:", error);
      toast.error("An error occurred while deleting the podcast");
      return Promise.reject();
    }
  };

  const columns = getPodcastsColumns(handleEditPodcast, handleDeletePodcast);

  return (
    <div className="p-4 md:p-6">
      <DataTable
        key={refreshTrigger}
        title="پادکست‌های صوتی"
        columns={columns}
        fetchData={fetchPodcasts}
        onAdd={handleAddPodcast}
        onEdit={handleEditPodcast}
        onDelete={handleDeletePodcast}
        addButtonLabel="افزودن پادکست جدید"
        searchPlaceholder="جستجوی پادکست‌ها..."
      />
    </div>
  );
}
