"use client";

import { useState, useEffect, useMemo } from "react";
import Image from "next/image";
import { Button } from "@/components/ui/button";
import {
  Search,
  Clock,
  Users,
  BookOpen,
  Star,
  SlidersHorizontal,
  GraduationCap,
  ArrowLeft,
  TrendingUp,
  FileText,
} from "lucide-react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { resolveImageSrc } from "@/lib/utils";

const COURSES_PER_PAGE = 9;

function localizeCourseGradeLabel(grade?: string | null): string | null {
  if (!grade) return null;
  const normalized = grade.trim().toLowerCase();
  const map: Record<string, string> = {
    "grade-7": "پایه هفتم",
    "grade 7": "پایه هفتم",
    "grade-8": "پایه هشتم",
    "grade 8": "پایه هشتم",
    "grade-9": "پایه نهم",
    "grade 9": "پایه نهم",
    "grade-10": "پایه دهم",
    "grade 10": "پایه دهم",
    "grade-11": "پایه یازدهم",
    "grade 11": "پایه یازدهم",
    "grade-12": "پایه دوازدهم",
    "grade 12": "پایه دوازدهم",
  };
  return map[normalized] || grade;
}

interface Course {
  id: string;
  slug?: string | null;
  title: string;
  description: string;
  category: string;
  grade?: string | null;
  duration: string | null;
  price: number;
  discountPrice?: number | null;
  discountPercent?: number | null;
  currency?: string;
  thumbnail: string | null;
  instructor?: string;
  rating?: number;
  students?: number;
  type: string;
}

interface CoursesListProps {
  initialItems: Course[];
  totalItems: number;
  categories: string[];
}

function FilterLink({
  active,
  onClick,
  children,
}: {
  active: boolean;
  onClick: () => void;
  children: React.ReactNode;
}) {
  return (
    <button
      onClick={onClick}
      className={`flex items-center gap-2 text-sm py-2 px-3 rounded-xl transition-all duration-200 text-right w-full ${
        active
          ? "bg-primary text-white font-semibold shadow-sm"
          : "text-slate-600 hover:bg-slate-100 hover:text-slate-800"
      }`}
    >
      {children}
    </button>
  );
}

export default function CoursesList({
  initialItems,
  totalItems,
  categories,
}: CoursesListProps) {
  const searchParams = useSearchParams();
  const gradeParam = searchParams.get("grade");
  const typeParam = searchParams.get("type");

  const [search, setSearch] = useState("");
  const [selectedType, setSelectedType] = useState("All");
  const [selectedCategory, setSelectedCategory] = useState("All");
  const [selectedGrade, setSelectedGrade] = useState("All");
  const [visibleCount, setVisibleCount] = useState(COURSES_PER_PAGE);

  useEffect(() => {
    if (gradeParam) {
      setSelectedGrade(gradeParam);
    } else {
      setSelectedGrade("All");
    }
  }, [gradeParam]);

  useEffect(() => {
    if (typeParam) {
      setSelectedType(typeParam.toUpperCase());
    } else {
      setSelectedType("All");
    }
  }, [typeParam]);

  const categoriesList = useMemo(() => ["All", ...categories], [categories]);

  const typeOptions = [
    { id: "All", label: "همه" },
    { id: "COURSE", label: "دوره" },
    { id: "PRODUCT", label: "محصول" },
    { id: "BOOK", label: "کتاب" },
    { id: "PODCAST", label: "پادکست" },
  ];

  const filtered = useMemo(() => {
    let list = [...initialItems];
    if (search) {
      const q = search.toLowerCase();
      list = list.filter(
        (c) =>
          c.title.toLowerCase().includes(q) ||
          c.description.toLowerCase().includes(q) ||
          (c.instructor?.toLowerCase().includes(q) ?? false),
      );
    }
    if (selectedType !== "All") {
      list = list.filter((c) =>
        selectedType === "PRODUCT"
          ? c.type !== "COURSE"
          : c.type === selectedType,
      );
    }
    if (selectedCategory !== "All")
      list = list.filter((c) => c.category === selectedCategory);
    if (selectedGrade !== "All")
      list = list.filter((c) => c.grade === selectedGrade);
    return list;
  }, [initialItems, search, selectedType, selectedCategory, selectedGrade]);

  const visible = filtered.slice(0, visibleCount);
  const hasMore = visibleCount < filtered.length;

  const clearFilters = () => {
    setSearch("");
    setSelectedType("All");
    setSelectedCategory("All");
    setSelectedGrade("All");
    setVisibleCount(COURSES_PER_PAGE);
  };

  const isFiltered =
    search ||
    selectedType !== "All" ||
    selectedCategory !== "All" ||
    selectedGrade !== "All";

  return (
    <div className="min-h-screen pb-20" dir="rtl">
      {/* ── Hero Banner ── */}
      <div className="relative pt-28 overflow-hidden bg-linear-to-l from-primary via-primary/80 to-primary/60 text-white">
        <div className="absolute -top-16 -right-16 w-64 h-64 bg-white/5 rounded-full blur-3xl" />
        <div className="absolute -bottom-16 -left-16 w-80 h-80 bg-white/5 rounded-full blur-3xl" />

        <div className="relative container mx-auto px-4 py-16 text-center space-y-5">
          <div className="inline-flex items-center gap-2 bg-white/10 border border-white/20 rounded-full px-4 py-1.5 text-xs font-medium backdrop-blur-sm">
            <GraduationCap className="h-3.5 w-3.5" />
            دوره‌های آموزشی تخصصی
          </div>
          <h1 className="text-3xl sm:text-5xl font-extrabold tracking-tight">
            دوره‌های آموزشی <span className="text-[#8ecae6]">جهت</span>
          </h1>
          <p className="text-sm sm:text-base text-blue-100 max-w-xl mx-auto leading-relaxed">
            برنامه‌های مهارتی جامعی که برای ارتقای توانایی‌های شما طراحی شده‌اند
            را کاوش کنید
          </p>

          {/* Hero search */}
          <div className="max-w-lg mx-auto relative mt-2">
            <input
              type="text"
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setVisibleCount(COURSES_PER_PAGE);
              }}
              placeholder="جستجو در دوره‌ها..."
              suppressHydrationWarning
              className="w-full pr-5 pl-12 py-3.5 text-sm rounded-2xl bg-white/10 border border-white/20 text-white placeholder-blue-200 backdrop-blur-sm focus:outline-none focus:ring-2 focus:ring-white/30 focus:bg-white/20 transition-all"
            />
            <Search className="absolute left-4 top-1/2 -translate-y-1/2 h-4 w-4 text-blue-200" />
          </div>
        </div>
      </div>

      {/* ── Main Content ── */}
      <div className="container mx-auto px-4 mt-10">
        <div className="grid lg:grid-cols-4 gap-8">
          {/* ── Sidebar ── */}
          <aside className="space-y-5 lg:col-span-1">
            {/* Categories */}
            <div className="bg-white rounded-2xl border border-slate-100 shadow-sm overflow-hidden">
              <div className="px-5 py-4 border-b border-slate-50 flex items-center gap-2">
                <SlidersHorizontal className="h-4 w-4 text-primary" />
                <h3 className="font-bold text-slate-800 text-sm">نوع</h3>
              </div>
              <div className="p-3 space-y-1">
                {typeOptions.map((typeOption) => (
                  <FilterLink
                    key={typeOption.id}
                    active={selectedType === typeOption.id}
                    onClick={() => {
                      setSelectedType(typeOption.id);
                      setVisibleCount(COURSES_PER_PAGE);
                    }}
                  >
                    {typeOption.label}
                  </FilterLink>
                ))}
              </div>
            </div>

            <div className="bg-white rounded-2xl border border-slate-100 shadow-sm overflow-hidden">
              <div className="px-5 py-4 border-b border-slate-50 flex items-center gap-2">
                <SlidersHorizontal className="h-4 w-4 text-primary" />
                <h3 className="font-bold text-slate-800 text-sm">دسته‌بندی</h3>
              </div>
              <div className="p-3 space-y-1">
                <FilterLink
                  active={selectedCategory === "All"}
                  onClick={() => {
                    setSelectedCategory("All");
                    setVisibleCount(COURSES_PER_PAGE);
                  }}
                >
                  همه دسته‌بندی‌ها
                </FilterLink>
                {categoriesList
                  .filter((c) => c !== "All")
                  .map((cat) => (
                    <FilterLink
                      key={cat}
                      active={selectedCategory === cat}
                      onClick={() => {
                        setSelectedCategory(cat);
                        setVisibleCount(COURSES_PER_PAGE);
                      }}
                    >
                      {cat}
                    </FilterLink>
                  ))}
              </div>
            </div>

            {/* Grades */}
            <div className="bg-white rounded-2xl border border-slate-100 shadow-sm overflow-hidden">
              <div className="px-5 py-4 border-b border-slate-50 flex items-center gap-2">
                <GraduationCap className="h-4 w-4 text-primary" />
                <h3 className="font-bold text-slate-800 text-sm">
                  پایه تحصیلی
                </h3>
              </div>
              <div className="p-3 space-y-1">
                <FilterLink
                  active={selectedGrade === "All"}
                  onClick={() => {
                    setSelectedGrade("All");
                    setVisibleCount(COURSES_PER_PAGE);
                  }}
                >
                  همه پایه‌ها
                </FilterLink>
                {[
                  { id: "grade-7", label: "پایه هفتم" },
                  { id: "grade-8", label: "پایه هشتم" },
                  { id: "grade-9", label: "پایه نهم" },
                ].map((g) => (
                  <FilterLink
                    key={g.id}
                    active={selectedGrade === g.id}
                    onClick={() => {
                      setSelectedGrade(g.id);
                      setVisibleCount(COURSES_PER_PAGE);
                    }}
                  >
                    {g.label}
                  </FilterLink>
                ))}
              </div>
            </div>

            {/* Stats card */}
            {/* TODO: first add all courses */}
            {/* <div className="bg-linear-to-br from-primary to-primary/80 rounded-2xl p-5 text-white space-y-4">
              <p className="text-xs font-semibold text-blue-200">
                آمار دوره‌ها
              </p>
              <div className="grid grid-cols-2 gap-3">
                <div className="bg-white/10 rounded-xl p-3 text-center">
                  <p className="text-2xl font-extrabold">{totalItems}</p>
                  <p className="text-[10px] text-blue-200 mt-0.5">آیتم</p>
                </div>
                <div className="bg-white/10 rounded-xl p-3 text-center">
                  <p className="text-2xl font-extrabold">
                    {categories.length - 1}
                  </p>
                  <p className="text-[10px] text-blue-200 mt-0.5">دسته‌بندی</p>
                </div>
              </div>
              <p className="text-xs text-blue-100 leading-relaxed">
                بهترین دوره‌های آموزشی برای پیشرفت شما
              </p>
            </div> */}
          </aside>

          {/* ── Courses Grid ── */}
          <div className="lg:col-span-3">
            {/* Results header */}
            <div className="flex items-center justify-between mb-5">
              <p className="text-sm text-slate-500">
                <span className="font-bold text-slate-800">
                  {filtered.length.toLocaleString("fa-IR")}
                </span>{" "}
                دوره یافت شد
              </p>
              {isFiltered && (
                <button
                  onClick={clearFilters}
                  className="text-xs text-primary hover:text-primary/80 transition-colors font-medium"
                >
                  پاک کردن فیلترها ×
                </button>
              )}
            </div>

            {visible.length === 0 ? (
              <div className="bg-white text-center py-24 rounded-3xl border border-slate-100 shadow-sm space-y-4">
                <div className="w-16 h-16 bg-slate-100 rounded-full flex items-center justify-center mx-auto">
                  <BookOpen className="h-8 w-8 text-slate-300" />
                </div>
                <h3 className="text-lg font-bold text-slate-700">
                  هیچ دوره‌ای پیدا نشد
                </h3>
                <p className="text-slate-500 text-sm max-w-xs mx-auto">
                  لطفاً فیلترها را تغییر داده یا مجدداً جستجو کنید.
                </p>
                <Button
                  onClick={clearFilters}
                  variant="outline"
                  size="sm"
                  className="rounded-xl mt-2"
                >
                  مشاهده همه دوره‌ها
                </Button>
              </div>
            ) : (
              <>
                <div className="grid sm:grid-cols-2 xl:grid-cols-3 gap-5">
                  {visible.map((item) => {
                    const isIrt = item.currency === "IRT";
                    const unit = isIrt ? "تومان" : "ریال";
                    const price = item.price;
                    const discountPrice = item.discountPrice;
                    const discountPercent = item.discountPercent;

                    const hasDiscount =
                      (discountPrice !== undefined &&
                        discountPrice !== null &&
                        discountPrice > 0 &&
                        discountPrice < price) ||
                      (discountPercent !== undefined &&
                        discountPercent !== null &&
                        discountPercent > 0 &&
                        discountPercent < 100);

                    const effectiveFinalPrice = hasDiscount
                      ? discountPrice && discountPrice > 0
                        ? discountPrice
                        : Math.round(price * (1 - (discountPercent || 0) / 100))
                      : price;

                    const displayBasePrice = isIrt
                      ? Math.floor(price / 10)
                      : price;
                    const displayFinalPrice = isIrt
                      ? Math.floor(effectiveFinalPrice / 10)
                      : effectiveFinalPrice;
                    const calculatedDiscountPercent = hasDiscount
                      ? discountPercent ||
                        Math.round(
                          ((price - effectiveFinalPrice) / price) * 100,
                        )
                      : null;

                    const typeLabel =
                      {
                        COURSE: "دوره",
                        BOOK: "کتاب",
                        PODCAST: "پادکست",
                        BUNDLE: "پکیج",
                      }[item.type] || item.type;
                    const href =
                      item.type === "COURSE"
                        ? `/courses/${item.slug || item.id}`
                        : `/products/${item.slug || item.id}`;

                    return (
                      <Link
                        key={item.slug || item.id}
                        href={href}
                        className="group flex flex-col bg-white rounded-3xl border border-slate-100 shadow-sm overflow-hidden hover:shadow-xl hover:shadow-violet-100 hover:-translate-y-1 transition-all duration-300"
                      >
                        {/* Thumbnail */}
                        <div className="relative aspect-video overflow-hidden bg-slate-100">
                          {(() => {
                            const thumbnailSrc = resolveImageSrc(
                              item.thumbnail,
                              "/images/math_course_card.jpg",
                            );
                            return (
                              <Image
                                src={thumbnailSrc}
                                alt={item.title || "دوره آموزشی"}
                                fill
                                unoptimized={thumbnailSrc.startsWith("/images/")}
                                sizes="(max-width: 640px) 100vw, (max-width: 1280px) 50vw, 33vw"
                                className="object-cover group-hover:scale-105 transition-transform duration-500"
                              />
                            );
                          })()}

                          {/* Type / Grade badge */}
                          <div className="absolute top-3 right-3">
                            <span className="inline-flex items-center text-[11px] font-bold px-2.5 py-1 rounded-full bg-blue-600 text-white shadow-sm">
                              {item.type === "COURSE"
                                ? localizeCourseGradeLabel(item.grade) || typeLabel
                                : typeLabel}
                            </span>
                          </div>

                          {/* Discount percent badge */}
                          {hasDiscount && calculatedDiscountPercent ? (
                            <div className="absolute top-3 left-3">
                              <span className="inline-flex items-center text-[10px] font-extrabold px-2 py-0.5 rounded-full bg-rose-500 text-white shadow-sm">
                                ٪
                                {calculatedDiscountPercent.toLocaleString(
                                  "fa-IR",
                                )}
                              </span>
                            </div>
                          ) : null}

                          {/* Price badge */}
                          <div className="absolute bottom-3 left-3">
                            {item.price === 0 ? (
                              <span className="inline-flex items-center text-[11px] font-bold px-2.5 py-1 rounded-full bg-green-500 text-white shadow-sm">
                                رایگان
                              </span>
                            ) : hasDiscount ? (
                              <div className="flex flex-col items-start bg-white/95 backdrop-blur-sm rounded-xl px-2.5 py-1 shadow-sm border border-slate-200/80">
                                <span className="text-[10px] text-slate-400 line-through font-medium leading-none">
                                  {displayBasePrice.toLocaleString("fa-IR")}
                                </span>
                                <span className="text-[11px] font-extrabold text-rose-600 leading-tight">
                                  {displayFinalPrice.toLocaleString("fa-IR")}{" "}
                                  {unit}
                                </span>
                              </div>
                            ) : (
                              <span className="inline-flex items-center text-[11px] font-bold px-2.5 py-1 rounded-full bg-white/90 text-slate-800 shadow-sm border">
                                {displayBasePrice.toLocaleString("fa-IR")}{" "}
                                {unit}
                              </span>
                            )}
                          </div>
                        </div>

                        {/* Body */}
                        <div className="flex flex-col flex-1 p-4 space-y-3">
                          {/* Category */}
                          {item.category && (
                            <span className="text-[10px] text-slate-500 bg-slate-100 rounded-full px-2 py-0.5 self-start">
                              {item.category}
                            </span>
                          )}

                          {/* Title */}
                          <h2 className="font-bold text-slate-800 text-sm leading-snug line-clamp-2 group-hover:text-primary transition-colors">
                            {item.title}
                          </h2>

                          {/* Meta row */}
                          <div className="flex flex-wrap items-center gap-3 text-xs text-slate-500">
                            {item.instructor ? (
                              <span className="flex items-center gap-1">
                                <Users className="h-3 w-3" />
                                {item.instructor}
                              </span>
                            ) : null}
                            {item.duration && (
                              <span className="flex items-center gap-1">
                                <Clock className="h-3 w-3" />
                                {item.duration}
                              </span>
                            )}
                            <span className="flex items-center gap-1">
                              <FileText className="h-3 w-3" />
                              {typeLabel}
                            </span>
                          </div>

                          {/* Rating */}
                          {item.rating != null || item.students != null ? (
                            <div className="flex items-center gap-1">
                              {item.rating != null && (
                                <>
                                  {Array.from({ length: 5 }).map((_, i) => (
                                    <Star
                                      key={i}
                                      className={`h-3 w-3 ${i < Math.round(item.rating || 0) ? "fill-amber-400 text-amber-400" : "text-slate-200"}`}
                                    />
                                  ))}
                                  <span className="text-[10px] text-slate-500 mr-1">
                                    {item.rating.toFixed(1)}
                                  </span>
                                </>
                              )}
                              {item.students != null && (
                                <span className="text-[10px] text-slate-500">
                                  {item.rating != null ? " · " : ""}
                                  {item.students.toLocaleString("fa-IR")}{" "}
                                  دانش‌آموز
                                </span>
                              )}
                            </div>
                          ) : null}

                          {/* CTA */}
                          <div className="flex items-center justify-between pt-3 border-t border-slate-50">
                            <span className="text-[11px] text-slate-400">
                              مشاهده دوره
                            </span>
                            <span className="w-7 h-7 rounded-full flex items-center justify-center bg-violet-50 text-violet-600 group-hover:bg-primary group-hover:text-white transition-colors">
                              <ArrowLeft className="h-3.5 w-3.5" />
                            </span>
                          </div>
                        </div>
                      </Link>
                    );
                  })}
                </div>

                {/* Load More */}
                {hasMore && (
                  <div className="mt-8 text-center">
                    <Button
                      onClick={() =>
                        setVisibleCount((v) => v + COURSES_PER_PAGE)
                      }
                      variant="outline"
                      className="rounded-2xl px-8 border-primary text-primary hover:bg-primary hover:text-white transition-all"
                    >
                      دوره‌های بیشتر ({(filtered.length - visibleCount).toLocaleString("fa-IR")} مورد)
                    </Button>
                  </div>
                )}
              </>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
