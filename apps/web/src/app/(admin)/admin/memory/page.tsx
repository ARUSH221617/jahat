"use client";

import React, { useState, useEffect, useMemo, useTransition } from "react";
import { toast } from "sonner";
import {
  Brain,
  Plus,
  Search,
  Tag,
  Globe,
  Trash2,
  Edit,
  RefreshCw,
  Layers,
  CheckCircle2,
  Clock,
  Sparkles,
  Loader2,
  Copy,
  ExternalLink,
  BookOpen,
} from "lucide-react";
import { Button } from "@/components/ui/admin/button";
import { Input } from "@/components/ui/admin/input";
import { Textarea } from "@/components/ui/admin/textarea";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/admin/card";
import { Badge } from "@/components/ui/admin/badge";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
  DialogDescription,
} from "@/components/ui/admin/dialog";
import { Label } from "@/components/ui/admin/label";

interface BrandMemory {
  id: string;
  title: string;
  url: string | null;
  content: string;
  tags: string;
  vectorStatus: string;
  createdAt: string;
  updatedAt: string;
}

export default function MemoryPage() {
  const [memories, setMemories] = useState<BrandMemory[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState("ALL");
  const [selectedTag, setSelectedTag] = useState<string | null>(null);

  // Modal states
  const [isCreateOpen, setIsCreateOpen] = useState(false);
  const [editingMemory, setEditingMemory] = useState<BrandMemory | null>(null);
  const [isDeleteConfirmOpen, setIsDeleteConfirmOpen] = useState(false);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);
  const [isTestModalOpen, setIsTestModalOpen] = useState(false);
  const [isTestingRecall, setIsTestingRecall] = useState(false);

  // Form states
  const [title, setTitle] = useState("");
  const [url, setUrl] = useState("");
  const [tags, setTags] = useState("");
  const [content, setContent] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Test Recall States
  const [testQuery, setTestQuery] = useState("");
  const [testResults, setTestResults] = useState<any[] | null>(null);

  // Load memories
  const loadMemories = async () => {
    setIsLoading(true);
    try {
      const res = await fetch("/api/admin/memory");
      if (!res.ok) throw new Error("خطا در بارگذاری حافظه‌ها");
      const data = await res.json();
      setMemories(Array.isArray(data) ? data : []);
    } catch (err: any) {
      toast.error(err.message || "خطا در دریافت اطلاعات حافظه برند");
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    loadMemories();
  }, []);

  // Compute Stats
  const stats = useMemo(() => {
    const total = memories.length;
    const vectorized = memories.filter((m) => m.vectorStatus === "COMPLETED" || m.vectorStatus === "INDEXED").length;
    const pending = memories.filter((m) => m.vectorStatus === "PENDING").length;

    const allTags = new Set<string>();
    memories.forEach((m) => {
      m.tags.split(",").forEach((t) => {
        const clean = t.trim();
        if (clean) allTags.add(clean);
      });
    });

    return { total, vectorized, pending, uniqueTags: allTags.size, tagsList: Array.from(allTags) };
  }, [memories]);

  // Filtered List
  const filteredMemories = useMemo(() => {
    return memories.filter((m) => {
      const matchSearch =
        !searchQuery ||
        m.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
        m.content.toLowerCase().includes(searchQuery.toLowerCase()) ||
        m.tags.toLowerCase().includes(searchQuery.toLowerCase());

      const matchStatus =
        statusFilter === "ALL" || m.vectorStatus === statusFilter;

      const matchTag =
        !selectedTag ||
        m.tags.split(",").map((t) => t.trim().toLowerCase()).includes(selectedTag.toLowerCase());

      return matchSearch && matchStatus && matchTag;
    });
  }, [memories, searchQuery, statusFilter, selectedTag]);

  // Open Create Dialog
  const handleOpenCreate = () => {
    setEditingMemory(null);
    setTitle("");
    setUrl("");
    setTags("");
    setContent("");
    setIsCreateOpen(true);
  };

  // Open Edit Dialog
  const handleOpenEdit = (memory: BrandMemory) => {
    setEditingMemory(memory);
    setTitle(memory.title);
    setUrl(memory.url || "");
    setTags(memory.tags);
    setContent(memory.content);
    setIsCreateOpen(true);
  };

  // Save / Update Memory
  const handleSaveMemory = async () => {
    if (!title.trim() || !content.trim() || !tags.trim()) {
      toast.error("عنوان، برچسب‌ها و متن راهنما الزامی هستند.");
      return;
    }

    setIsSubmitting(true);
    try {
      const endpoint = editingMemory
        ? `/api/admin/memory/${editingMemory.id}`
        : "/api/admin/memory";
      const method = editingMemory ? "PUT" : "POST";

      const res = await fetch(endpoint, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title,
          url,
          tags,
          content,
        }),
      });

      if (!res.ok) throw new Error("خطا در ذخیره‌سازی حافظه برند");

      toast.success(editingMemory ? "حافظه برند به‌روزرسانی شد." : "حافظه جدید ذخیره شد.");
      setIsCreateOpen(false);
      loadMemories();
    } catch (err: any) {
      toast.error(err.message || "عملیات ناموفق بود");
    } finally {
      setIsSubmitting(false);
    }
  };

  // Delete Memory
  const handleDeleteConfirm = async () => {
    if (!deletingId) return;
    setIsDeleting(true);
    try {
      const res = await fetch(`/api/admin/memory/${deletingId}`, {
        method: "DELETE",
      });
      if (!res.ok) throw new Error("خطا در حذف حافظه");
      toast.success("حافظه برند با موفقیت حذف شد.");
      setIsDeleteConfirmOpen(false);
      setDeletingId(null);
      await loadMemories();
    } catch (err: any) {
      toast.error(err.message || "حذف ناموفق بود");
    } finally {
      setIsDeleting(false);
    }
  };

  // Run Semantic Recall Sandbox Simulation
  const handleTestRecall = () => {
    if (!testQuery.trim()) return;
    setIsTestingRecall(true);
    setTimeout(() => {
      const queryLower = testQuery.toLowerCase();
      const scored = memories.map((m) => {
        let matchScore = 0;
        if (m.tags.toLowerCase().includes(queryLower)) matchScore += 50;
        if (m.title.toLowerCase().includes(queryLower)) matchScore += 40;
        if (m.content.toLowerCase().includes(queryLower)) matchScore += 30;
        // random realistic cosine similarity variance for mock preview
        const similarity = matchScore > 0 ? (0.75 + (matchScore / 200) * 0.2).toFixed(2) : (0.45).toFixed(2);
        return { ...m, similarity: parseFloat(similarity) };
      });

      scored.sort((a, b) => b.similarity - a.similarity);
      setTestResults(scored.slice(0, 3));
      setIsTestingRecall(false);
    }, 400);
  };

  return (
    <div className="p-4 md:p-6 max-w-7xl mx-auto space-y-6">
      {/* Top Header */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 bg-white dark:bg-neutral-900 p-6 rounded-xl border shadow-sm">
        <div className="flex items-center gap-3">
          <div className="w-12 h-12 rounded-xl bg-primary/10 flex items-center justify-center text-primary">
            <Brain className="w-6 h-6" />
          </div>
          <div>
            <h1 className="text-2xl font-bold tracking-tight">
              حافظه و لحن برند (Brand Voice Memory)
            </h1>
            <p className="text-sm text-muted-foreground mt-0.5">
              مدیریت دانش پایه، اصول نگارشی و حافظه بازیابی متن (RAG) برای تولید هوشمند محتوا
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <Button
            variant="outline"
            className="gap-1.5"
            onClick={() => {
              setTestResults(null);
              setTestQuery("");
              setIsTestModalOpen(true);
            }}
          >
            <Sparkles className="w-4 h-4 text-amber-500" />
            تست بازیابی معنایی
          </Button>
          <Button onClick={handleOpenCreate} className="gap-1.5">
            <Plus className="w-4 h-4" />
            افزودن دستورالعمل جدید
          </Button>
        </div>
      </div>

      {/* KPI Stats Bar */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <Card className="bg-white dark:bg-neutral-900">
          <CardContent className="p-4 flex items-center justify-between">
            <div>
              <p className="text-xs text-muted-foreground font-semibold">
                کل دستورالعمل‌ها
              </p>
              <h3 className="text-2xl font-bold mt-1">{stats.total}</h3>
            </div>
            <div className="p-3 bg-blue-50 text-blue-600 rounded-xl dark:bg-blue-950/50">
              <BookOpen className="w-5 h-5" />
            </div>
          </CardContent>
        </Card>

        <Card className="bg-white dark:bg-neutral-900">
          <CardContent className="p-4 flex items-center justify-between">
            <div>
              <p className="text-xs text-muted-foreground font-semibold">
                آماده بردارسازی (RAG Ready)
              </p>
              <h3 className="text-2xl font-bold mt-1 text-emerald-600">
                {stats.vectorized}
              </h3>
            </div>
            <div className="p-3 bg-emerald-50 text-emerald-600 rounded-xl dark:bg-emerald-950/50">
              <CheckCircle2 className="w-5 h-5" />
            </div>
          </CardContent>
        </Card>

        <Card className="bg-white dark:bg-neutral-900">
          <CardContent className="p-4 flex items-center justify-between">
            <div>
              <p className="text-xs text-muted-foreground font-semibold">
                در صف ایندکس (Pending)
              </p>
              <h3 className="text-2xl font-bold mt-1 text-amber-600">
                {stats.pending}
              </h3>
            </div>
            <div className="p-3 bg-amber-50 text-amber-600 rounded-xl dark:bg-amber-950/50">
              <Clock className="w-5 h-5" />
            </div>
          </CardContent>
        </Card>

        <Card className="bg-white dark:bg-neutral-900">
          <CardContent className="p-4 flex items-center justify-between">
            <div>
              <p className="text-xs text-muted-foreground font-semibold">
                تعداد برچسب‌های سبک
              </p>
              <h3 className="text-2xl font-bold mt-1">{stats.uniqueTags}</h3>
            </div>
            <div className="p-3 bg-purple-50 text-purple-600 rounded-xl dark:bg-purple-950/50">
              <Tag className="w-5 h-5" />
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Filter & Search Bar */}
      <div className="flex flex-col md:flex-row gap-3 items-stretch md:items-center justify-between bg-white dark:bg-neutral-900 p-4 rounded-xl border">
        <div className="relative flex-1 max-w-md">
          <Search className="absolute right-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
          <Input
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="جستجو در عنوان، متن یا برچسب‌ها..."
            className="pr-9 text-xs"
          />
        </div>

        <div className="flex items-center gap-2 overflow-x-auto pb-1 md:pb-0">
          <Button
            variant={statusFilter === "ALL" ? "default" : "outline"}
            size="sm"
            className="text-xs h-8"
            onClick={() => setStatusFilter("ALL")}
          >
            همه وضعیت‌ها
          </Button>
          <Button
            variant={statusFilter === "PENDING" ? "default" : "outline"}
            size="sm"
            className="text-xs h-8"
            onClick={() => setStatusFilter("PENDING")}
          >
            در صف پردازش
          </Button>
          <Button
            variant={statusFilter === "COMPLETED" ? "default" : "outline"}
            size="sm"
            className="text-xs h-8"
            onClick={() => setStatusFilter("COMPLETED")}
          >
            بردارسازی شده
          </Button>

          {selectedTag && (
            <Badge
              variant="secondary"
              className="cursor-pointer text-xs py-1 gap-1"
              onClick={() => setSelectedTag(null)}
            >
              برچسب: {selectedTag} ✕
            </Badge>
          )}
        </div>
      </div>

      {/* Memories Grid View */}
      {isLoading ? (
        <div className="flex flex-col items-center justify-center p-12 bg-white dark:bg-neutral-900 rounded-xl border">
          <Loader2 className="w-8 h-8 animate-spin text-primary mb-2" />
          <p className="text-xs text-muted-foreground">در حال بارگذاری اطلاعات حافظه برند...</p>
        </div>
      ) : filteredMemories.length === 0 ? (
        <div className="text-center p-12 bg-white dark:bg-neutral-900 rounded-xl border">
          <Brain className="w-12 h-12 text-muted-foreground/40 mx-auto mb-3" />
          <h3 className="text-base font-semibold">هیچ دستورالعملی یافت نشد</h3>
          <p className="text-xs text-muted-foreground mt-1 max-w-sm mx-auto">
            می‌توانید با کلیک روی دکمه افزودن، اولین راهنمای لحن و صدای برند را به پایگاه دانش اضافه کنید.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {filteredMemories.map((item) => (
            <Card
              key={item.id}
              className="bg-white dark:bg-neutral-900 hover:shadow-md transition-shadow flex flex-col justify-between"
            >
              <CardHeader className="pb-2">
                <div className="flex items-start justify-between gap-2">
                  <CardTitle className="text-base font-bold line-clamp-1">
                    {item.title}
                  </CardTitle>
                  <Badge
                    variant={
                      item.vectorStatus === "COMPLETED"
                        ? "default"
                        : "secondary"
                    }
                    className="text-[10px] shrink-0"
                  >
                    {item.vectorStatus === "COMPLETED" ? "ایندکس شده" : "در صف RAG"}
                  </Badge>
                </div>

                {item.url && (
                  <a
                    href={item.url}
                    target="_blank"
                    rel="noreferrer"
                    className="text-xs text-primary hover:underline flex items-center gap-1 font-mono mt-1 line-clamp-1"
                  >
                    <Globe className="w-3 h-3" />
                    {item.url}
                  </a>
                )}
              </CardHeader>

              <CardContent className="space-y-3 flex-1 flex flex-col justify-between pt-0">
                <p className="text-xs text-muted-foreground line-clamp-4 leading-relaxed bg-muted/30 p-2.5 rounded-lg border font-mono">
                  {item.content}
                </p>

                <div className="space-y-3 pt-2">
                  {/* Style Tag Badges */}
                  <div className="flex flex-wrap gap-1">
                    {item.tags.split(",").map((t, idx) => {
                      const clean = t.trim();
                      if (!clean) return null;
                      return (
                        <Badge
                          key={idx}
                          variant="outline"
                          className="text-[10px] bg-muted/40 cursor-pointer hover:bg-muted"
                          onClick={() => setSelectedTag(clean)}
                        >
                          {clean}
                        </Badge>
                      );
                    })}
                  </div>

                  {/* Actions Footer */}
                  <div className="flex items-center justify-between pt-2 border-t text-xs">
                    <Button
                      variant="ghost"
                      size="sm"
                      className="h-7 text-xs text-muted-foreground gap-1 px-2"
                      onClick={() => {
                        navigator.clipboard.writeText(item.content);
                        toast.success("متن راهنما کپی شد.");
                      }}
                    >
                      <Copy className="w-3.5 h-3.5" />
                      کپی
                    </Button>

                    <div className="flex items-center gap-1">
                      <Button
                        variant="ghost"
                        size="sm"
                        className="h-7 text-xs px-2"
                        onClick={() => handleOpenEdit(item)}
                      >
                        <Edit className="w-3.5 h-3.5" />
                      </Button>
                      <Button
                        variant="ghost"
                        size="sm"
                        className="h-7 text-xs text-rose-500 hover:text-rose-600 px-2"
                        onClick={() => {
                          setDeletingId(item.id);
                          setIsDeleteConfirmOpen(true);
                        }}
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </Button>
                    </div>
                  </div>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      {/* Create / Edit Dialog */}
      <Dialog open={isCreateOpen} onOpenChange={setIsCreateOpen}>
        <DialogContent className="sm:max-w-xl">
          <DialogHeader>
            <DialogTitle>
              {editingMemory ? "ویرایش دستورالعمل حافظه" : "افزودن دستورالعمل جدید به حافظه برند"}
            </DialogTitle>
            <DialogDescription>
              این دستورالعمل‌ها در فرآیند نگارش مقاله و پرامپت‌ها به عنوان منبع یادگیری هوش مصنوعی مورد استفاده قرار می‌گیرند.
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-4 py-2">
            <div className="space-y-1">
              <Label className="text-xs font-semibold">عنوان مرجع (Title Reference)</Label>
              <Input
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="مثلاً: ساختار پاسخگویی و لحن همدلانه"
              />
            </div>

            <div className="space-y-1">
              <Label className="text-xs font-semibold">آدرس اینترنتی یا منبع (اختیاری)</Label>
              <Input
                value={url}
                onChange={(e) => setUrl(e.target.value)}
                placeholder="https://jahat.ir/brand-guidelines"
              />
            </div>

            <div className="space-y-1">
              <Label className="text-xs font-semibold">برچسب‌های سبک و موضوعی (با کاما جدا کنید)</Label>
              <Input
                value={tags}
                onChange={(e) => setTags(e.target.value)}
                placeholder="لحن دوستانه، پاراگراف‌های کوتاه، واژگان تخصصی"
              />
            </div>

            <div className="space-y-1">
              <Label className="text-xs font-semibold">متن کامل دستورالعمل و اصول نگارشی</Label>
              <Textarea
                value={content}
                onChange={(e) => setContent(e.target.value)}
                placeholder="اصول، مثال‌ها، بایدها و نبایدهای تولید محتوا را به صورت دقیق یادداشت کنید..."
                rows={6}
              />
            </div>
          </div>

          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => setIsCreateOpen(false)}
              disabled={isSubmitting}
            >
              انصراف
            </Button>
            <Button
              onClick={handleSaveMemory}
              loading={isSubmitting}
              loadingText="در حال ذخیره در حافظه..."
            >
              ذخیره در پایگاه حافظه
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Delete Confirm Dialog */}
      <Dialog open={isDeleteConfirmOpen} onOpenChange={setIsDeleteConfirmOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>حذف دستورالعمل از حافظه برند</DialogTitle>
            <DialogDescription>
              آیا از حذف این رکورد اطمینان دارید؟ این عملیات غیرقابل بازگشت است.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter className="gap-2">
            <Button
              variant="outline"
              onClick={() => setIsDeleteConfirmOpen(false)}
              disabled={isDeleting}
            >
              انصراف
            </Button>
            <Button
              variant="destructive"
              onClick={handleDeleteConfirm}
              loading={isDeleting}
              loadingText="در حال حذف..."
            >
              تایید و حذف
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Test Semantic Recall Dialog */}
      <Dialog open={isTestModalOpen} onOpenChange={setIsTestModalOpen}>
        <DialogContent className="sm:max-w-2xl">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Sparkles className="w-5 h-5 text-amber-500" />
              تست و شبیه‌سازی بازیابی معنایی (Semantic Recall Sandbox)
            </DialogTitle>
            <DialogDescription>
              یک سوال یا موضوع نمونه بنویسید تا نزدیک‌ترین دستورالعمل‌های ذخیره‌شده در حافظه را مشاهده کنید.
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-4 py-2">
            <div className="flex gap-2">
              <Input
                value={testQuery}
                onChange={(e) => setTestQuery(e.target.value)}
                placeholder="مثلاً: در مواجهه با خطای کاربر چگونه لحنی داشته باشیم؟"
              />
              <Button
                onClick={handleTestRecall}
                loading={isTestingRecall}
                loadingText="در حال بررسی..."
                className="shrink-0"
              >
                بررسی تطابق
              </Button>
            </div>

            {testResults && (
              <div className="space-y-3 mt-4">
                <p className="text-xs font-semibold text-muted-foreground">
                  نتایج بازیابی بر اساس میزان شباهت:
                </p>
                <div className="space-y-2 max-h-80 overflow-y-auto">
                  {testResults.map((res, i) => (
                    <div
                      key={i}
                      className="p-3 rounded-lg border bg-muted/30 space-y-1.5"
                    >
                      <div className="flex justify-between items-center">
                        <span className="font-bold text-xs">{res.title}</span>
                        <Badge variant="secondary" className="text-[10px]">
                          شباهت: {(res.similarity * 100).toFixed(0)}%
                        </Badge>
                      </div>
                      <p className="text-xs text-muted-foreground line-clamp-2">
                        {res.content}
                      </p>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>

          <DialogFooter>
            <Button variant="outline" onClick={() => setIsTestModalOpen(false)}>
              بستن
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
