"use client";

import { useRouter } from "next/navigation";
import { DynamicForm } from "@/components/admin/dynamic-form";
import { podcastFields, podcastIcon } from "../fields";

export default function NewPodcastPage() {
  const router = useRouter();

  return (
    <div className="p-4 md:p-6">
      <DynamicForm
        title="پادکست صوتی"
        icon={podcastIcon}
        fields={podcastFields}
        initialData={null}
        apiEndpoint="/api/admin/podcasts"
        onSuccess={() => router.push("/admin/podcasts")}
        onCancel={() => router.push("/admin/podcasts")}
      />
    </div>
  );
}
