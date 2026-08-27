"use client";

import React from "react";
import { ExternalLink } from "lucide-react";

export interface PodcastAdminData {
  id: string;
  productId: string;
  title: string;
  slug?: string;
  description: string;
  price: number;
  thumbnail: string;
  host: string;
  episodes: number;
  audioUrl: string;
  category: string;
  categoryId: string;
  currency?: string;
  createdAt: string;
  updatedAt: string;
}

export function getPodcastsColumns(
  onEdit?: (podcast: PodcastAdminData) => void,
  onDelete?: (podcast: PodcastAdminData) => void
) {
  return [
    {
      key: "title",
      title: "عنوان پادکست",
      render: (podcast: PodcastAdminData) => <div className="font-medium">{podcast.title}</div>,
    },
    {
      key: "host",
      title: "میزبان / گوینده",
      render: (podcast: PodcastAdminData) => podcast.host || "-",
    },
    {
      key: "category",
      title: "دسته‌بندی",
      className: "hidden md:table-cell",
      render: (podcast: PodcastAdminData) => podcast.category,
    },
    {
      key: "episodes",
      title: "تعداد قسمت‌ها",
      className: "hidden md:table-cell",
      render: (podcast: PodcastAdminData) => `${podcast.episodes} قسمت`,
    },
    {
      key: "price",
      title: "قیمت",
      render: (podcast: PodcastAdminData) => {
        const price = podcast.price || 0;
        const currency = podcast.currency || "ریال";
        const displayPrice = currency === "IRT" ? price / 10 : price;
        return (
          <div className="font-medium">
            {displayPrice.toLocaleString("fa-IR")} {currency}
          </div>
        );
      },
    },
    {
      key: "audioUrl",
      title: "فایل صوتی",
      className: "hidden md:table-cell",
      render: (podcast: PodcastAdminData) => {
        if (!podcast.audioUrl) return <span className="text-muted-foreground text-xs">بدون فایل</span>;
        return (
          <a
            href={podcast.audioUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1 text-xs text-primary hover:underline"
          >
            پخش صوت <ExternalLink className="h-3 w-3" />
          </a>
        );
      },
    },
    {
      key: "createdAt",
      title: "تاریخ ثبت",
      className: "hidden md:table-cell",
      render: (podcast: PodcastAdminData) => new Date(podcast.createdAt).toLocaleDateString("fa-IR"),
    },
  ];
}
