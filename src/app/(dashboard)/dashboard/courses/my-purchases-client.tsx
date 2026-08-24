"use client";

import { useState } from "react";
import Link from "next/link";
import {
  GraduationCap,
  Book,
  Headphones,
  Package,
  FileText,
  Play,
  ExternalLink,
  BookOpen,
  CheckCircle,
} from "lucide-react";
import { Button } from "@/components/ui/button";

export interface PurchasedProduct {
  id: string;
  title: string;
  type: string; // "COURSE" | "BOOK" | "PODCAST" | "BUNDLE"
  thumbnail: string;
  description: string;
  slug: string;
  courseId?: string;
  instructor?: string;
  duration?: string;
  author?: string;
  pages?: number;
  pdfUrl?: string;
  host?: string;
  episodes?: number;
  audioUrl?: string;
  bundleItemsCount?: number;
  bundleItems?: any[];
}

export function MyPurchasesClient({
  products,
}: {
  products: PurchasedProduct[];
}) {
  const [activeTab, setActiveTab] = useState<string>("ALL");

  const filteredProducts = products.filter((p) => {
    if (activeTab === "ALL") return true;
    return p.type === activeTab;
  });

  const tabs = [
    { id: "ALL", label: "همه محصولات", count: products.length },
    {
      id: "COURSE",
      label: "دوره‌های آموزشی",
      count: products.filter((p) => p.type === "COURSE").length,
      icon: GraduationCap,
    },
    {
      id: "BOOK",
      label: "کتاب‌ها و جزوات",
      count: products.filter((p) => p.type === "BOOK").length,
      icon: Book,
    },
    {
      id: "PODCAST",
      label: "پادکست‌ها",
      count: products.filter((p) => p.type === "PODCAST").length,
      icon: Headphones,
    },
    {
      id: "BUNDLE",
      label: "پکیج‌ها و پادها",
      count: products.filter((p) => p.type === "BUNDLE").length,
      icon: Package,
    },
  ];

  const getTypeBadge = (type: string) => {
    switch (type) {
      case "COURSE":
        return { label: "دوره آموزشی", bg: "bg-violet-500", icon: GraduationCap };
      case "BOOK":
        return { label: "کتاب / جزوه", bg: "bg-emerald-500", icon: Book };
      case "PODCAST":
        return { label: "پادکست صوتی", bg: "bg-amber-500", icon: Headphones };
      case "BUNDLE":
        return { label: "پکیج جامع", bg: "bg-indigo-500", icon: Package };
      default:
        return { label: "محصول", bg: "bg-slate-500", icon: Package };
    }
  };

  return (
    <div className="bg-white rounded-3xl border border-slate-100 p-6 shadow-sm space-y-6" dir="rtl">
      <title>محصولات و دوره‌های من | جهت</title>
      
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between pb-4 border-b border-slate-100 gap-3">
        <div>
          <h3 className="font-extrabold text-[#004e75] text-base sm:text-lg">
            دسترسی به محصولات و دوره‌های من
          </h3>
          <p className="text-xs text-slate-400 font-medium mt-0.5">
            تمامی دوره‌ها، کتاب‌ها، پادکست‌ها و پکیج‌های خریداری‌شده شما
          </p>
        </div>
        <span className="text-xs text-[#219ebc] font-bold bg-[#219ebc]/10 px-3 py-1.5 rounded-full w-fit">
          {products.length.toLocaleString("fa-IR")} محتوای خریداری‌شده
        </span>
      </div>

      {/* Tabs Filter */}
      <div className="flex items-center gap-2 overflow-x-auto pb-2 scrollbar-none">
        {tabs.map((tab) => {
          const Icon = tab.icon;
          const isActive = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id)}
              className={`flex items-center gap-2 px-4 py-2.5 rounded-2xl text-xs font-bold transition-all shrink-0 ${
                isActive
                  ? "bg-[#004e75] text-white shadow-md shadow-[#004e75]/20"
                  : "bg-slate-50 text-slate-600 hover:bg-slate-100 hover:text-[#004e75]"
              }`}
            >
              {Icon && <Icon className="h-4 w-4" />}
              <span>{tab.label}</span>
              <span
                className={`text-[10px] px-1.5 py-0.5 rounded-full font-extrabold ${
                  isActive ? "bg-white/20 text-white" : "bg-slate-200 text-slate-600"
                }`}
              >
                {tab.count.toLocaleString("fa-IR")}
              </span>
            </button>
          );
        })}
      </div>

      {/* Products Grid */}
      {filteredProducts.length > 0 ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
          {filteredProducts.map((product) => {
            const badge = getTypeBadge(product.type);
            const BadgeIcon = badge.icon;

            return (
              <div
                key={product.id}
                className="border border-slate-100 rounded-3xl overflow-hidden hover:shadow-xl hover:-translate-y-1 transition-all duration-300 group flex flex-col justify-between h-full bg-white"
              >
                {/* Thumbnail */}
                <div className="relative aspect-video overflow-hidden bg-slate-100 shrink-0">
                  <img
                    src={product.thumbnail}
                    alt={product.title}
                    className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-105"
                  />
                  <span
                    className={`absolute top-3 right-3 ${badge.bg} text-white text-[10px] font-extrabold px-2.5 py-1 rounded-lg flex items-center gap-1.5 shadow-sm`}
                  >
                    <BadgeIcon className="h-3 w-3" />
                    {badge.label}
                  </span>
                </div>

                {/* Content */}
                <div className="p-5 flex-1 flex flex-col justify-between space-y-4">
                  <div className="space-y-2">
                    <h4 className="font-extrabold text-sm sm:text-base text-[#004e75] leading-snug line-clamp-2">
                      {product.title}
                    </h4>

                    {/* Metadata depending on type */}
                    {product.type === "COURSE" && (
                      <p className="text-xs text-slate-400 font-semibold">
                        مدرس: {product.instructor}
                      </p>
                    )}
                    {product.type === "BOOK" && (
                      <p className="text-xs text-slate-400 font-semibold">
                        نویسنده: {product.author || "جهت"} {product.pages ? `• ${product.pages} صفحه` : ""}
                      </p>
                    )}
                    {product.type === "PODCAST" && (
                      <p className="text-xs text-slate-400 font-semibold">
                        میزبان: {product.host || "جهت"} {product.episodes ? `• ${product.episodes} قسمت` : ""}
                      </p>
                    )}
                    {product.type === "BUNDLE" && (
                      <p className="text-xs text-slate-400 font-semibold">
                        محتوا: شامل {product.bundleItemsCount} آیتم آموزشی
                      </p>
                    )}
                  </div>

                  {/* Actions depending on product type */}
                  <div className="pt-2 border-t border-slate-100">
                    {product.type === "COURSE" && (
                      <Link
                        href={
                          product.slug
                            ? `/dashboard/learn/${encodeURIComponent(product.slug)}`
                            : product.courseId
                            ? `/dashboard/learn/${encodeURIComponent(product.courseId)}`
                            : `/dashboard/learn`
                        }
                        className="w-full"
                      >
                        <Button className="w-full font-bold rounded-xl text-xs py-5 bg-[#219ebc] hover:bg-[#1a8da9] text-white flex items-center justify-center gap-2">
                          <Play className="h-4 w-4" />
                          ورود به دوره آموزشی
                        </Button>
                      </Link>
                    )}

                    {product.type === "BOOK" && (
                      <div className="space-y-2">
                        {product.pdfUrl ? (
                          <a
                            href={product.pdfUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="block w-full"
                          >
                            <Button className="w-full font-bold rounded-xl text-xs py-5 bg-emerald-600 hover:bg-emerald-700 text-white flex items-center justify-center gap-2">
                              <FileText className="h-4 w-4" />
                              دانلود / دانلود نسخه PDF
                            </Button>
                          </a>
                        ) : (
                          <Link href={`/products/${product.id}`} className="block w-full">
                            <Button className="w-full font-bold rounded-xl text-xs py-5 bg-slate-700 hover:bg-slate-800 text-white flex items-center justify-center gap-2">
                              <ExternalLink className="h-4 w-4" />
                              مشاهده جزئیات کتاب
                            </Button>
                          </Link>
                        )}
                      </div>
                    )}

                    {product.type === "PODCAST" && (
                      <div className="space-y-2">
                        {product.audioUrl ? (
                          <a
                            href={product.audioUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="block w-full"
                          >
                            <Button className="w-full font-bold rounded-xl text-xs py-5 bg-amber-600 hover:bg-amber-700 text-white flex items-center justify-center gap-2">
                              <Headphones className="h-4 w-4" />
                              پخش / دانلود پادکست
                            </Button>
                          </a>
                        ) : (
                          <Link href={`/products/${product.id}`} className="block w-full">
                            <Button className="w-full font-bold rounded-xl text-xs py-5 bg-slate-700 hover:bg-slate-800 text-white flex items-center justify-center gap-2">
                              <ExternalLink className="h-4 w-4" />
                              مشاهده پادکست
                            </Button>
                          </Link>
                        )}
                      </div>
                    )}

                    {product.type === "BUNDLE" && (
                      <Link href={`/products/${product.id}`} className="block w-full">
                        <Button className="w-full font-bold rounded-xl text-xs py-5 bg-indigo-600 hover:bg-indigo-700 text-white flex items-center justify-center gap-2">
                          <Package className="h-4 w-4" />
                          مشاهده و دسترسی به پکیج
                        </Button>
                      </Link>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      ) : (
        <div className="text-center py-12 space-y-4">
          <BookOpen className="h-16 w-16 text-slate-200 mx-auto" />
          <h4 className="font-extrabold text-[#004e75] text-base">
            هیچ محتوایی یافت نشد
          </h4>
          <p className="text-xs text-slate-400 font-medium max-w-xs mx-auto leading-relaxed">
            در این دسته‌بندی محصولی جهت نمایش وجود ندارد. با مراجعه به فروشگاه و دوره‌ها می‌توانید محتوای جدید اضافه کنید.
          </p>
          <div className="flex justify-center gap-3 pt-2">
            <Link href="/courses">
              <Button className="bg-[#219ebc] hover:bg-[#1a8da9] text-white font-bold rounded-xl text-xs px-6 py-2">
                مشاهده دوره‌ها
              </Button>
            </Link>
            <Link href="/products">
              <Button variant="outline" className="font-bold rounded-xl text-xs px-6 py-2">
                فروشگاه محصولات
              </Button>
            </Link>
          </div>
        </div>
      )}
    </div>
  );
}
