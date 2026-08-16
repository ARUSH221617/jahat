"use client";

import { useEffect, useState, use } from "react";
import { useRouter } from "next/navigation";
import { DynamicForm } from "@/components/admin/dynamic-form";
import { podcastFields, podcastIcon } from "../../fields";
import { toast } from "sonner";

interface EditPodcastPageProps {
  params: Promise<{ id: string }>;
}

export default function EditPodcastPage({ params }: EditPodcastPageProps) {
  const router = useRouter();
  const { id } = use(params);
  const [podcast, setPodcast] = useState<any>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchPodcast = async () => {
      try {
        const response = await fetch(`/api/admin/podcasts?id=${id}`);
        if (!response.ok) {
          throw new Error("Failed to fetch podcast details");
        }
        const data = await response.json();
        setPodcast(data);
      } catch (error) {
        console.error("Error fetching podcast:", error);
        toast.error("Failed to load podcast details");
        router.push("/admin/podcasts");
      } finally {
        setLoading(false);
      }
    };

    fetchPodcast();
  }, [id, router]);

  if (loading) {
    return (
      <div className="p-4 md:p-6 text-center text-muted-foreground text-xs">
        در حال بارگذاری اطلاعات پادکست...
      </div>
    );
  }

  return (
    <div className="p-4 md:p-6">
      <DynamicForm
        title="پادکست صوتی"
        icon={podcastIcon}
        fields={podcastFields}
        initialData={podcast}
        apiEndpoint="/api/admin/podcasts"
        onSuccess={() => router.push("/admin/podcasts")}
        onCancel={() => router.push("/admin/podcasts")}
      />
    </div>
  );
}
