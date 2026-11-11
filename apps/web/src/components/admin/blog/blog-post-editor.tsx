"use client";

import React, { useState, useEffect, useTransition, useMemo } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import {
  Sparkles,
  Loader2,
  Image as ImageIcon,
  CheckCircle2,
  AlertTriangle,
  XCircle,
  RefreshCw,
  ChevronDown,
  ChevronUp,
  Tag as TagIcon,
  FolderTree,
  FileText,
  Plus,
  Trash2,
  Check,
  X,
  GitCompare,
  Wand2,
  Save,
  Eye,
  ExternalLink,
  RotateCcw,
} from "lucide-react";
import Link from "next/link";
import { Button } from "@/components/ui/admin/button";
import { Input } from "@/components/ui/admin/input";
import { Textarea } from "@/components/ui/admin/textarea";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/admin/card";
import { Badge } from "@/components/ui/admin/badge";
import { Switch } from "@/components/ui/admin/switch";
import { Label } from "@/components/ui/admin/label";
import { MediaPicker } from "@/components/admin/media-picker";
import { generateSlug } from "@/lib/utils";
import { analyzePostSeo } from "@/lib/seo/client-analyzer";
import { TextDiff } from "@/components/admin/text-diff";
import { HTMLDiffView } from "@/components/admin/html-diff-view";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
  DialogDescription,
  DialogFooter,
} from "@/components/ui/admin/dialog";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/admin/popover";
import { Prism as SyntaxHighlighter } from "react-syntax-highlighter";
import {
  oneDark,
  oneLight,
} from "react-syntax-highlighter/dist/esm/styles/prism";
import dynamic from "next/dynamic";
import MDXRenderer from "@/components/mdx/MDXRenderer";

const Editor = dynamic(() => import("@/components/ui/admin/editor"), {
  ssr: false,
  loading: () => (
    <div className="border rounded-md h-96 bg-neutral-50 dark:bg-neutral-900 animate-pulse flex items-center justify-center text-xs text-muted-foreground">
      در حال بارگذاری ویرایشگر...
    </div>
  ),
});

export interface BlogPostData {
  id?: string;
  title: string;
  slug: string;
  excerpt?: string | null;
  content: string;
  featuredImage?: string | null;
  metaTitle?: string | null;
  metaDescription?: string | null;
  status: "DRAFT" | "PREVIEW" | "PUBLISHED";
  publishedAt?: Date | string | null;
  categoryIds?: string[];
  tags?: string | string[];
}

export interface ActionReviewMeta {
  actionId: string;
  actionType: "CREATE" | "EDIT";
  status: "PENDING" | "APPROVED" | "REJECTED";
  user?: { id?: string; name?: string | null; mobile?: string; role?: string };
  createdAt?: string;
  isAiGenerated?: boolean;
  originalPost?: BlogPostData | null;
}

interface BlogPostEditorProps {
  initialPost?: BlogPostData | null;
  isNew?: boolean;
  actionReview?: ActionReviewMeta | null;
}

function FieldAiPopover({
  fieldLabel,
  fieldType,
  placeholder,
  prompt,
  onPromptChange,
  onGenerate,
  isLoading,
}: {
  fieldLabel: string;
  fieldType: string;
  placeholder?: string;
  prompt: string;
  onPromptChange: (val: string) => void;
  onGenerate: () => void;
  isLoading: boolean;
}) {
  return (
    <Popover>
      <PopoverTrigger asChild>
        <button
          type="button"
          disabled={isLoading}
          className="w-7 h-7 rounded-[10px] bg-primary/10 hover:bg-primary/20 text-primary border border-primary/20 transition flex items-center justify-center cursor-pointer shadow-2xs disabled:opacity-50"
          title={`تولید ${fieldLabel} با هوش مصنوعی`}
          aria-label={`تولید ${fieldLabel} با هوش مصنوعی`}
        >
          {isLoading ? (
            <Loader2 className="w-3.5 h-3.5 animate-spin" />
          ) : (
            <Sparkles className="w-3.5 h-3.5" />
          )}
        </button>
      </PopoverTrigger>
      <PopoverContent className="w-80 p-3 space-y-3 text-right" align="end" dir="rtl">
        <div className="space-y-1">
          <h4 className="text-xs font-semibold flex items-center gap-1.5">
            <Sparkles className="h-3.5 w-3.5 text-primary" />
            دستیار هوشمند: {fieldLabel}
          </h4>
          <p className="text-[11px] text-muted-foreground leading-relaxed">
            دستورالعمل مورد نظرتان را بنویسید یا بدون متن روی دکمه تولید کلیک کنید تا بر اساس سایر بخش‌های مقاله تکمیل شود.
          </p>
        </div>
        <Textarea
          className="w-full p-2 text-xs border rounded bg-background min-h-16 resize-none"
          placeholder={
            placeholder ||
            (fieldType === "image"
              ? "تصویر مورد نظر برای تولید را توصیف کنید"
              : "مثلاً: متنی جذاب، روان و سئو شده بنویس")
          }
          value={prompt}
          onChange={(e) => onPromptChange(e.target.value)}
        />
        <Button
          type="button"
          className="w-full text-xs h-8"
          size="sm"
          onClick={onGenerate}
          disabled={isLoading}
        >
          {isLoading ? (
            <>
              <Loader2 className="h-3 w-3 animate-spin ml-1" />
              در حال تولید...
            </>
          ) : (
            "تولید با هوش مصنوعی"
          )}
        </Button>
      </PopoverContent>
    </Popover>
  );
}

export function BlogPostEditor({
  initialPost,
  isNew = true,
  actionReview = null,
}: BlogPostEditorProps) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();

  // Form State
  const [title, setTitle] = useState(initialPost?.title || "");
  const [slug, setSlug] = useState(initialPost?.slug || "");
  const [isSlugManual, setIsSlugManual] = useState(!isNew);
  const [content, setContent] = useState(initialPost?.content || "");
  const [excerpt, setExcerpt] = useState(initialPost?.excerpt || "");
  const [featuredImage, setFeaturedImage] = useState(
    initialPost?.featuredImage || ""
  );
  const [metaTitle, setMetaTitle] = useState(initialPost?.metaTitle || "");
  const [metaDescription, setMetaDescription] = useState(
    initialPost?.metaDescription || ""
  );
  const [postStatus, setPostStatus] = useState<"DRAFT" | "PREVIEW" | "PUBLISHED">(
    initialPost?.status || "DRAFT"
  );
  const [selectedCategoryIds, setSelectedCategoryIds] = useState<string[]>(
    initialPost?.categoryIds || []
  );
  const [tagsInput, setTagsInput] = useState(
    Array.isArray(initialPost?.tags)
      ? initialPost.tags.join(", ")
      : initialPost?.tags || ""
  );
  const [focusKeyword, setFocusKeyword] = useState("");

  // AI Fill States
  const [isFormAiOpen, setIsFormAiOpen] = useState(false);
  const [formAiPrompt, setFormAiPrompt] = useState("");
  const [isGeneratingForm, setIsGeneratingForm] = useState(false);
  const [formAiMode, setFormAiMode] = useState<"prompt" | "preview">("prompt");
  const [generatedJsonStr, setGeneratedJsonStr] = useState("");
  const [previewTab, setPreviewTab] = useState<"preview" | "edit">("preview");
  const [isPreviewOpen, setIsPreviewOpen] = useState(false);
  const [editorRevision, setEditorRevision] = useState(0);

  const [fieldAiPrompt, setFieldAiPrompt] = useState<Record<string, string>>({});
  const [isGeneratingField, setIsGeneratingField] = useState<
    Record<string, boolean>
  >({});
  const [isGeneratingImage, setIsGeneratingImage] = useState(false);

  // Categories & UI Data
  const [availableCategories, setAvailableCategories] = useState<
    { id: string; name: string }[]
  >([]);
  const [isLoadingCategories, setIsLoadingCategories] = useState(false);
  const [newCategoryName, setNewCategoryName] = useState("");
  const [isAddingCategory, setIsAddingCategory] = useState(false);

  // Review Diff View Mode (Diff vs Live Editor)
  const [viewDiffMode, setViewDiffMode] = useState(
    !!actionReview && actionReview.actionType === "EDIT"
  );

  // Media Picker Dialog open state
  const [isMediaPickerOpen, setIsMediaPickerOpen] = useState(false);
  const [isAuditingSeo, setIsAuditingSeo] = useState(false);
  const [aiCritique, setAiCritique] = useState<string[] | null>(null);
  const [showCritiqueBreakdown, setShowCritiqueBreakdown] = useState(true);

  // Action review processing state
  const [isProcessingAction, setIsProcessingAction] = useState(false);

  // Load available categories
  useEffect(() => {
    setIsLoadingCategories(true);
    fetch("/api/admin/categories")
      .then((res) => res.json())
      .then((data) => {
        if (Array.isArray(data)) {
          setAvailableCategories(data);
        }
      })
      .catch((err) => console.error("Error loading categories:", err))
      .finally(() => setIsLoadingCategories(false));
  }, []);

  // Sync auto slug when title changes in new mode
  const handleTitleChange = (val: string) => {
    setTitle(val);
    if (!isSlugManual) {
      setSlug(generateSlug(val));
    }
  };

  // Helper to check if featured image value is a prompt string
  const isImagePrompt = (val: any) => {
    if (typeof val !== "string" || !val) return false;
    return !val.startsWith("http") && !val.startsWith("/");
  };

  // Generate Image from Prompt
  const handleGenerateImageFromPrompt = async (promptText: string) => {
    setIsGeneratingImage(true);
    try {
      const res = await fetch("/api/admin/generate-image", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ prompt: promptText }),
      });
      if (!res.ok) {
        throw new Error(await res.text());
      }
      const result = await res.json();
      if (result.success && result.url) {
        setFeaturedImage(result.url);
        toast.success("تصویر شاخص با موفقیت ایجاد شد!");
      } else {
        toast.error(result.error || "خطا در تولید تصویر");
      }
    } catch (err: any) {
      console.error("Image generation error:", err);
      toast.error("خطا در برقراری ارتباط با سرور تولید تصویر");
    } finally {
      setIsGeneratingImage(false);
    }
  };

  // Form-level AI Fill
  const handleFormAiFill = async () => {
    if (!formAiPrompt.trim()) return;
    setIsGeneratingForm(true);
    try {
      const res = await fetch("/api/admin/ai-fill", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          type: "form",
          formTitle: "مقاله وبلاگ",
          fields: [
            { name: "title", label: "عنوان مقاله", type: "text" },
            { name: "slug", label: "پیوند یکتا (Slug)", type: "slug" },
            { name: "excerpt", label: "چکیده و خلاصه کوتاه", type: "textarea" },
            { name: "content", label: "متن کامل مقاله", type: "editor" },
            { name: "featuredImage", label: "تصویر شاخص مقاله", type: "image" },
            { name: "metaTitle", label: "عنوان متاتگ سئو (Meta Title)", type: "text" },
            { name: "metaDescription", label: "توضیحات متاتگ سئو (Meta Description)", type: "textarea" },
            { name: "tags", label: "برچسب‌ها", type: "text" },
            {
              name: "categoryIds",
              label: "دسته‌بندی‌های مقاله",
              type: "relation-badges",
              options: availableCategories.map((c) => ({ label: c.name, value: c.id })),
            },
          ],
          prompt: formAiPrompt,
          currentValues: {
            title,
            slug,
            excerpt,
            content,
            featuredImage,
            metaTitle,
            metaDescription,
            tags: tagsInput,
            categoryIds: selectedCategoryIds,
          },
        }),
      });

      if (!res.ok) {
        throw new Error(await res.text());
      }

      const result = await res.json();
      if (result.success && result.data) {
        const formattedJson = JSON.stringify(
          result.data,
          (key, value) => value,
          2,
        ).replace(/\\u([\d\w]{4})/gi, (match, grp) => {
          return String.fromCharCode(parseInt(grp, 16));
        });
        setGeneratedJsonStr(formattedJson);
        setFormAiMode("preview");
      } else {
        toast.error(result.error || "خطا در پر کردن فرم با هوش مصنوعی");
      }
    } catch (err: any) {
      console.error("Form AI Error:", err);
      toast.error("خطا در تولید اطلاعات مقاله با هوش مصنوعی");
    } finally {
      setIsGeneratingForm(false);
    }
  };

  // Apply Generated JSON to Form
  const handleApplyGeneratedJson = () => {
    try {
      const parsed = JSON.parse(generatedJsonStr);
      if (parsed.title) {
        setTitle(parsed.title);
        if (!isSlugManual) {
          setSlug(parsed.slug || generateSlug(parsed.title));
        }
      }
      if (parsed.slug) {
        setSlug(parsed.slug);
        setIsSlugManual(true);
      }
      if (parsed.excerpt !== undefined) {
        setExcerpt(parsed.excerpt);
      }
      if (parsed.content !== undefined) {
        setContent(parsed.content);
      }
      if (parsed.featuredImage !== undefined) {
        setFeaturedImage(parsed.featuredImage);
      }
      if (parsed.metaTitle !== undefined) {
        setMetaTitle(parsed.metaTitle);
      }
      if (parsed.metaDescription !== undefined) {
        setMetaDescription(parsed.metaDescription);
      }
      if (parsed.tags !== undefined) {
        setTagsInput(
          Array.isArray(parsed.tags) ? parsed.tags.join(", ") : String(parsed.tags),
        );
      }
      if (Array.isArray(parsed.categoryIds) && parsed.categoryIds.length > 0) {
        setSelectedCategoryIds(parsed.categoryIds);
      }
      setEditorRevision((prev) => prev + 1);
      toast.success("اطلاعات مقاله با موفقیت در فرم درج شد!");
      setIsFormAiOpen(false);
      setFormAiPrompt("");
      setFormAiMode("prompt");
    } catch (err) {
      toast.error("فرمت JSON نامعتبر است. لطفاً قبل از اعمال آن را اصلاح کنید.");
    }
  };

  // Field-level AI Fill
  const handleFieldAiFill = async (
    fieldName: string,
    fieldLabel: string,
    fieldType: string,
  ) => {
    const prompt = fieldAiPrompt[fieldName] || "";
    setIsGeneratingField((prev) => ({ ...prev, [fieldName]: true }));
    try {
      if (fieldName === "featuredImage" || fieldType === "image") {
        let finalPrompt = prompt;
        if (!finalPrompt.trim()) {
          const res = await fetch("/api/admin/ai-fill", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              type: "field",
              formTitle: "مقاله وبلاگ",
              fieldName: "featuredImage",
              fieldLabel: "تصویر شاخص مقاله",
              fieldType: "image",
              prompt:
                "Generate a detailed English prompt for text-to-image AI, describing a suitable modern and appealing blog post hero image for this article",
              currentValues: {
                title,
                excerpt,
                content,
                tags: tagsInput,
              },
            }),
          });
          const result = await res.json();
          if (result.success && result.value) {
            finalPrompt = result.value;
          } else {
            throw new Error(result.error || "خطا در تولید پرامپت تصویر");
          }
        }

        toast.info("در حال تولید تصویر شاخص با هوش مصنوعی...");
        const imgRes = await fetch("/api/admin/generate-image", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ prompt: finalPrompt }),
        });
        const imgResult = await imgRes.json();
        if (imgResult.success && imgResult.url) {
          setFeaturedImage(imgResult.url);
          toast.success("تصویر شاخص با موفقیت ایجاد شد!");
          setFieldAiPrompt((prev) => ({ ...prev, [fieldName]: "" }));
        } else {
          setFeaturedImage(finalPrompt);
          toast.warning(
            "تولید خودکار تصویر انجام نشد، متن پرامپت آماده برای تولید ذخیره شد.",
          );
        }
        return;
      }

      let finalPrompt = prompt;
      if (fieldName === "slug" && !finalPrompt.trim()) {
        finalPrompt = "Generate a concise, clean, SEO-friendly English URL slug (lowercase letters, numbers, and hyphens only) matching the title/topic of this article";
      } else if (fieldName === "categoryIds" && !finalPrompt.trim()) {
        finalPrompt = `Select the best matching category IDs from this list: ${JSON.stringify(availableCategories.map((c) => ({ id: c.id, name: c.name })))}. Return ONLY a JSON array of matching IDs like ["id1", "id2"].`;
      }

      const res = await fetch("/api/admin/ai-fill", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          type: "field",
          formTitle: "مقاله وبلاگ",
          fieldName,
          fieldLabel,
          fieldType,
          prompt: finalPrompt,
          currentValues: {
            title,
            slug,
            excerpt,
            content,
            featuredImage,
            metaTitle,
            metaDescription,
            tags: tagsInput,
            categoryIds: selectedCategoryIds,
          },
        }),
      });
      if (!res.ok) {
        throw new Error(await res.text());
      }
      const result = await res.json();
      if (result.success && result.value !== undefined) {
        const val = result.value;
        if (fieldName === "title") {
          setTitle(val);
          if (!isSlugManual) setSlug(generateSlug(val));
        } else if (fieldName === "slug") {
          const cleanSlug = generateSlug(String(val));
          setSlug(cleanSlug);
          setIsSlugManual(true);
        } else if (fieldName === "content") {
          setContent(val);
          setEditorRevision((prev) => prev + 1);
        } else if (fieldName === "excerpt") {
          setExcerpt(val);
        } else if (fieldName === "metaTitle") {
          setMetaTitle(val);
        } else if (fieldName === "metaDescription") {
          setMetaDescription(val);
        } else if (fieldName === "tags") {
          setTagsInput(
            Array.isArray(val) ? val.join(", ") : String(val),
          );
        } else if (fieldName === "focusKeyword") {
          setFocusKeyword(String(val));
        } else if (fieldName === "categoryIds") {
          let catIds: string[] = [];
          if (Array.isArray(val)) {
            catIds = val;
          } else if (typeof val === "string") {
            try {
              const parsed = JSON.parse(val);
              if (Array.isArray(parsed)) {
                catIds = parsed;
              } else {
                catIds = [val];
              }
            } catch {
              const matched = availableCategories.find(
                (c) => c.name.toLowerCase() === val.toLowerCase() || c.id === val,
              );
              if (matched) catIds = [matched.id];
            }
          }
          const validIds = catIds.filter((id) =>
            availableCategories.some((c) => c.id === id),
          );
          if (validIds.length > 0) {
            setSelectedCategoryIds(validIds);
          } else {
            toast.info("دسته‌بندی متناسبی با محتوا یافت نشد.");
          }
        }
        toast.success(`${fieldLabel} با هوش مصنوعی تکمیل شد!`);
        setFieldAiPrompt((prev) => ({ ...prev, [fieldName]: "" }));
      } else {
        toast.error(result.error || `خطا در تکمیل ${fieldLabel}`);
      }
    } catch (err: any) {
      console.error("Field AI Error:", err);
      toast.error(`خطا در تولید ${fieldLabel}`);
    } finally {
      setIsGeneratingField((prev) => ({ ...prev, [fieldName]: false }));
    }
  };

  // Live Client SEO Scoring
  const clientSeo = useMemo(() => {
    return analyzePostSeo({
      title,
      content,
      slug,
      excerpt,
      metaTitle,
      metaDescription,
      featuredImage,
      keyword: focusKeyword,
    });
  }, [
    title,
    content,
    slug,
    excerpt,
    metaTitle,
    metaDescription,
    featuredImage,
    focusKeyword,
  ]);

  // AI SEO Deep Audit Trigger
  const handleRunAiAudit = async () => {
    if (!content.trim()) {
      toast.error("ابتدا محتوای مقاله را وارد کنید.");
      return;
    }
    setIsAuditingSeo(true);
    try {
      const res = await fetch("/api/admin/blog/seo-audit", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title,
          content,
          primaryKeyword: focusKeyword || title,
        }),
      });

      if (!res.ok) {
        throw new Error("خطا در ارزیابی هوش مصنوعی");
      }

      const result = await res.json();
      setAiCritique(result.critique || []);
      toast.success(`ارزیابی هوش مصنوعی انجام شد (امتیاز: ${result.score || 85})`);
    } catch (err: any) {
      toast.error(err.message || "ارزیابی ناموفق بود");
    } finally {
      setIsAuditingSeo(false);
    }
  };

  // Add Inline Category
  const handleAddCategory = async () => {
    if (!newCategoryName.trim()) return;
    setIsAddingCategory(true);
    try {
      const res = await fetch("/api/admin/categories", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: newCategoryName.trim() }),
      });
      if (res.ok) {
        const created = await res.json();
        setAvailableCategories((prev) => [...prev, created]);
        setSelectedCategoryIds((prev) => [...prev, created.id]);
        setNewCategoryName("");
        toast.success("دسته‌بندی افزوده شد.");
      }
    } catch (e) {
      toast.error("خطا در ایجاد دسته‌بندی");
    } finally {
      setIsAddingCategory(false);
    }
  };

  // Save Review Action Draft (keeps in review / PENDING status)
  const [isSavingActionDraft, setIsSavingActionDraft] = useState(false);

  const handleSaveActionDraft = async () => {
    if (!actionReview?.actionId) return;
    if (!title.trim()) {
      toast.error("عنوان مقاله الزامی است.");
      return;
    }

    setIsSavingActionDraft(true);
    try {
      const payload = {
        title: title.trim(),
        slug: slug.trim() || generateSlug(title),
        content,
        excerpt,
        featuredImage,
        metaTitle: metaTitle || title,
        metaDescription: metaDescription || excerpt,
        status: postStatus,
        categoryIds: selectedCategoryIds,
        tags: tagsInput,
      };

      const res = await fetch(`/api/admin/blog/actions/${actionReview.actionId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      if (res.ok) {
        toast.success("تغییرات مقاله با موفقیت ذخیره شد (نوشته همچنان در صف بررسی است).");
      } else {
        const errData = await res.json().catch(() => ({}));
        toast.error(errData.error || "خطا در ذخیره‌سازی تغییرات");
      }
    } catch (e: any) {
      toast.error("خطا در برقراری ارتباط با سرور");
    } finally {
      setIsSavingActionDraft(false);
    }
  };

  // Toggle Category selection
  const toggleCategory = (id: string) => {
    setSelectedCategoryIds((prev) =>
      prev.includes(id) ? prev.filter((catId) => catId !== id) : [...prev, id]
    );
  };

  // Handle Approve/Reject/Rollback for Action Review
  const handleActionDecision = async (
    decision: "APPROVE" | "REJECT" | "ROLLBACK",
    targetStatus: "PUBLISHED" | "PREVIEW" | "DRAFT" = "PUBLISHED"
  ) => {
    if (!actionReview?.actionId) return;
    setIsProcessingAction(true);
    try {
      const payload = decision === "APPROVE" ? {
        title: title.trim(),
        slug: slug.trim() || generateSlug(title),
        content,
        excerpt,
        featuredImage,
        metaTitle: metaTitle || title,
        metaDescription: metaDescription || excerpt,
        status: targetStatus,
        categoryIds: selectedCategoryIds,
        tags: tagsInput,
      } : undefined;

      const res = await fetch(`/api/admin/blog/actions/${actionReview.actionId}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: decision, data: payload }),
      });

      if (res.ok) {
        const msg = decision === "APPROVE"
          ? targetStatus === "PUBLISHED"
            ? "درخواست با موفقیت تایید و منتشر شد"
            : targetStatus === "PREVIEW"
              ? "درخواست در حالت پیش‌نمایش تایید شد"
              : "درخواست به عنوان پیش‌نویس ذخیره شد"
          : decision === "ROLLBACK"
            ? "درخواست رد شده با موفقیت به صف بازبینی بازگردانی شد"
            : "درخواست رد شد";
        toast.success(msg);
        router.push("/admin/blog?tab=actions");
      } else {
        const errText = await res.text();
        toast.error(errText || "خطا در پردازش درخواست");
      }
    } catch (e: any) {
      toast.error("خطا در برقراری ارتباط با سرور");
    } finally {
      setIsProcessingAction(false);
    }
  };

  // Save / Update Handler
  const handleSave = async (targetStatus?: "DRAFT" | "PREVIEW" | "PUBLISHED") => {
    if (!title.trim()) {
      toast.error("عنوان مقاله الزامی است.");
      return;
    }

    const effectiveStatus = targetStatus !== undefined ? targetStatus : postStatus;

    const payload = {
      title: title.trim(),
      slug: slug.trim() || generateSlug(title),
      content,
      excerpt,
      featuredImage,
      metaTitle: metaTitle || title,
      metaDescription: metaDescription || excerpt,
      status: effectiveStatus,
      categoryIds: selectedCategoryIds,
      tags: tagsInput,
    };

    startTransition(async () => {
      try {
        const endpoint = isNew
          ? "/api/admin/blog"
          : `/api/admin/blog/${initialPost?.id}`;
        const method = isNew ? "POST" : "PUT";

        const res = await fetch(endpoint, {
          method,
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
        });

        if (!res.ok) {
          const errData = await res.json().catch(() => ({}));
          throw new Error(errData.error || "خطا در ذخیره‌سازی مقاله");
        }

        const statusLabels = {
          DRAFT: "پیش‌نویس با موفقیت ذخیره شد.",
          PREVIEW: "مقاله در حالت پیش‌نمایش ذخیره شد.",
          PUBLISHED: isNew ? "مقاله با موفقیت منتشر شد." : "مقاله با موفقیت به‌روزرسانی شد.",
        };

        toast.success(statusLabels[effectiveStatus] || "عملیات با موفقیت انجام شد.");
        router.push("/admin/blog");
      } catch (err: any) {
        toast.error(err.message || "عملیات ناموفق بود");
      }
    });
  };

  const orig = actionReview?.originalPost;

  return (
    <div className="p-3 sm:p-5 md:p-6 max-w-7xl mx-auto space-y-5 sm:space-y-6 text-right" dir="rtl">
      {/* Top Header Bar */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3 sm:gap-4 pb-4 border-b">
        <div className="min-w-0">
          <h1 className="text-xl sm:text-2xl font-bold tracking-tight truncate">
            {actionReview ? `بررسی و ویرایش: ${title || initialPost?.title}` : isNew ? "ایجاد نوشته جدید" : `ویرایش نوشته: ${initialPost?.title}`}
          </h1>
          <p className="text-xs sm:text-sm text-muted-foreground mt-0.5">
            محیط مدیریت و تولید محتوا به سبک وردپرس همراه با موتور آنالیز سئو و دستیار هوش مصنوعی
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2 shrink-0">
          {/* Form-wide AI Fill Dialog Trigger */}
          <Dialog
            open={isFormAiOpen}
            onOpenChange={(open) => {
              setIsFormAiOpen(open);
              if (!open) {
                setFormAiMode("prompt");
                setFormAiPrompt("");
                setPreviewTab("preview");
              }
            }}
          >
            <DialogTrigger asChild>
              <button
                type="button"
                className="w-9 h-9 rounded-[14px] bg-primary/10 hover:bg-primary/20 text-primary border border-primary/20 transition flex items-center justify-center cursor-pointer shadow-2xs"
                title="ساخت با دستیار هوشمند"
                aria-label="ساخت با دستیار هوشمند"
              >
                <Sparkles className="w-4 h-4" />
              </button>
            </DialogTrigger>
            <DialogContent className="sm:max-w-xl max-w-[95vw] md:max-w-2xl text-right" dir="rtl">
              <DialogHeader className="text-right">
                <DialogTitle className="flex items-center gap-2 text-lg">
                  <Sparkles className="h-5 w-5 text-primary" />
                  پرکردن مشخصات مقاله با دستیار هوشمند
                </DialogTitle>
                <DialogDescription className="text-right text-xs">
                  {formAiMode === "prompt"
                    ? "موضوع یا محتوایی را که می‌خواهید برای این مقاله ایجاد شود توضیح دهید. هوش مصنوعی تمام فیلدها شامل عنوان، متن مقاله، چکیده، برچسب‌ها و متاتگ‌های سئو را به طور خودکار به زبان فارسی تکمیل می‌کند."
                    : "داده‌های JSON تولید شده را قبل از اعمال روی فرم بررسی و ویرایش کنید."}
                </DialogDescription>
              </DialogHeader>

              {formAiMode === "prompt" ? (
                <div className="space-y-4 py-2">
                  <Textarea
                    className="w-full p-3 border rounded bg-background min-h-28 text-sm leading-relaxed resize-none"
                    placeholder="مثلاً: یک مقاله جامع و کاربردی درباره آموزش هوش مصنوعی در توسعه وب مدرن، تفاوت‌های React 19 و Next.js 15 همراه با کد نمونه و متاتگ‌های سئو"
                    value={formAiPrompt}
                    onChange={(e) => setFormAiPrompt(e.target.value)}
                  />
                </div>
              ) : (
                <div className="space-y-4 py-2">
                  <div className="flex justify-between items-center mb-1">
                    <label className="text-xs font-semibold text-muted-foreground block">
                      داده‌های تولید شده (JSON)
                    </label>
                    <div className="flex bg-muted rounded-md p-0.5 text-xs">
                      <button
                        type="button"
                        className={`px-3 py-1 rounded-md transition-all ${
                          previewTab === "preview"
                            ? "bg-background text-foreground shadow-xs font-medium"
                            : "text-muted-foreground hover:text-foreground"
                        }`}
                        onClick={() => setPreviewTab("preview")}
                      >
                        پیش‌نمایش
                      </button>
                      <button
                        type="button"
                        className={`px-3 py-1 rounded-md transition-all ${
                          previewTab === "edit"
                            ? "bg-background text-foreground shadow-xs font-medium"
                            : "text-muted-foreground hover:text-foreground"
                        }`}
                        onClick={() => setPreviewTab("edit")}
                      >
                        ویرایش
                      </button>
                    </div>
                  </div>

                  {previewTab === "preview" ? (
                    <div className="border rounded bg-muted/20 overflow-hidden max-h-96 overflow-y-auto w-full max-w-full">
                      <div className="dark:hidden w-full overflow-x-auto">
                        <SyntaxHighlighter
                          language="json"
                          style={oneLight}
                          wrapLongLines={true}
                          customStyle={{
                            margin: 0,
                            padding: "1rem",
                            fontSize: "0.775rem",
                            background: "transparent",
                            overflowX: "hidden",
                            overflowWrap: "anywhere",
                            wordBreak: "break-all",
                            whiteSpace: "pre-wrap",
                          }}
                          codeTagProps={{
                            style: {
                              whiteSpace: "pre-wrap",
                              wordBreak: "break-all",
                              overflowWrap: "anywhere",
                            },
                          }}
                        >
                          {generatedJsonStr}
                        </SyntaxHighlighter>
                      </div>
                      <div className="hidden dark:block w-full overflow-x-auto">
                        <SyntaxHighlighter
                          language="json"
                          style={oneDark}
                          wrapLongLines={true}
                          customStyle={{
                            margin: 0,
                            padding: "1rem",
                            fontSize: "0.775rem",
                            background: "transparent",
                            overflowX: "hidden",
                            overflowWrap: "anywhere",
                            wordBreak: "break-all",
                            whiteSpace: "pre-wrap",
                          }}
                          codeTagProps={{
                            style: {
                              whiteSpace: "pre-wrap",
                              wordBreak: "break-all",
                              overflowWrap: "anywhere",
                            },
                          }}
                        >
                          {generatedJsonStr}
                        </SyntaxHighlighter>
                      </div>
                    </div>
                  ) : (
                    <Textarea
                      className="w-full p-3 border rounded bg-background min-h-64 text-xs font-mono"
                      value={generatedJsonStr}
                      onChange={(e) => setGeneratedJsonStr(e.target.value)}
                      dir="ltr"
                    />
                  )}
                </div>
              )}

              <DialogFooter className="sm:justify-end gap-2">
                {formAiMode === "prompt" ? (
                  <>
                    <Button
                      type="button"
                      variant="outline"
                      onClick={() => setIsFormAiOpen(false)}
                      disabled={isGeneratingForm}
                    >
                      انصراف
                    </Button>
                    <Button
                      type="button"
                      onClick={handleFormAiFill}
                      disabled={isGeneratingForm || !formAiPrompt.trim()}
                    >
                      {isGeneratingForm ? (
                        <>
                          <Loader2 className="h-4 w-4 animate-spin ml-1.5" />
                          در حال تولید محتوا...
                        </>
                      ) : (
                        "تولید محتوا با هوش مصنوعی"
                      )}
                    </Button>
                  </>
                ) : (
                  <>
                    <Button
                      type="button"
                      variant="outline"
                      onClick={() => {
                        setFormAiMode("prompt");
                        setPreviewTab("preview");
                      }}
                    >
                      بازگشت
                    </Button>
                    <Button type="button" onClick={handleApplyGeneratedJson}>
                      تایید و درج در مقاله
                    </Button>
                  </>
                )}
              </DialogFooter>
            </DialogContent>
          </Dialog>

          <Button
            variant="outline"
            onClick={() => router.push(actionReview ? "/admin/blog?tab=actions" : "/admin/blog")}
            disabled={isPending || isSavingActionDraft || isProcessingAction}
          >
            انصراف
          </Button>
          {actionReview ? (
            <>
              {actionReview.status === "REJECTED" ? (
                <Button
                  variant="outline"
                  onClick={() => handleActionDecision("ROLLBACK")}
                  loading={isProcessingAction}
                  loadingText="در حال بازگردانی..."
                  disabled={isSavingActionDraft}
                  className="border-amber-500/40 text-amber-600 hover:bg-amber-500/10 gap-1.5"
                >
                  <RotateCcw className="w-4 h-4" />
                  بازگردانی به صف بررسی
                </Button>
              ) : (
                <Button
                  variant="destructive"
                  onClick={() => handleActionDecision("REJECT")}
                  loading={isProcessingAction}
                  loadingText="در حال رد..."
                  disabled={isSavingActionDraft}
                  className="gap-1.5"
                >
                  <X className="w-4 h-4" />
                  رد درخواست
                </Button>
              )}
              <Button
                variant="outline"
                className="border-sky-500/40 text-sky-600 hover:bg-sky-500/10 gap-1.5"
                onClick={() => handleActionDecision("APPROVE", "PREVIEW")}
                loading={isProcessingAction}
                loadingText="در حال تایید..."
                disabled={isSavingActionDraft}
              >
                <Eye className="w-4 h-4" />
                تایید در حالت پیش‌نمایش
              </Button>
              <Button
                onClick={() => handleActionDecision("APPROVE", "PUBLISHED")}
                loading={isProcessingAction}
                loadingText="در حال ذخیره..."
                disabled={isSavingActionDraft}
                className="bg-emerald-600 hover:bg-emerald-700 text-white gap-1.5"
              >
                <Check className="w-4 h-4" />
                تایید و ذخیره
              </Button>
            </>
          ) : (
            <Button
              onClick={() => {
                handleSave();
              }}
              loading={isPending}
              loadingText="در حال ذخیره..."
              className="bg-emerald-600 hover:bg-emerald-700 text-white"
            >
              ذخیره
            </Button>
          )}
        </div>
      </div>

      {/* Main 2-Column WordPress Layout */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* LEFT COLUMN: Main Editor Area (8 Cols) */}
        <div className="lg:col-span-8 space-y-6">
          {/* Post Title */}
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <Label className="text-sm font-semibold">عنوان مقاله</Label>
              <FieldAiPopover
                fieldLabel="عنوان مقاله"
                fieldType="text"
                placeholder="مثلاً: ۳ عنوان جذاب و پربازدید برای این مقاله پیشنهاد بده"
                prompt={fieldAiPrompt["title"] || ""}
                onPromptChange={(val) =>
                  setFieldAiPrompt((prev) => ({ ...prev, title: val }))
                }
                onGenerate={() => handleFieldAiFill("title", "عنوان مقاله", "text")}
                isLoading={!!isGeneratingField["title"]}
              />
            </div>
            <Input
              value={title}
              onChange={(e) => handleTitleChange(e.target.value)}
              placeholder="عنوان مقاله خود را اینجا وارد کنید..."
              className="text-xl md:text-2xl font-bold py-6 px-4 bg-white dark:bg-neutral-900 border-2 focus-visible:ring-primary"
            />

            {/* Permalink Slug Bar */}
            <div className="flex items-center justify-between gap-2 text-xs text-muted-foreground bg-muted/40 p-2 rounded-md border font-mono">
              <div className="flex items-center gap-1.5 flex-1 min-w-0">
                <span className="font-sans font-semibold shrink-0">پیوند یکتا:</span>
                <span className="shrink-0">/blog/</span>
                <input
                  type="text"
                  value={slug}
                  onChange={(e) => {
                    setSlug(e.target.value);
                    setIsSlugManual(true);
                  }}
                  className="bg-transparent border-b border-dashed border-primary/50 focus:border-primary outline-none px-1 text-foreground flex-1 min-w-[120px]"
                  placeholder="post-slug"
                />
              </div>
              <FieldAiPopover
                fieldLabel="پیوند یکتا (Slug)"
                fieldType="slug"
                placeholder="مثلاً: یک پیوند یکتا کوتاه، مفهومی و بهینه به انگلیسی بساز"
                prompt={fieldAiPrompt["slug"] || ""}
                onPromptChange={(val) =>
                  setFieldAiPrompt((prev) => ({ ...prev, slug: val }))
                }
                onGenerate={() => handleFieldAiFill("slug", "پیوند یکتا (Slug)", "slug")}
                isLoading={!!isGeneratingField["slug"]}
              />
            </div>
          </div>

          {/* MDX Rich Text Editor */}
          <div className="bg-white dark:bg-neutral-900 rounded-lg border shadow-sm p-4 space-y-2">
            <div className="flex items-center justify-between mb-1">
              <Label className="text-sm font-semibold flex items-center gap-2">
                <FileText className="w-4 h-4 text-primary" />
                محتوای اصلی مقاله
              </Label>
              <div className="flex items-center gap-1">
                <FieldAiPopover
                  fieldLabel="متن کامل مقاله"
                  fieldType="editor"
                  placeholder="مثلاً: یک راهنمای کامل، ساختاریافته همراه با تیترهای H2 و H3 و مثال‌های کاربردی بنویس"
                  prompt={fieldAiPrompt["content"] || ""}
                  onPromptChange={(val) =>
                    setFieldAiPrompt((prev) => ({ ...prev, content: val }))
                  }
                  onGenerate={() => handleFieldAiFill("content", "متن کامل مقاله", "editor")}
                  isLoading={!!isGeneratingField["content"]}
                />
                <button
                  type="button"
                  onClick={() => setIsPreviewOpen(true)}
                  className="w-7 h-7 rounded-[10px] bg-muted/60 hover:bg-muted text-muted-foreground hover:text-foreground border border-border/50 transition flex items-center justify-center cursor-pointer shadow-2xs"
                  title="پیش‌نمایش محتوای مقاله"
                  aria-label="پیش‌نمایش محتوای مقاله"
                >
                  <Eye className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
            <div className="min-h-[500px]">
              <Editor
                key={`editor-${editorRevision}`}
                value={content}
                onChange={(md) => setContent(md)}
                placeholder="متن مقاله خود را همراه با تیترها، فرمول‌ها و تصاویر بنویسید..."
              />
            </div>
          </div>

          {/* Excerpt */}
          <Card>
            <CardHeader className="pb-3 flex flex-row items-center justify-between">
              <CardTitle className="text-sm font-semibold">
                چکیده (خلاصه کوتاه برای پیش‌نمایش و کارت‌ها)
              </CardTitle>
              <FieldAiPopover
                fieldLabel="چکیده مقاله"
                fieldType="textarea"
                placeholder="مثلاً: یک خلاصه جذاب در ۲ تا ۳ جمله برای موتورهای جستجو بنویس"
                prompt={fieldAiPrompt["excerpt"] || ""}
                onPromptChange={(val) =>
                  setFieldAiPrompt((prev) => ({ ...prev, excerpt: val }))
                }
                onGenerate={() => handleFieldAiFill("excerpt", "چکیده مقاله", "textarea")}
                isLoading={!!isGeneratingField["excerpt"]}
              />
            </CardHeader>
            <CardContent>
              <Textarea
                value={excerpt}
                onChange={(e) => setExcerpt(e.target.value)}
                placeholder="خلاصه ۲-۳ جمله‌ای از نکات کلیدی مقاله..."
                rows={3}
              />
              <p className="text-xs text-muted-foreground mt-1.5">
                تعداد کاراکتر: {excerpt.length} (توصیه: ۱۰۰ تا ۱۶۰ کاراکتر)
              </p>
            </CardContent>
          </Card>
        </div>

        {/* RIGHT COLUMN: Sidebar Panels (4 Cols) */}
        <div className="lg:col-span-4 space-y-6">
          {/* Status & Publish Card */}
          <Card>
            <CardHeader className="pb-3 flex flex-row items-center justify-between">
              <CardTitle className="text-sm font-semibold">
                وضعیت و انتشار
              </CardTitle>
              {slug && (
                <Link
                  href={actionReview?.actionId ? `/blog/${slug}?actionId=${actionReview.actionId}` : `/blog/${slug}`}
                  target="_blank"
                  className="text-muted-foreground hover:text-primary transition-colors p-1.5 rounded-md hover:bg-muted inline-flex items-center justify-center cursor-pointer"
                  title="مشاهده زنده در سایت (پیش‌نمایش)"
                >
                  <ExternalLink className="w-4 h-4" />
                </Link>
              )}
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="space-y-2">
                <Label className="text-xs font-medium text-muted-foreground">
                  سطح دسترسی و وضعیت انتشار
                </Label>
                <div className="grid grid-cols-3 gap-1.5 p-1 bg-muted/60 rounded-lg border text-xs">
                  <button
                    type="button"
                    onClick={() => {
                      setPostStatus("DRAFT");
                    }}
                    className={`py-1.5 px-2 rounded-md font-medium transition-all ${
                      postStatus === "DRAFT"
                        ? "bg-background text-foreground shadow-sm font-semibold"
                        : "text-muted-foreground hover:text-foreground"
                    }`}
                  >
                    پیش‌نویس
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setPostStatus("PREVIEW");
                    }}
                    className={`py-1.5 px-2 rounded-md font-medium transition-all flex items-center justify-center gap-1 ${
                      postStatus === "PREVIEW"
                        ? "bg-sky-500 text-white shadow-sm font-semibold"
                        : "text-muted-foreground hover:text-foreground"
                    }`}
                  >
                    <Eye className="w-3 h-3" />
                    پیش‌نمایش
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setPostStatus("PUBLISHED");
                    }}
                    className={`py-1.5 px-2 rounded-md font-medium transition-all ${
                      postStatus === "PUBLISHED"
                        ? "bg-emerald-600 text-white shadow-sm font-semibold"
                        : "text-muted-foreground hover:text-foreground"
                    }`}
                  >
                    انتشار عمومی
                  </button>
                </div>
                <p className="text-[11px] text-muted-foreground leading-relaxed pt-1">
                  {postStatus === "DRAFT" && (
                    "فقط در پنل مدیریت به عنوان پیش‌نویس ذخیره می‌شود و در سایت نمایش داده نمی‌شود."
                  )}
                  {postStatus === "PREVIEW" && (
                    "تنها مدیران و نویسندگان می‌توانند این مقاله را در صفحه اصلی وبلاگ و صفحه اختصاصی آن مشاهده کنند."
                  )}
                  {postStatus === "PUBLISHED" && (
                    "مقاله برای عموم کاربران و موتورهای جستجو منتشر و در دسترس قرار می‌گیرد."
                  )}
                </p>
              </div>

              <div className="pt-2 border-t flex flex-col gap-2">
                <div className="text-xs text-muted-foreground flex justify-between items-center">
                  <span>وضعیت نهایی:</span>
                  {actionReview ? (
                    <Badge variant="outline" className="bg-amber-50 text-amber-700 border-amber-300 dark:bg-amber-950/40 dark:text-amber-300">
                      در انتظار بررسی
                    </Badge>
                  ) : postStatus === "PUBLISHED" ? (
                    <Badge variant="default" className="bg-emerald-600 text-white">
                      منتشر شده
                    </Badge>
                  ) : postStatus === "PREVIEW" ? (
                    <Badge variant="outline" className="bg-sky-500/10 text-sky-600 border-sky-500/30">
                      👁 پیش‌نمایش نویسنده
                    </Badge>
                  ) : (
                    <Badge variant="secondary">
                      پیش‌نویس
                    </Badge>
                  )}
                </div>
                {actionReview && (
                  <Button
                    type="button"
                    variant="secondary"
                    size="sm"
                    className="w-full gap-1.5 text-xs mt-2"
                    onClick={handleSaveActionDraft}
                    loading={isSavingActionDraft}
                    loadingText="در حال ذخیره..."
                    disabled={isProcessingAction}
                  >
                    <Save className="w-3.5 h-3.5" />
                    ذخیره ویرایش‌ها (در صف بررسی)
                  </Button>
                )}
              </div>
            </CardContent>
          </Card>

          {/* Real-time SEO Score & Critique Card */}
          <Card className="border-primary/20 shadow-sm">
            <CardHeader className="pb-2 flex flex-row items-center justify-between">
              <CardTitle className="text-sm font-bold flex items-center gap-1.5">
                <Sparkles className="w-4 h-4 text-amber-500" />
                آنالیز و امتیاز سئو (SEO)
              </CardTitle>
              <Button
                variant="ghost"
                size="sm"
                className="h-7 text-xs"
                onClick={() => setShowCritiqueBreakdown(!showCritiqueBreakdown)}
              >
                {showCritiqueBreakdown ? (
                  <ChevronUp className="w-4 h-4" />
                ) : (
                  <ChevronDown className="w-4 h-4" />
                )}
              </Button>
            </CardHeader>
            <CardContent className="space-y-4">
              {/* Score Circular Gauge */}
              <div className="flex items-center justify-around py-2">
                <div className="relative flex items-center justify-center">
                  <div
                    className={`w-20 h-20 rounded-full border-4 flex flex-col items-center justify-center font-bold ${
                      clientSeo.score >= 80
                        ? "border-emerald-500 text-emerald-600 bg-emerald-50/50"
                        : clientSeo.score >= 50
                        ? "border-amber-500 text-amber-600 bg-amber-50/50"
                        : "border-rose-500 text-rose-600 bg-rose-50/50"
                    }`}
                  >
                    <span className="text-2xl leading-none">{clientSeo.score}</span>
                    <span className="text-[10px] text-muted-foreground font-normal">
                      از ۱۰۰
                    </span>
                  </div>
                </div>
                <div className="space-y-1 text-right">
                  <p className="text-xs font-semibold">
                    {clientSeo.score >= 80
                      ? "عالی و بهینه"
                      : clientSeo.score >= 50
                      ? "متوسط (نیاز به بهبود)"
                      : "ضعیف"}
                  </p>
                  <Button
                    variant="outline"
                    size="sm"
                    className="h-7 text-xs gap-1.5 text-primary border-primary/30"
                    onClick={handleRunAiAudit}
                    loading={isAuditingSeo}
                    loadingText="در حال آنالیز..."
                  >
                    <RefreshCw className="w-3 h-3" />
                    آنالیز هوش مصنوعی
                  </Button>
                </div>
              </div>

              {/* Target Keyword Input */}
              <div className="space-y-1">
                <div className="flex items-center justify-between">
                  <Label className="text-xs text-muted-foreground font-semibold">
                    کلمه کلیدی هدف (Focus Keyword)
                  </Label>
                  <FieldAiPopover
                    fieldLabel="کلمه کلیدی هدف"
                    fieldType="text"
                    placeholder="مثلاً: کلمه کلیدی اصلی و کانونی این مقاله را پیشنهاد بده"
                    prompt={fieldAiPrompt["focusKeyword"] || ""}
                    onPromptChange={(val) =>
                      setFieldAiPrompt((prev) => ({ ...prev, focusKeyword: val }))
                    }
                    onGenerate={() => handleFieldAiFill("focusKeyword", "کلمه کلیدی هدف", "text")}
                    isLoading={!!isGeneratingField["focusKeyword"]}
                  />
                </div>
                <Input
                  value={focusKeyword}
                  onChange={(e) => setFocusKeyword(e.target.value)}
                  placeholder="مثلاً: آموزش برنامه نویسی"
                  className="h-8 text-xs"
                />
              </div>

              {/* Checklist Breakdown */}
              {showCritiqueBreakdown && (
                <div className="space-y-2 pt-2 border-t">
                  <p className="text-xs font-semibold text-muted-foreground">
                    فهرست ارزیابی محتوا:
                  </p>
                  <div className="space-y-1.5 max-h-56 overflow-y-auto pr-1">
                    {clientSeo.checks.map((check) => (
                      <div
                        key={check.id}
                        className="flex items-start gap-2 text-xs p-1.5 rounded bg-muted/40"
                      >
                        {check.status === "pass" && (
                          <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500 shrink-0 mt-0.5" />
                        )}
                        {check.status === "warn" && (
                          <AlertTriangle className="w-3.5 h-3.5 text-amber-500 shrink-0 mt-0.5" />
                        )}
                        {check.status === "fail" && (
                          <XCircle className="w-3.5 h-3.5 text-rose-500 shrink-0 mt-0.5" />
                        )}
                        <div className="flex-1">
                          <span className="font-medium">{check.label}</span>
                          <p className="text-[11px] text-muted-foreground">
                            {check.details}
                          </p>
                        </div>
                      </div>
                    ))}
                  </div>

                  {/* AI Critique Feedback */}
                  {aiCritique && aiCritique.length > 0 && (
                    <div className="mt-3 p-2 rounded-md bg-amber-50/70 dark:bg-amber-950/30 border border-amber-200/50 space-y-1">
                      <p className="text-[11px] font-bold text-amber-800 dark:text-amber-300 flex items-center gap-1">
                        <Sparkles className="w-3 h-3" />
                        توصیه‌های هوش مصنوعی:
                      </p>
                      <ul className="list-disc list-inside text-[11px] text-amber-900/90 dark:text-amber-200/90 space-y-0.5">
                        {aiCritique.map((c, i) => (
                          <li key={i}>{c}</li>
                        ))}
                      </ul>
                    </div>
                  )}
                </div>
              )}
            </CardContent>
          </Card>

          {/* Featured Image Card */}
          <Card>
            <CardHeader className="pb-3 flex flex-row items-center justify-between">
              <CardTitle className="text-sm font-semibold">
                تصویر شاخص (Featured Image)
              </CardTitle>
              <FieldAiPopover
                fieldLabel="تصویر شاخص"
                fieldType="image"
                placeholder="تصویر مورد نظر برای مقاله را توصیف کنید (یا خالی بگذارید تا خودکار ایجاد شود)"
                prompt={fieldAiPrompt["featuredImage"] || ""}
                onPromptChange={(val) =>
                  setFieldAiPrompt((prev) => ({ ...prev, featuredImage: val }))
                }
                onGenerate={() => handleFieldAiFill("featuredImage", "تصویر شاخص", "image")}
                isLoading={!!isGeneratingField["featuredImage"]}
              />
            </CardHeader>
            <CardContent className="space-y-3">
              {featuredImage ? (
                isImagePrompt(featuredImage) ? (
                  <div className="border border-dashed border-primary/40 bg-primary/5 rounded-lg p-4 space-y-3">
                    <div className="flex items-start gap-2">
                      <Wand2 className="h-5 w-5 text-primary mt-0.5 shrink-0" />
                      <div className="flex-1 min-w-0">
                        <span className="text-xs font-semibold text-primary block mb-1">
                          پرامپت هوش مصنوعی آماده است
                        </span>
                        <p className="text-xs text-foreground/80 font-mono italic break-words">
                          {featuredImage}
                        </p>
                      </div>
                    </div>
                    <div className="flex gap-2">
                      <Button
                        type="button"
                        size="sm"
                        className="text-xs h-8 cursor-pointer"
                        onClick={() => handleGenerateImageFromPrompt(featuredImage)}
                        disabled={isGeneratingImage}
                      >
                        {isGeneratingImage ? (
                          <>
                            <Loader2 className="h-3.5 w-3.5 animate-spin ml-1.5" />
                            در حال ساخت تصویر...
                          </>
                        ) : (
                          "تولید تصویر با هوش مصنوعی"
                        )}
                      </Button>
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        className="text-xs h-8 cursor-pointer"
                        onClick={() => setFeaturedImage("")}
                      >
                        پاک کردن
                      </Button>
                    </div>
                  </div>
                ) : (
                  <div className="relative group rounded-md overflow-hidden border">
                    <img
                      src={featuredImage}
                      alt="Featured"
                      className="w-full h-40 object-cover"
                    />
                    <div className="absolute inset-0 bg-black/60 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center gap-2">
                      <Button
                        size="sm"
                        variant="secondary"
                        className="h-8 text-xs cursor-pointer"
                        onClick={() => setIsMediaPickerOpen(true)}
                      >
                        تغییر تصویر
                      </Button>
                      <Button
                        size="sm"
                        variant="destructive"
                        className="h-8 cursor-pointer"
                        onClick={() => setFeaturedImage("")}
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </Button>
                    </div>
                  </div>
                )
              ) : (
                <div className="border-2 border-dashed rounded-md p-6 flex flex-col items-center justify-center gap-2 bg-muted/20">
                  <ImageIcon className="w-8 h-8 text-muted-foreground/60" />
                  <p className="text-xs text-muted-foreground">
                    تصویری انتخاب نشده است
                  </p>
                  <div className="flex gap-2 mt-1">
                    <Button
                      size="sm"
                      variant="outline"
                      className="text-xs cursor-pointer"
                      onClick={() => setIsMediaPickerOpen(true)}
                    >
                      انتخاب از رسانه‌ها
                    </Button>
                  </div>
                </div>
              )}

              <MediaPicker
                open={isMediaPickerOpen}
                onOpenChange={setIsMediaPickerOpen}
                mediaType="image"
                onSelect={(url) => setFeaturedImage(url)}
              />
            </CardContent>
          </Card>

          {/* Categories Card */}
          <Card>
            <CardHeader className="pb-3 flex flex-row items-center justify-between">
              <CardTitle className="text-sm font-semibold flex items-center gap-1.5">
                <FolderTree className="w-4 h-4 text-primary" />
                دسته‌بندی‌ها
              </CardTitle>
              <FieldAiPopover
                fieldLabel="دسته‌بندی‌های مقاله"
                fieldType="relation-badges"
                placeholder="مثلاً: مناسب‌ترین دسته‌بندی‌ها را بر اساس موضوع مقاله انتخاب کن"
                prompt={fieldAiPrompt["categoryIds"] || ""}
                onPromptChange={(val) =>
                  setFieldAiPrompt((prev) => ({ ...prev, categoryIds: val }))
                }
                onGenerate={() => handleFieldAiFill("categoryIds", "دسته‌بندی‌های مقاله", "relation-badges")}
                isLoading={!!isGeneratingField["categoryIds"]}
              />
            </CardHeader>
            <CardContent className="space-y-3">
              {isLoadingCategories ? (
                <div className="text-xs text-muted-foreground flex items-center gap-2">
                  <Loader2 className="w-3 h-3 animate-spin" />
                  در حال بارگذاری دسته‌ها...
                </div>
              ) : (
                <div className="flex flex-wrap gap-1.5 max-h-36 overflow-y-auto">
                  {availableCategories.map((cat) => {
                    const isSelected = selectedCategoryIds.includes(cat.id);
                    return (
                      <Badge
                        key={cat.id}
                        variant={isSelected ? "default" : "outline"}
                        className="cursor-pointer text-xs py-1"
                        onClick={() => toggleCategory(cat.id)}
                      >
                        {cat.name}
                      </Badge>
                    );
                  })}
                </div>
              )}

              {/* Add category inline */}
              <div className="flex gap-2 pt-2 border-t">
                <Input
                  value={newCategoryName}
                  onChange={(e) => setNewCategoryName(e.target.value)}
                  placeholder="نام دسته جدید..."
                  className="h-8 text-xs"
                />
                <Button
                  size="sm"
                  variant="outline"
                  className="h-8 text-xs shrink-0 cursor-pointer"
                  onClick={handleAddCategory}
                  loading={isAddingCategory}
                  disabled={!newCategoryName.trim()}
                >
                  <Plus className="w-3 h-3" />
                </Button>
              </div>
            </CardContent>
          </Card>

          {/* Tags Card */}
          <Card>
            <CardHeader className="pb-3 flex flex-row items-center justify-between">
              <CardTitle className="text-sm font-semibold flex items-center gap-1.5">
                <TagIcon className="w-4 h-4 text-primary" />
                برچسب‌ها (Tags)
              </CardTitle>
              <FieldAiPopover
                fieldLabel="برچسب‌های مقاله"
                fieldType="text"
                placeholder="مثلاً: برچسب‌های پرطرفدار و کلیدی مناسب برای این مقاله پیشنهاد بده"
                prompt={fieldAiPrompt["tags"] || ""}
                onPromptChange={(val) =>
                  setFieldAiPrompt((prev) => ({ ...prev, tags: val }))
                }
                onGenerate={() => handleFieldAiFill("tags", "برچسب‌های مقاله", "text")}
                isLoading={!!isGeneratingField["tags"]}
              />
            </CardHeader>
            <CardContent>
              <Input
                value={tagsInput}
                onChange={(e) => setTagsInput(e.target.value)}
                placeholder="برچسب‌ها را با کاما جدا کنید..."
                className="text-xs"
              />
              <p className="text-[11px] text-muted-foreground mt-1">
                مثال: برنامه نویسی، نکست جی اس، آموزش هوش مصنوعی
              </p>
            </CardContent>
          </Card>

          {/* Metadata & Schema Card */}
          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-sm font-semibold">
                اطلاعات متاتگ و سئو (Meta Tags)
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              <div className="space-y-1">
                <div className="flex items-center justify-between">
                  <Label className="text-xs text-muted-foreground font-semibold">
                    Meta Title
                  </Label>
                  <FieldAiPopover
                    fieldLabel="عنوان متاتگ سئو"
                    fieldType="text"
                    placeholder="مثلاً: عنوان متاتگ جذاب زیر ۶۰ کاراکتر بنویس"
                    prompt={fieldAiPrompt["metaTitle"] || ""}
                    onPromptChange={(val) =>
                      setFieldAiPrompt((prev) => ({ ...prev, metaTitle: val }))
                    }
                    onGenerate={() => handleFieldAiFill("metaTitle", "عنوان متاتگ سئو", "text")}
                    isLoading={!!isGeneratingField["metaTitle"]}
                  />
                </div>
                <Input
                  value={metaTitle}
                  onChange={(e) => setMetaTitle(e.target.value)}
                  placeholder={title || "عنوان متاتگ..."}
                  className="h-8 text-xs"
                />
              </div>
              <div className="space-y-1">
                <div className="flex items-center justify-between">
                  <Label className="text-xs text-muted-foreground font-semibold">
                    Meta Description
                  </Label>
                  <FieldAiPopover
                    fieldLabel="توضیحات متاتگ سئو"
                    fieldType="textarea"
                    placeholder="مثلاً: توضیحات متاتگ بهینه و جذاب بین ۱۲۰ تا ۱۵۵ کاراکتر بنویس"
                    prompt={fieldAiPrompt["metaDescription"] || ""}
                    onPromptChange={(val) =>
                      setFieldAiPrompt((prev) => ({ ...prev, metaDescription: val }))
                    }
                    onGenerate={() => handleFieldAiFill("metaDescription", "توضیحات متاتگ سئو", "textarea")}
                    isLoading={!!isGeneratingField["metaDescription"]}
                  />
                </div>
                <Textarea
                  value={metaDescription}
                  onChange={(e) => setMetaDescription(e.target.value)}
                  placeholder={excerpt || "توضیحات متاتگ برای گوگل..."}
                  className="text-xs"
                  rows={2}
                />
              </div>
            </CardContent>
          </Card>
        </div>
      </div>

      {/* Blog Content Live Preview Modal (MDXRenderer) */}
      <Dialog open={isPreviewOpen} onOpenChange={setIsPreviewOpen}>
        <DialogContent className="sm:max-w-4xl max-h-[85vh] flex flex-col p-0 overflow-hidden bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 rounded-2xl shadow-2xl z-50">
          <DialogHeader className="px-6 py-4 border-b border-neutral-100 dark:border-neutral-800 bg-neutral-50/50 dark:bg-neutral-900/50 flex flex-row items-center justify-between">
            <div className="space-y-1 text-right">
              <DialogTitle className="text-base font-bold flex items-center gap-2">
                <Eye className="h-4 w-4 text-primary" />
                <span>پیش‌نمایش مقاله: {title || "بدون عنوان"}</span>
              </DialogTitle>
              <DialogDescription className="text-xs text-muted-foreground">
                نمایش واقعی محتوا بر اساس رندر نهایی سایت (همراه با فلوچارت، فرمول‌های ریاضی و کادرها)
              </DialogDescription>
            </div>
          </DialogHeader>
          <div className="flex-1 min-h-0 overflow-y-auto p-6 text-right" dir="rtl">
            {content?.trim() ? (
              <div className="prose prose-slate dark:prose-invert max-w-none text-slate-800 dark:text-slate-200 leading-relaxed min-w-0 break-words">
                <MDXRenderer content={content} />
              </div>
            ) : (
              <div className="flex flex-col items-center justify-center h-48 text-muted-foreground text-xs gap-2">
                <Eye className="h-8 w-8 text-neutral-300 dark:text-neutral-700" />
                <span>هنوز محتوایی برای پیش‌نمایش وارد نشده است.</span>
              </div>
            )}
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
