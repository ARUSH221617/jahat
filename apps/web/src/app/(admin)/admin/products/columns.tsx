"use client";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { format } from "date-fns-jalali";
import {
  GraduationCap,
  BookOpen,
  Headphones,
  ShoppingBag,
  Layers,
  Edit,
  Trash2,
  MoreHorizontal,
} from "lucide-react";
import Link from "next/link";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";

export type AdminProduct = {
  id: string;
  title: string;
  price: number;
  discountPrice?: number | null;
  discountPercent?: number | null;
  type: string;
  currency?: string;
  createdAt: string;
  courseId?: string | null;
  bookId?: string | null;
  podcastId?: string | null;
  instructorName?: string | null;
  gradeName?: string | null;
  chaptersCount?: number;
  pagesCount?: number | null;
  episodesCount?: number | null;
  categories: {
    id: string;
    name: string;
  }[];
};

export const getProductColumns = (
  onEdit: (product: AdminProduct) => void,
  onDelete: (product: AdminProduct) => Promise<void>
) => [
  {
    key: "title",
    title: "عنوان محصول",
    className: "w-[35%]",
    render: (product: AdminProduct) => (
      <div className="flex flex-col gap-0.5">
        <span className="font-semibold text-foreground text-sm line-clamp-1">{product.title}</span>
        <div className="flex items-center gap-2 text-xs text-muted-foreground">
          {product.instructorName && (
            <span>مدرس: {product.instructorName}</span>
          )}
          {product.gradeName && (
            <span className="bg-muted px-1.5 py-0.2 rounded text-[10px]">
              {product.gradeName}
            </span>
          )}
          {product.chaptersCount !== undefined && product.chaptersCount > 0 && (
            <span className="text-[10px] text-sky-600">
              {product.chaptersCount} فصل
            </span>
          )}
          {product.episodesCount !== null && product.episodesCount !== undefined && (
            <span className="text-[10px] text-purple-600">
              {product.episodesCount} قسمت
            </span>
          )}
        </div>
      </div>
    ),
  },
  {
    key: "type",
    title: "نوع محصول",
    className: "w-[15%]",
    render: (product: AdminProduct) => {
      switch (product.type) {
        case "COURSE":
          return (
            <Badge variant="outline" className="bg-blue-500/10 text-blue-600 border-blue-500/20 gap-1 text-xs font-medium">
              <GraduationCap className="w-3 h-3" />
              دوره آموزشی
            </Badge>
          );
        case "BOOK":
          return (
            <Badge variant="outline" className="bg-emerald-500/10 text-emerald-600 border-emerald-500/20 gap-1 text-xs font-medium">
              <BookOpen className="w-3 h-3" />
              کتاب الکترونیکی
            </Badge>
          );
        case "PODCAST":
          return (
            <Badge variant="outline" className="bg-purple-500/10 text-purple-600 border-purple-500/20 gap-1 text-xs font-medium">
              <Headphones className="w-3 h-3" />
              پادکست صوتی
            </Badge>
          );
        case "BUNDLE":
          return (
            <Badge variant="outline" className="bg-amber-500/10 text-amber-600 border-amber-500/20 gap-1 text-xs font-medium">
              <ShoppingBag className="w-3 h-3" />
              بسته جامع
            </Badge>
          );
        default:
          return (
            <Badge variant="outline" className="text-xs">
              {product.type}
            </Badge>
          );
      }
    },
  },
  {
    key: "price",
    title: "قیمت",
    className: "w-[15%]",
    render: (product: AdminProduct) => {
      if (product.price === 0) return <span className="text-emerald-600 font-semibold text-xs">رایگان</span>;
      const isIrt = product.currency === "IRT";
      const unit = isIrt ? "تومان" : "ریال";
      const price = product.price;
      const discountPrice = product.discountPrice;
      const discountPercent = product.discountPercent;

      const hasDiscount =
        (discountPrice !== undefined && discountPrice !== null && discountPrice > 0 && discountPrice < price) ||
        (discountPercent !== undefined && discountPercent !== null && discountPercent > 0 && discountPercent < 100);

      const effectiveFinalPrice = hasDiscount
        ? (discountPrice && discountPrice > 0 ? discountPrice : Math.round(price * (1 - (discountPercent || 0) / 100)))
        : price;

      const displayBasePrice = isIrt ? Math.floor(price / 10) : price;
      const displayFinalPrice = isIrt ? Math.floor(effectiveFinalPrice / 10) : effectiveFinalPrice;

      if (hasDiscount) {
        return (
          <div className="flex flex-col items-start gap-0.5">
            <span className="text-[11px] text-muted-foreground line-through">
              {displayBasePrice.toLocaleString("fa-IR")}
            </span>
            <div className="flex items-center gap-1.5">
              <span className="font-bold text-xs text-rose-600">
                {displayFinalPrice.toLocaleString("fa-IR")} {unit}
              </span>
              {discountPercent ? (
                <span className="bg-rose-100 text-rose-700 text-[10px] font-bold px-1.5 py-0.2 rounded">
                  {discountPercent.toLocaleString("fa-IR")}٪
                </span>
              ) : null}
            </div>
          </div>
        );
      }

      return <span className="font-semibold text-xs">{displayBasePrice.toLocaleString("fa-IR")} {unit}</span>;
    },
  },
  {
    key: "categories",
    title: "دسته‌بندی‌ها",
    className: "w-[15%] hidden md:table-cell",
    render: (product: AdminProduct) => (
      <div className="flex flex-wrap gap-1">
        {product.categories.slice(0, 2).map((cat) => (
          <Badge key={cat.id} variant="secondary" className="text-[10px]">
            {cat.name}
          </Badge>
        ))}
        {product.categories.length > 2 && (
          <span className="text-[10px] text-muted-foreground">+{product.categories.length - 2}</span>
        )}
      </div>
    ),
  },
  {
    key: "createdAt",
    title: "تاریخ ثبت",
    className: "w-[10%] hidden md:table-cell",
    render: (product: AdminProduct) =>
      product.createdAt ? (
        <span className="text-xs text-muted-foreground">
          {format(new Date(product.createdAt), "d MMMM yyyy")}
        </span>
      ) : "-",
  },
  {
    key: "actions",
    title: "عملیات",
    className: "w-[10%]",
    render: (product: AdminProduct) => {
      const isCourse = product.type === "COURSE" && product.courseId;

      return (
        <div className="flex items-center gap-1">
          {isCourse && (
            <Button
              size="sm"
              variant="outline"
              className="h-7 px-2 text-xs gap-1 border-sky-500/30 text-sky-600 hover:bg-sky-500/10"
              asChild
            >
              <Link href={`/admin/courses/${product.courseId}/curriculum`}>
                <Layers className="w-3 h-3" />
                <span className="hidden xl:inline">سرفصل‌ها</span>
              </Link>
            </Button>
          )}

          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="ghost" size="icon" className="h-7 w-7 p-0">
                <MoreHorizontal className="h-4 w-4" />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="text-xs">
              {isCourse ? (
                <>
                  <DropdownMenuItem asChild>
                    <Link href={`/admin/courses/${product.courseId}/curriculum`}>
                      <Layers className="h-3.5 w-3.5 ml-2 text-sky-600" />
                      مدیریت سرفصل‌ها و جلسات
                    </Link>
                  </DropdownMenuItem>
                  <DropdownMenuItem onClick={() => onEdit(product)}>
                    <Edit className="h-3.5 w-3.5 ml-2 text-muted-foreground" />
                    ویرایش مشخصات دوره
                  </DropdownMenuItem>
                </>
              ) : product.type === "BOOK" && product.bookId ? (
                <DropdownMenuItem onClick={() => onEdit(product)}>
                  <Edit className="h-3.5 w-3.5 ml-2 text-muted-foreground" />
                  ویرایش مشخصات کتاب
                </DropdownMenuItem>
              ) : product.type === "PODCAST" && product.podcastId ? (
                <DropdownMenuItem onClick={() => onEdit(product)}>
                  <Edit className="h-3.5 w-3.5 ml-2 text-muted-foreground" />
                  ویرایش مشخصات پادکست
                </DropdownMenuItem>
              ) : (
                <DropdownMenuItem onClick={() => onEdit(product)}>
                  <Edit className="h-3.5 w-3.5 ml-2 text-muted-foreground" />
                  ویرایش مشخصات محصول
                </DropdownMenuItem>
              )}
              <DropdownMenuSeparator />
              <DropdownMenuItem
                onClick={() => onDelete(product)}
                className="text-destructive focus:text-destructive"
              >
                <Trash2 className="h-3.5 w-3.5 ml-2" />
                حذف محصول
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      );
    },
  },
];
