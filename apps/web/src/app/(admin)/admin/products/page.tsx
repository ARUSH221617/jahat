"use client";

import { useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { DataTable } from "@/components/admin/data-table";
import { toast } from "sonner";
import { getProductColumns, AdminProduct } from "./columns";
import { getCourseGradeColumns, CourseGradeAdminData } from "../grades/grades-table";
import { getCouponColumns, Coupon } from "../coupons/columns";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/admin/tabs";
import { Button } from "@/components/ui/admin/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/admin/dropdown-menu";
import {
  ShoppingBag,
  GraduationCap,
  Award,
  Plus,
  BookOpen,
  Headphones,
  Package,
} from "lucide-react";

export default function ProductsAdminPage() {
  const router = useRouter();
  const searchParams = useSearchParams();

  const tabParam = searchParams.get("tab");
  const activeTab =
    tabParam === "grades" ? "grades" : tabParam === "coupons" ? "coupons" : "catalog";

  const [refreshTrigger, setRefreshTrigger] = useState(0);

  // 1. Master Products Fetcher
  const fetchProducts = async (params: {
    page: number;
    limit: number;
    search: string;
    type?: string;
    [key: string]: any;
  }) => {
    const typeParam = params.type ? `&type=${encodeURIComponent(params.type)}` : "";
    const response = await fetch(
      `/api/admin/products?page=${params.page}&limit=${params.limit}&search=${encodeURIComponent(
        params.search || ""
      )}${typeParam}`
    );
    if (!response.ok) {
      throw new Error("Failed to fetch products");
    }
    const data = await response.json();
    return {
      data: data.products,
      pagination: data.pagination,
    };
  };

  const handleEditProduct = (product: AdminProduct) => {
    if (product.type === "COURSE" && product.courseId) {
      router.push(`/admin/courses/${product.courseId}/edit`);
    } else if (product.type === "BOOK" && product.bookId) {
      router.push(`/admin/books/${product.bookId}/edit`);
    } else if (product.type === "PODCAST" && product.podcastId) {
      router.push(`/admin/podcasts/${product.podcastId}/edit`);
    } else {
      router.push(`/admin/products/${product.id}/edit`);
    }
  };

  const handleDeleteProduct = async (product: AdminProduct) => {
    try {
      const response = await fetch(`/api/admin/products/${product.id}`, {
        method: "DELETE",
      });

      if (response.ok) {
        toast.success("محصول با موفقیت حذف شد");
        setRefreshTrigger((prev) => prev + 1);
        return Promise.resolve();
      } else {
        const result = await response.json().catch(() => ({}));
        toast.error(result.error || "خطا در حذف محصول");
        return Promise.reject();
      }
    } catch (error) {
      console.error("Error deleting product:", error);
      toast.error("خطا در برقراری ارتباط با سرور");
      return Promise.reject();
    }
  };

  // 2. Grades Fetcher & Handlers
  const fetchGrades = async (params: { page: number; limit: number; search: string }) => {
    const response = await fetch(
      `/api/admin/course-grades?page=${params.page}&limit=${params.limit}&search=${encodeURIComponent(
        params.search || ""
      )}`
    );
    if (!response.ok) {
      throw new Error("Failed to fetch grades");
    }
    const data = await response.json();
    return {
      data: data.grades,
      pagination: data.pagination,
    };
  };

  const handleEditGrade = (grade: CourseGradeAdminData) => {
    router.push(`/admin/grades/${grade.id}/edit`);
  };

  const handleDeleteGrade = async (grade: CourseGradeAdminData) => {
    try {
      const response = await fetch(`/api/admin/course-grades?id=${grade.id}`, {
        method: "DELETE",
      });

      if (response.ok) {
        toast.success("پایه تحصیلی با موفقیت حذف شد");
        setRefreshTrigger((prev) => prev + 1);
        return Promise.resolve();
      } else {
        const result = await response.json().catch(() => ({}));
        toast.error(result.error || "خطا در حذف پایه تحصیلی");
        return Promise.reject();
      }
    } catch (error) {
      console.error("Error deleting grade:", error);
      toast.error("خطا در برقراری ارتباط با سرور");
      return Promise.reject();
    }
  };

  // 3. Coupons Fetcher & Handlers
  const fetchCoupons = async (params: { page: number; limit: number; search: string }) => {
    const response = await fetch(
      `/api/admin/coupons?page=${params.page}&limit=${params.limit}&search=${encodeURIComponent(
        params.search || ""
      )}`
    );
    if (!response.ok) {
      throw new Error("Failed to fetch coupons");
    }
    const data = await response.json();
    return {
      data: data.coupons,
      pagination: data.pagination,
    };
  };

  const handleEditCoupon = (coupon: Coupon) => {
    router.push(`/admin/coupons/${coupon.id}/edit`);
  };

  const handleDeleteCoupon = async (coupon: Coupon) => {
    try {
      const response = await fetch(`/api/admin/coupons/${coupon.id}`, {
        method: "DELETE",
      });

      if (response.ok) {
        toast.success("کد تخفیف با موفقیت حذف شد");
        setRefreshTrigger((prev) => prev + 1);
        return Promise.resolve();
      } else {
        const result = await response.json().catch(() => ({}));
        toast.error(result.error || "خطا در حذف کد تخفیف");
        return Promise.reject();
      }
    } catch (error) {
      console.error("Error deleting coupon:", error);
      toast.error("خطا در برقراری ارتباط با سرور");
      return Promise.reject();
    }
  };

  const productFilters = [
    {
      key: "type",
      title: "نوع محصول",
      options: [
        { label: "همه محصولات", value: "all" },
        { label: "دوره‌های آموزشی", value: "COURSE" },
        { label: "کتاب‌های الکترونیکی", value: "BOOK" },
        { label: "پادکست‌های صوتی", value: "PODCAST" },
        { label: "بسته‌های جامع و سایر", value: "BUNDLE" },
      ],
    },
  ];

  const productColumns = getProductColumns(handleEditProduct, handleDeleteProduct);
  const gradeColumns = getCourseGradeColumns(handleEditGrade, handleDeleteGrade);
  const couponColumns = getCouponColumns(handleEditCoupon, handleDeleteCoupon);

  return (
    <div className="p-4 md:p-6 space-y-4 font-sans text-right" dir="rtl">
      <Tabs
        value={activeTab}
        onValueChange={(val) => {
          const url = val === "catalog" ? "/admin/products" : `/admin/products?tab=${val}`;
          router.replace(url);
        }}
        className="space-y-4"
        dir="rtl"
      >
        <div className="flex items-center justify-between flex-wrap gap-3">
          <TabsList className="grid grid-cols-3 w-full sm:w-96 h-10">
            <TabsTrigger value="catalog" className="gap-1.5 text-xs font-semibold">
              <ShoppingBag className="w-4 h-4" />
              کاتالوگ کل محصولات
            </TabsTrigger>
            <TabsTrigger value="grades" className="gap-1.5 text-xs font-semibold">
              <GraduationCap className="w-4 h-4" />
              پایه‌های تحصیلی
            </TabsTrigger>
            <TabsTrigger value="coupons" className="gap-1.5 text-xs font-semibold">
              <Award className="w-4 h-4" />
              کدهای تخفیف
            </TabsTrigger>
          </TabsList>

          {/* Quick Add Menu */}
          {activeTab === "catalog" && (
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button size="sm" className="h-9 gap-1.5 text-xs font-medium bg-primary text-white">
                  <Plus className="w-4 h-4" />
                  افزودن محصول جدید
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="start" className="text-xs min-w-44 text-right">
                <DropdownMenuItem onClick={() => router.push("/admin/courses/new")} className="cursor-pointer">
                  <GraduationCap className="w-4 h-4 ml-2 text-blue-600" />
                  دوره آموزشی جدید
                </DropdownMenuItem>
                <DropdownMenuItem onClick={() => router.push("/admin/books/new")} className="cursor-pointer">
                  <BookOpen className="w-4 h-4 ml-2 text-emerald-600" />
                  کتاب الکترونیکی جدید
                </DropdownMenuItem>
                <DropdownMenuItem onClick={() => router.push("/admin/podcasts/new")} className="cursor-pointer">
                  <Headphones className="w-4 h-4 ml-2 text-purple-600" />
                  پادکست صوتی جدید
                </DropdownMenuItem>
                <DropdownMenuItem onClick={() => router.push("/admin/products/new")} className="cursor-pointer">
                  <Package className="w-4 h-4 ml-2 text-amber-600" />
                  بسته جامع یا محصول فیزیکی
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          )}

          {activeTab === "grades" && (
            <Button
              size="sm"
              className="h-9 gap-1.5 text-xs font-medium"
              onClick={() => router.push("/admin/grades/new")}
            >
              <Plus className="w-4 h-4" />
              افزودن پایه تحصیلی جدید
            </Button>
          )}

          {activeTab === "coupons" && (
            <Button
              size="sm"
              className="h-9 gap-1.5 text-xs font-medium"
              onClick={() => router.push("/admin/coupons/new")}
            >
              <Plus className="w-4 h-4" />
              افزودن کد تخفیف جدید
            </Button>
          )}
        </div>

        <TabsContent value="catalog" className="m-0 space-y-4">
          <DataTable
            key={`catalog-${refreshTrigger}`}
            title="کاتالوگ کل محصولات فروشگاه"
            columns={productColumns}
            filters={productFilters}
            fetchData={fetchProducts}
            searchPlaceholder="جستجوی در عنوان یا توضیحات محصولات..."
          />
        </TabsContent>

        <TabsContent value="grades" className="m-0 space-y-4">
          <DataTable
            key={`grades-${refreshTrigger}`}
            title="پایه‌های تحصیلی دوره‌ها"
            columns={gradeColumns}
            fetchData={fetchGrades}
            onEdit={handleEditGrade}
            onDelete={handleDeleteGrade}
            searchPlaceholder="جستجوی پایه تحصیلی..."
          />
        </TabsContent>

        <TabsContent value="coupons" className="m-0 space-y-4">
          <DataTable
            key={`coupons-${refreshTrigger}`}
            title="کدهای تخفیف و جشنواره‌ها"
            columns={couponColumns}
            fetchData={fetchCoupons}
            onEdit={handleEditCoupon}
            onDelete={handleDeleteCoupon}
            searchPlaceholder="جستجوی کدهای تخفیف..."
          />
        </TabsContent>
      </Tabs>
    </div>
  );
}
