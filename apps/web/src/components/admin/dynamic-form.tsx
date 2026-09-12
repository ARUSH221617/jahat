"use client";

import React, { useState, useEffect, useRef } from "react";
import { toast } from "sonner";
import {
  Plus,
  Sparkles,
  Wand2,
  Loader2,
  Image as ImageIcon,
  Video as VideoIcon,
  Trash2,
  Upload,
  Layers,
  Palette,
  Type,
  FileText,
  Eye,
  Check,
  Award
} from "lucide-react";
import ImageUpload from "@/components/ui/admin/image-upload";
import FileUpload from "@/components/ui/admin/file-upload";
import { InstructorSelect } from "@/components/ui/admin/instructor-select";
import { Button } from "@/components/ui/admin/button";
import { Combobox } from "@/components/ui/admin/combobox";
import { MediaPicker } from "@/components/admin/media-picker";
import { uploadFile } from "@/lib/upload-client";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/admin/popover";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
  DialogDescription,
  DialogFooter,
} from "@/components/ui/admin/dialog";
import { Badge } from "@/components/ui/admin/badge";
import { generateSlug } from "@/lib/utils";
import dynamic from "next/dynamic";
import MDXRenderer from "@/components/mdx/MDXRenderer";
import { Prism as SyntaxHighlighter } from "react-syntax-highlighter";
import {
  oneDark,
  oneLight,
} from "react-syntax-highlighter/dist/esm/styles/prism";

// Dynamically import Editor to avoid SSR issues
const Editor = dynamic(() => import("@/components/ui/admin/editor"), { ssr: false });

export interface FieldDefinition {
  name: string;
  label: string;
  type:
  | "text"
  | "number"
  | "textarea"
  | "editor"
  | "select"
  | "combobox"
  | "image"
  | "video"
  | "file"
  | "instructor"
  | "switch"
  | "slug"
  | "relation"
  | "relation-badges"
  | "date"
  | "gallery"
  | "features"
  | "syllabus"
  | "comments-selector";
  placeholder?: string;
  sourceField?: string;
  gridCols?: 1 | 2;
  options?: { label: string; value: string }[];
  relationOptionsFetchUrl?: string; // Optional fetch URL to dynamically load options
  inlineCreation?: {
    title: string;
    placeholderName: string;
    apiEndpoint: string;
  };
  /** Show this field only when the predicate returns true. Evaluated against current form data. */
  visibleWhen?: (formData: Record<string, any>) => boolean;
  /** Whether this field is disabled (read-only) */
  disabled?: boolean;
  /** Optional initial default value for the field when creating a new record */
  defaultValue?: any;
}

interface DynamicFormProps {
  title: string;
  icon?: React.ComponentType<any>;
  fields: FieldDefinition[];
  initialData: any | null;
  apiEndpoint: string;
  method?: "POST" | "PUT" | "PATCH";
  onSuccess: () => void;
  onCancel: () => void;
  transformData?: (data: any) => any;
  appendIdToUrl?: boolean;
}

export function DynamicForm({
  title,
  icon: Icon,
  fields,
  initialData,
  apiEndpoint,
  method,
  onSuccess,
  onCancel,
  transformData,
  appendIdToUrl = false,
}: DynamicFormProps) {
  const [formData, setFormData] = useState<Record<string, any>>({});
  const [formErrors, setFormErrors] = useState<Record<string, string>>({});
  const [slugManuallyEdited, setSlugManuallyEdited] = useState<
    Record<string, boolean>
  >({});
  const [loading, setLoading] = useState(false);
  const [globalCurrency, setGlobalCurrency] = useState("IRR");

  // Store relation options and load them
  const [dynamicOptions, setDynamicOptions] = useState<
    Record<string, { label: string; value: string }[]>
  >({});
  const [instructors, setInstructors] = useState<any[]>([]);

  // Inline creation states per field
  const [inlineCreateName, setInlineCreateName] = useState<
    Record<string, string>
  >({});
  const [inlineCreateSlug, setInlineCreateSlug] = useState<
    Record<string, string>
  >({});
  const [isCreatingInline, setIsCreatingInline] = useState<
    Record<string, boolean>
  >({});

  // AI Fill States
  const [isFormAiOpen, setIsFormAiOpen] = useState(false);
  const [formAiPrompt, setFormAiPrompt] = useState("");
  const [isGeneratingForm, setIsGeneratingForm] = useState(false);
  const [courseComments, setCourseComments] = useState<any[]>([]);
  const [adminCommentsLoading, setAdminCommentsLoading] = useState(false);
  const [commentSearch, setCommentSearch] = useState("");
  const [commentPage, setCommentPage] = useState(1);
  const [isCommentsDialogOpen, setIsCommentsDialogOpen] = useState(false);
  const [formAiMode, setFormAiMode] = useState<"prompt" | "preview">("prompt");
  const [generatedJsonStr, setGeneratedJsonStr] = useState("");
  const [formRevision, setFormRevision] = useState(0);
  const [previewTab, setPreviewTab] = useState<"edit" | "preview">("preview");
  const [previewField, setPreviewField] = useState<{
    label: string;
    content: string;
  } | null>(null);

  const [fieldAiPrompt, setFieldAiPrompt] = useState<Record<string, string>>(
    {},
  );
  const [isGeneratingField, setIsGeneratingField] = useState<
    Record<string, boolean>
  >({});
  const [isGeneratingImage, setIsGeneratingImage] = useState<
    Record<string, boolean>
  >({});

  const isImagePrompt = (val: any) => {
    if (typeof val !== "string" || !val) return false;
    return !val.startsWith("http") && !val.startsWith("/");
  };

  const handleGenerateImageFromPrompt = async (
    fieldName: string,
    promptText: string,
  ) => {
    setIsGeneratingImage((prev) => ({ ...prev, [fieldName]: true }));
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
        setFormData((prev) => ({
          ...prev,
          [fieldName]: result.url,
        }));
        toast.success("تصویر با موفقیت ایجاد شد!");
      } else {
        toast.error(result.error || "خطا در ایجاد تصویر");
      }
    } catch (err: any) {
      console.error("Image generation error:", err);
      toast.error("خطا در تولید تصویر");
    } finally {
      setIsGeneratingImage((prev) => ({ ...prev, [fieldName]: false }));
    }
  };

  const handleFormAiFill = async () => {
    if (!formAiPrompt.trim()) return;
    setIsGeneratingForm(true);
    try {
      const res = await fetch("/api/admin/ai-fill", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          type: "form",
          formTitle: title,
          fields: fields.map((f) => ({
            name: f.name,
            label: f.label,
            type: f.type,
            options:
              f.options ||
              dynamicOptions[f.name] ||
              (f.type === "instructor"
                ? instructors.map((i) => ({
                  label: i.name || i.email,
                  value: i.id,
                }))
                : undefined),
          })),
          prompt: formAiPrompt,
          currentValues: formData,
        }),
      });
      if (!res.ok) {
        throw new Error(await res.text());
      }
      const result = await res.json();
      if (result.success && result.data) {
        // Use a custom replacer to prevent escaping Persian/non-ASCII characters
        const formattedJson = JSON.stringify(
          result.data,
          (key, value) => {
            return value;
          },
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
      toast.error("خطا در تولید اطلاعات فرم");
    } finally {
      setIsGeneratingForm(false);
    }
  };

  const handleApplyGeneratedJson = () => {
    try {
      const parsedData = JSON.parse(generatedJsonStr);
      setFormData((prev) => ({
        ...prev,
        ...parsedData,
      }));
      setFormRevision((prev) => prev + 1); // Force re-mount of MDXEditor
      toast.success("فیلدهای فرم با موفقیت تکمیل شدند!");
      setIsFormAiOpen(false);
      setFormAiPrompt("");
      setFormAiMode("prompt");
    } catch (err) {
      toast.error("فرمت JSON نامعتبر است. لطفاً قبل از اعمال آن را اصلاح کنید.");
    }
  };

  const handleFieldAiFill = async (field: FieldDefinition) => {
    const prompt = fieldAiPrompt[field.name] || "";
    setIsGeneratingField((prev) => ({ ...prev, [field.name]: true }));
    try {
      if (field.type === "image") {
        let finalPrompt = prompt;
        if (!finalPrompt.trim()) {
          const res = await fetch("/api/admin/ai-fill", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              type: "field",
              formTitle: title,
              fieldName: field.name,
              fieldLabel: field.label,
              fieldType: field.type,
              prompt:
                "Generate a detailed English prompt for text-to-image AI, describing a suitable image for this record",
              currentValues: formData,
            }),
          });
          const result = await res.json();
          if (result.success && result.value) {
            finalPrompt = result.value;
          } else {
            throw new Error(result.error || "خطا در تولید پرامپت تصویر");
          }
        }

        toast.info("در حال تولید تصویر با هوش مصنوعی...");
        const imgRes = await fetch("/api/admin/generate-image", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ prompt: finalPrompt }),
        });
        const imgResult = await imgRes.json();
        if (imgResult.success && imgResult.url) {
          setFormData((prev) => ({ ...prev, [field.name]: imgResult.url }));
          toast.success("تصویر با موفقیت ایجاد شد!");
        } else {
          setFormData((prev) => ({ ...prev, [field.name]: finalPrompt }));
          toast.warning(
            "تولید تصویر با مشکل مواجه شد، متن پرامپت ذخیره شد.",
          );
        }
      } else {
        const res = await fetch("/api/admin/ai-fill", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            type: "field",
            formTitle: title,
            fieldName: field.name,
            fieldLabel: field.label,
            fieldType: field.type,
            prompt: prompt,
            currentValues: formData,
          }),
        });
        if (!res.ok) {
          throw new Error(await res.text());
        }
        const result = await res.json();
        if (result.success && result.value !== undefined) {
          setFormData((prev) => ({
            ...prev,
            [field.name]: result.value,
          }));
          setFormRevision((prev) => prev + 1); // Force re-mount of MDXEditor
          toast.success(`${field.label} تکمیل شد!`);
          setFieldAiPrompt((prev) => ({ ...prev, [field.name]: "" }));
        } else {
          toast.error(result.error || `خطا در تکمیل ${field.label}`);
        }
      }
    } catch (err: any) {
      console.error("Field AI Error:", err);
      toast.error(`خطا در تولید ${field.label}`);
    } finally {
      setIsGeneratingField((prev) => ({ ...prev, [field.name]: false }));
    }
  };

  // Initialize form data
  useEffect(() => {
    const defaultData: Record<string, any> = {};
    const manualSlugs: Record<string, boolean> = {};

    fields.forEach((field) => {
      if (field.defaultValue !== undefined) {
        defaultData[field.name] = field.defaultValue;
      } else if (field.type === "switch") {
        defaultData[field.name] = false;
      } else if (field.type === "number") {
        defaultData[field.name] = "";
      } else if (field.type === "relation-badges") {
        defaultData[field.name] = [];
      } else {
        defaultData[field.name] = "";
      }
    });

    if (initialData) {
      const isIrt = (initialData.currency || globalCurrency) === "IRT";
      fields.forEach((field) => {
        let val = initialData[field.name];
        if (field.type === "instructor" && initialData.instructor?.id) {
          val = initialData.instructor.id;
        } else if (field.type === "relation") {
          val = initialData[field.name] || (initialData[field.name.replace(/Id$/, "")]?.id ?? "");
        } else if (field.type === "relation-badges") {
          val =
            initialData[field.name] ||
            (initialData.categories
              ? initialData.categories.map((c: any) => c.id)
              : []);
        } else if (field.type === "date" && val) {
          const d = new Date(val);
          val = d.toISOString().split("T")[0];
        } else if (
          field.type === "number" &&
          val !== undefined &&
          val !== null
        ) {
          // If this is a price field and current currency is IRT (Toman), convert IRR -> IRT for display
          if ((field.name === "price" || field.name === "discountPrice") && isIrt && !isNaN(Number(val)) && Number(val) > 0) {
            val = (Number(val) / 10).toString();
          } else {
            val = val.toString();
          }
        } else if (field.type === "switch") {
          val = !!val;
        }

        defaultData[field.name] =
          val !== undefined && val !== null
            ? val
            : field.defaultValue !== undefined
              ? field.defaultValue
              : field.type === "relation-badges"
                ? []
                : "";
        if (field.type === "slug" && val) {
          manualSlugs[field.name] = true;
        }
      });
    }

    setFormData(defaultData);
    setSlugManuallyEdited(manualSlugs);
  }, [initialData, fields, globalCurrency]);

  // Fetch comments if comments-selector is in the fields
  useEffect(() => {
    if (initialData?.id) {
      const hasCommentsSelector = fields.some((f) => f.type === "comments-selector");
      if (hasCommentsSelector) {
        const loadComments = async () => {
          try {
            setAdminCommentsLoading(true);
            const res = await fetch(`/api/comments?type=course&connectId=${initialData.id}`);
            if (res.ok) {
              const data = await res.json();
              if (Array.isArray(data)) {
                setCourseComments(data);
              }
            }
          } catch (err) {
            console.error("Error fetching comments for admin selector:", err);
          } finally {
            setAdminCommentsLoading(false);
          }
        };
        loadComments();
      }
    }
  }, [initialData, fields]);

  // Fetch settings, instructors, and dynamic options
  useEffect(() => {
    if (initialData?.currency) {
      setGlobalCurrency(initialData.currency);
    }

    const fetchSettings = async () => {
      try {
        const response = await fetch("/api/settings");
        if (response.ok) {
          const data = await response.json();
          if (data.currency) {
            setGlobalCurrency(data.currency);
          }
        }
      } catch (error) {
        console.error("Error fetching settings:", error);
      }
    };

    const fetchInstructors = async () => {
      try {
        const response = await fetch("/api/admin/users?all=true");
        if (response.ok) {
          const data = await response.json();
          setInstructors(data.users || []);
        }
      } catch (error) {
        console.error("Error fetching instructors:", error);
      }
    };

    fetchSettings();
    if (fields.some((f) => f.type === "instructor")) {
      fetchInstructors();
    }

    // Fetch dynamic select options if defined
    fields.forEach(async (field) => {
      if (field.relationOptionsFetchUrl) {
        try {
          const response = await fetch(field.relationOptionsFetchUrl);
          if (response.ok) {
            const rawData = await response.json();
            const items = Array.isArray(rawData)
              ? rawData
              : Array.isArray(rawData.grades)
                ? rawData.grades
                : Array.isArray(rawData.courseGrades)
                  ? rawData.courseGrades
                  : Array.isArray(rawData.categories)
                    ? rawData.categories
                    : Array.isArray(rawData.data)
                      ? rawData.data
                      : Array.isArray(rawData.users)
                        ? rawData.users
                        : Array.isArray(rawData.items)
                          ? rawData.items
                          : [];
            const options = items.map((item: any) => ({
              label: item.name || item.title || item.code,
              value: item.id,
            }));
            setDynamicOptions((prev) => ({ ...prev, [field.name]: options }));
          }
        } catch (error) {
          console.error(`Error fetching options for ${field.name}:`, error);
        }
      }
    });
  }, [fields, initialData]);

  const handleCreateInlineRelation = async (
    fieldName: string,
    apiEndpoint: string,
    isBadgeRelation = false
  ) => {
    const name = inlineCreateName[fieldName] || "";
    const slug = inlineCreateSlug[fieldName] || "";
    if (!name.trim()) return;

    setIsCreatingInline((prev) => ({ ...prev, [fieldName]: true }));
    try {
      const res = await fetch(apiEndpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name, slug }),
      });
      if (res.ok) {
        const newItem = await res.json();
        toast.success("با موفقیت ایجاد شد");

        const option = {
          label: newItem.name || newItem.title,
          value: newItem.id,
        };
        setDynamicOptions((prev) => ({
          ...prev,
          [fieldName]: [...(prev[fieldName] || []), option],
        }));

        if (isBadgeRelation) {
          setFormData((prev) => {
            const currentVals = Array.isArray(prev[fieldName]) ? prev[fieldName] : [];
            return {
              ...prev,
              [fieldName]: [...currentVals, newItem.id],
            };
          });
        } else {
          setFormData((prev) => ({ ...prev, [fieldName]: newItem.id }));
        }
        setInlineCreateName((prev) => ({ ...prev, [fieldName]: "" }));
        setInlineCreateSlug((prev) => ({ ...prev, [fieldName]: "" }));
      } else {
        toast.error("خطا در ایجاد مورد جدید");
      }
    } catch (e) {
      toast.error("خطا در برقراری ارتباط");
    } finally {
      setIsCreatingInline((prev) => ({ ...prev, [fieldName]: false }));
    }
  };

  const validateForm = () => {
    const errors: Record<string, string> = {};

    fields.forEach((field) => {
      // Check required fields
      const isRequired =
        field.name === "title" ||
        field.name === "description" ||
        field.name === "instructorId" ||
        field.name === "categoryId";

      const val = formData[field.name];

      if (isRequired && (!val || (typeof val === "string" && !val.trim()))) {
        errors[field.name] = `وارد کردن ${field.label} الزامی است`;
      }

      if (field.type === "number" && val && isNaN(parseFloat(val))) {
        errors[field.name] = `${field.label} باید یک عدد معتبر باشد`;
      }
    });

    setFormErrors(errors);
    return Object.keys(errors).length === 0;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!validateForm()) return;

    setLoading(true);
    try {
      const defaultMethod = initialData ? "PUT" : "POST";
      const finalMethod = method || defaultMethod;
      const finalUrl =
        initialData && (finalMethod !== "PUT" || appendIdToUrl)
          ? `${apiEndpoint}/${initialData.id}`
          : apiEndpoint;

      let payload: Record<string, any> = { ...formData };
      if (initialData) {
        payload.id = initialData.id;
      }

      // Convert numbers & handle price currency conversion (IRT -> IRR for database storage)
      const isIrt = globalCurrency === "IRT";
      fields.forEach((field) => {
        if (field.type === "number" && payload[field.name] !== undefined) {
          const parsed = parseFloat(payload[field.name]);
          if ((field.name === "price" || field.name === "discountPrice") && isIrt) {
            payload[field.name] = isNaN(parsed) ? 0 : Math.round(parsed * 10);
          } else {
            payload[field.name] = isNaN(parsed) ? 0 : parsed;
          }
        }
      });

      if (transformData) {
        payload = transformData(payload);
      }

      const response = await fetch(finalUrl, {
        method: finalMethod,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      let result: any = null;
      const contentType = response.headers.get("content-type");
      if (contentType && contentType.includes("application/json")) {
        result = await response.json();
      }

      if (response.ok) {
        if (result && result.pendingAction) {
          toast.success("درخواست شما ثبت شد و در انتظار تایید مدیریت است.");
        } else {
          toast.success("اطلاعات با موفقیت ذخیره شد");
        }
        onSuccess();
      } else {
        toast.error(result?.error || result?.message || `خطا در ذخیره‌سازی اطلاعات (وضعیت: ${response.status})`);
      }
    } catch (error) {
      console.error("Error submitting dynamic form:", error);
      toast.error("خطایی رخ داد");
    } finally {
      setLoading(false);
    }
  };

  const handleNumberChange = (fieldName: string, val: string) => {
    if (fieldName === "price") {
      const p = parseFloat(val);
      const d = parseFloat(formData.discountPercent);
      if (val === "" || isNaN(p) || p <= 0) {
        setFormData((prev) => ({ ...prev, price: val, discountPrice: "" }));
      } else if (!isNaN(d) && d > 0 && d <= 100) {
        const dp = Math.round(p * (1 - d / 100));
        setFormData((prev) => ({ ...prev, price: val, discountPrice: dp.toString() }));
      } else {
        setFormData((prev) => ({ ...prev, price: val }));
      }
    } else if (fieldName === "discountPercent") {
      const d = parseFloat(val);
      const p = parseFloat(formData.price) || 0;
      if (val === "" || isNaN(d) || d <= 0) {
        setFormData((prev) => ({ ...prev, discountPercent: val, discountPrice: "" }));
      } else if (p > 0 && d <= 100) {
        const dp = Math.round(p * (1 - d / 100));
        setFormData((prev) => ({ ...prev, discountPercent: val, discountPrice: dp.toString() }));
      } else {
        setFormData((prev) => ({ ...prev, discountPercent: val }));
      }
    } else if (fieldName === "discountPrice") {
      const dp = parseFloat(val);
      const p = parseFloat(formData.price) || 0;
      if (val === "" || isNaN(dp) || dp <= 0) {
        setFormData((prev) => ({ ...prev, discountPrice: val, discountPercent: "" }));
      } else if (p > 0 && dp < p) {
        const d = Math.round(((p - dp) / p) * 100);
        setFormData((prev) => ({ ...prev, discountPrice: val, discountPercent: d.toString() }));
      } else {
        setFormData((prev) => ({ ...prev, discountPrice: val }));
      }
    } else {
      setFormData((prev) => ({ ...prev, [fieldName]: val }));
    }
  };

  const renderPriceHint = (val: string, fieldName: string) => {
    if (!val || isNaN(parseFloat(val))) return null;
    const num = parseFloat(val);
    if (num <= 0) return null;

    const isIrt = globalCurrency === "IRT";
    const prefix = fieldName === "discountPrice" ? "مبلغ نهایی با تخفیف:" : "مبلغ:";

    if (isIrt) {
      const rialVal = Math.round(num * 10);
      return (
        <p className="text-xs text-muted-foreground mt-1.5 flex items-center gap-1">
          <span>{prefix}</span>
          <span className="font-bold text-foreground">{num.toLocaleString("fa-IR")} تومان</span>
          <span className="text-muted-foreground/70">(معادل {rialVal.toLocaleString("fa-IR")} ریال)</span>
        </p>
      );
    } else {
      const tomanVal = Math.floor(num / 10);
      return (
        <p className="text-xs text-muted-foreground mt-1.5 flex items-center gap-1">
          <span>{prefix}</span>
          <span className="font-bold text-foreground">{num.toLocaleString("fa-IR")} ریال</span>
          <span className="text-muted-foreground/70">(معادل {tomanVal.toLocaleString("fa-IR")} تومان)</span>
        </p>
      );
    }
  };

  // Render individual field inputs
  const renderField = (field: FieldDefinition) => {
    const error = formErrors[field.name];
    const value = formData[field.name] || "";

    switch (field.type) {
      case "text":
        return (
          <input
            type="text"
            value={value}
            onChange={(e) =>
              setFormData({ ...formData, [field.name]: e.target.value })
            }
            className={`w-full px-4 py-3 border rounded-[16px] bg-card text-foreground focus-visible:outline-none focus:ring-2 focus:ring-[#0381fe]/30 transition ${error ? "border-[#ff647c]" : "border-border/80"}`}
            placeholder={
              field.placeholder || `ورود ${field.label}`
            }
          />
        );

      case "date":
        return (
          <input
            type="date"
            value={value}
            onChange={(e) =>
              setFormData({ ...formData, [field.name]: e.target.value })
            }
            className={`w-full px-4 py-3 border rounded-[16px] bg-card text-foreground focus-visible:outline-none focus:ring-2 focus:ring-[#0381fe]/30 transition ${error ? "border-[#ff647c]" : "border-border/80"}`}
          />
        );

      case "slug":
        return (
          <div>
            <input
              type="text"
              value={value}
              onChange={(e) => {
                const val = e.target.value;
                setSlugManuallyEdited({
                  ...slugManuallyEdited,
                  [field.name]: !!val,
                });
                setFormData({ ...formData, [field.name]: val });
              }}
              className="w-full px-4 py-3 border border-border/80 bg-card rounded-[16px] font-mono text-sm focus-visible:outline-none focus:ring-2 focus:ring-[#0381fe]/30 transition"
              placeholder={field.placeholder || "url-slug"}
              dir="ltr"
            />
          </div>
        );

      case "number":
        return (
          <div>
            <input
              type="number"
              value={value}
              onChange={(e) => handleNumberChange(field.name, e.target.value)}
              className={`w-full px-4 py-3 border rounded-[16px] bg-card text-foreground focus-visible:outline-none focus:ring-2 focus:ring-[#0381fe]/30 transition ${error ? "border-[#ff647c]" : "border-border/80"}`}
              placeholder={field.placeholder || "0"}
              min="0"
              step="any"
              disabled={field.disabled}
            />
            {(field.name === "price" || field.name === "discountPrice") &&
              renderPriceHint(value, field.name)}
          </div>
        );

      case "textarea":
        return (
          <textarea
            value={value}
            onChange={(e) =>
              setFormData({ ...formData, [field.name]: e.target.value })
            }
            className={`w-full px-4 py-3 border rounded-[16px] bg-card min-h-28 text-foreground focus-visible:outline-none focus:ring-2 focus:ring-[#0381fe]/30 transition ${error ? "border-[#ff647c]" : "border-border/80"}`}
            placeholder={
              field.placeholder || `ورود ${field.label}`
            }
          />
        );

      case "editor":
        return (
          <Editor
            key={`${field.name}-${formRevision}`}
            value={value}
            onChange={(val) => setFormData({ ...formData, [field.name]: val })}
          />
        );

      case "image":
        const isPrompt = isImagePrompt(value);
        if (isPrompt) {
          return (
            <div className="border border-dashed border-primary/40 bg-primary/5 rounded-lg p-4 space-y-3">
              <div className="flex items-start gap-2">
                <Wand2 className="h-5 w-5 text-primary mt-0.5 shrink-0" />
                <div className="flex-1 min-w-0">
                  <span className="text-xs font-semibold text-primary block mb-1">
                    پرامپت هوش مصنوعی آماده است
                  </span>
                  <p className="text-sm text-foreground/80 font-mono italic wrap-break-word">
                    {value}
                  </p>
                </div>
              </div>
              <div className="flex gap-2">
                <Button
                  type="button"
                  size="sm"
                  onClick={() =>
                    handleGenerateImageFromPrompt(field.name, value)
                  }
                  disabled={isGeneratingImage[field.name]}
                >
                  {isGeneratingImage[field.name] ? (
                    <>
                      <Loader2 className="h-3.5 w-3.5 animate-spin mr-1.5" />
                      در حال تولید تصویر...
                    </>
                  ) : (
                    "تولید تصویر"
                  )}
                </Button>
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={() => setFormData({ ...formData, [field.name]: "" })}
                >
                  پاک کردن
                </Button>
              </div>
            </div>
          );
        }
        return (
          <ImageUpload
            value={value}
            onChange={(url) => setFormData({ ...formData, [field.name]: url })}
          />
        );

      case "video":
        return (
          <VideoFieldInput
            value={value}
            onChange={(url) => setFormData({ ...formData, [field.name]: url })}
          />
        );

      case "file":
        if (field.name === "videoUrl") {
          return (
            <VideoFieldInput
              value={value}
              onChange={(url) => setFormData({ ...formData, [field.name]: url })}
            />
          );
        }
        return (
          <FileUpload
            value={value}
            onChange={(url) => setFormData({ ...formData, [field.name]: url })}
            accept={field.name === "pdfUrl" ? "application/pdf" : undefined}
            onPageCount={
              field.name === "pdfUrl"
                ? (count) => setFormData((prev) => ({ ...prev, pages: count ?? "" }))
                : undefined
            }
          />
        );

      case "instructor":
        return (
          <InstructorSelect
            value={value}
            onChange={(val) => setFormData({ ...formData, [field.name]: val })}
            instructors={instructors}
            error={error}
            initialLabel={initialData?.instructor?.name}
          />
        );

      case "select":
        const selectOptions = field.options || dynamicOptions[field.name] || [];
        return (
          <select
            value={value}
            onChange={(e) =>
              setFormData({ ...formData, [field.name]: e.target.value })
            }
            className="w-full px-4 py-3 border border-border/80 bg-card rounded-[16px] text-foreground focus-visible:outline-none focus:ring-2 focus:ring-[#0381fe]/30 transition"
          >
            <option value="">انتخاب گزینه...</option>
            {selectOptions.map((opt) => (
              <option key={opt.value} value={opt.value}>
                {opt.label}
              </option>
            ))}
          </select>
        );

      case "combobox":
        const comboboxOptions = field.options || dynamicOptions[field.name] || [];
        return (
          <Combobox
            options={comboboxOptions}
            value={value}
            onChange={(val) =>
              setFormData({ ...formData, [field.name]: val })
            }
            placeholder={field.placeholder || "انتخاب گزینه..."}
          />
        );

      case "switch":
        return (
          <div className="flex items-center gap-2 py-2">
            <input
              type="checkbox"
              checked={!!value}
              onChange={(e) =>
                setFormData({ ...formData, [field.name]: e.target.checked })
              }
              className="h-4 w-4 rounded border-border"
              id={field.name}
            />
            <label htmlFor={field.name} className="text-sm font-medium">
              {field.placeholder || "فعال‌سازی این گزینه"}
            </label>
          </div>
        );

      case "relation":
        const relationOpts = dynamicOptions[field.name] || [];
        const isCreating = isCreatingInline[field.name] || false;

        return (
          <div className="flex items-center gap-1.5">
            <div className="flex-1">
              <Combobox
                options={relationOpts}
                value={value}
                onChange={(val) =>
                  setFormData({ ...formData, [field.name]: val })
                }
                placeholder={field.placeholder || "انتخاب گزینه..."}
              />
            </div>
            {field.inlineCreation && (
              <Popover>
                <PopoverTrigger asChild>
                  <Button type="button" variant="outline" size="icon" className="shrink-0">
                    <Plus className="h-4 w-4" />
                  </Button>
                </PopoverTrigger>
                <PopoverContent className="w-[calc(100vw-2rem)] sm:w-64 max-w-sm p-3 space-y-2" align="end">
                  <label className="text-xs font-semibold">
                    ایجاد {field.inlineCreation.title} جدید
                  </label>
                  <input
                    type="text"
                    className="w-full p-1.5 text-sm border rounded bg-background"
                    value={inlineCreateName[field.name] || ""}
                    onChange={(e) => {
                      const val = e.target.value;
                      setInlineCreateName((prev) => ({
                        ...prev,
                        [field.name]: val,
                      }));
                      setInlineCreateSlug((prev) => ({
                        ...prev,
                        [field.name]: val
                          .toLowerCase()
                          .replace(/[^a-z0-9\u0600-\u06FF]+/gi, "-")
                          .replace(/^-+|-+$/g, ""),
                      }));
                    }}
                    placeholder={field.inlineCreation.placeholderName}
                  />
                  <input
                    type="text"
                    className="w-full p-1.5 text-xs border rounded bg-background font-mono"
                    value={inlineCreateSlug[field.name] || ""}
                    onChange={(e) =>
                      setInlineCreateSlug((prev) => ({
                        ...prev,
                        [field.name]: e.target.value,
                      }))
                    }
                    placeholder="پیوند یکتا (slug)"
                    dir="ltr"
                  />
                  <Button
                    type="button"
                    className="w-full text-xs h-7"
                    size="sm"
                    onClick={() =>
                      handleCreateInlineRelation(
                        field.name,
                        field.inlineCreation!.apiEndpoint,
                      )
                    }
                    loading={isCreating}
                    loadingText="در حال ایجاد..."
                  >
                    ایجاد
                  </Button>
                </PopoverContent>
              </Popover>
            )}
          </div>
        );

      case "relation-badges":
        const badgeOptions = dynamicOptions[field.name] || [];
        const selectedValues = Array.isArray(value) ? value : [];
        const isCreatingBadge = isCreatingInline[field.name] || false;

        // Combobox tag selector
        const unselectedOptions = badgeOptions.filter((opt) => !selectedValues.includes(opt.value));
        const selectedBadges = badgeOptions.filter((opt) => selectedValues.includes(opt.value));

        return (
          <div className="space-y-3">
            <div className="flex items-center gap-2">
              <div className="flex-1">
                <Combobox
                  options={unselectedOptions}
                  value=""
                  onChange={(val) => {
                    if (val && !selectedValues.includes(val)) {
                      setFormData({ ...formData, [field.name]: [...selectedValues, val] });
                    }
                  }}
                  placeholder={`انتخاب ${field.label} جهت افزودن...`}
                  searchPlaceholder="جستجوی گزینه‌ها..."
                />
              </div>
              {field.inlineCreation && (
                <Popover>
                  <PopoverTrigger asChild>
                    <Button type="button" variant="outline" size="icon" className="shrink-0">
                      <Plus className="h-4 w-4" />
                    </Button>
                  </PopoverTrigger>
                  <PopoverContent className="w-[calc(100vw-2rem)] sm:w-64 max-w-sm p-3 space-y-2" align="end">
                    <label className="text-xs font-semibold">
                      ایجاد {field.inlineCreation.title} جدید
                    </label>
                    <input
                      type="text"
                      className="w-full p-1.5 text-sm border rounded bg-background"
                      value={inlineCreateName[field.name] || ""}
                      onChange={(e) => {
                        const val = e.target.value;
                        setInlineCreateName((prev) => ({
                          ...prev,
                          [field.name]: val,
                        }));
                        setInlineCreateSlug((prev) => ({
                          ...prev,
                          [field.name]: val
                            .toLowerCase()
                            .replace(/[^a-z0-9\u0600-\u06FF]+/gi, "-")
                            .replace(/^-+|-+$/g, ""),
                        }));
                      }}
                      placeholder={field.inlineCreation.placeholderName}
                    />
                    <input
                      type="text"
                      className="w-full p-1.5 text-xs border rounded bg-background font-mono"
                      value={inlineCreateSlug[field.name] || ""}
                      onChange={(e) =>
                        setInlineCreateSlug((prev) => ({
                          ...prev,
                          [field.name]: e.target.value,
                        }))
                      }
                      placeholder="پیوند یکتا (slug)"
                      dir="ltr"
                    />
                    <Button
                      type="button"
                      className="w-full text-xs h-7"
                      size="sm"
                      onClick={() =>
                        handleCreateInlineRelation(
                          field.name,
                          field.inlineCreation!.apiEndpoint,
                          true
                        )
                      }
                      loading={isCreatingBadge}
                      loadingText="در حال ایجاد..."
                    >
                      ایجاد
                    </Button>
                  </PopoverContent>
                </Popover>
              )}
            </div>

            {/* Render selected items as removable badges */}
            <div className="flex flex-wrap gap-1.5 min-h-[32px] p-2 border rounded-lg bg-muted/20 items-center">
              {selectedBadges.length > 0 ? (
                selectedBadges.map((opt) => (
                  <Badge
                    key={opt.value}
                    variant="secondary"
                    className="flex items-center gap-1.5 px-2.5 py-1 text-xs"
                  >
                    <span>{opt.label}</span>
                    <button
                      type="button"
                      className="hover:text-destructive text-muted-foreground ml-1"
                      onClick={() => {
                        const newVals = selectedValues.filter((v: any) => v !== opt.value);
                        setFormData({ ...formData, [field.name]: newVals });
                      }}
                    >
                      ✕
                    </button>
                  </Badge>
                ))
              ) : (
                <span className="text-xs text-muted-foreground italic px-1">
                  هیچ موردی انتخاب نشده است. از منوی بالا برای افزودن استفاده کنید.
                </span>
              )}
            </div>
          </div>
        );

      case "gallery":
        const galleryImages = Array.isArray(value) ? value : [];
        return (
          <GalleryFieldInput
            value={galleryImages}
            onChange={(newGallery) =>
              setFormData({ ...formData, [field.name]: newGallery })
            }
          />
        );

      case "features":
        const featuresList = Array.isArray(value) ? value : [];
        return (
          <FeaturesFieldInput
            value={featuresList}
            onChange={(newFeatures) =>
              setFormData({ ...formData, [field.name]: newFeatures })
            }
          />
        );

      case "syllabus":
        const chapters = Array.isArray(value) ? value : [];
        return (
          <div className="space-y-4">
            {chapters.map((ch: any, chIdx: number) => (
              <div key={chIdx} className="border p-4 rounded bg-accent/10 space-y-3">
                <div className="flex gap-2">
                  <input
                    type="text"
                    placeholder="عنوان فصل"
                    value={ch.title || ""}
                    onChange={(e) => {
                      const updated = [...chapters];
                      updated[chIdx] = { ...updated[chIdx], title: e.target.value };
                      setFormData({ ...formData, [field.name]: updated });
                    }}
                    className="flex-1 p-2 border rounded bg-background font-bold text-sm"
                  />
                  <Button
                    type="button"
                    variant="destructive"
                    size="sm"
                    onClick={() => {
                      const updated = [...chapters];
                      updated.splice(chIdx, 1);
                      setFormData({ ...formData, [field.name]: updated });
                    }}
                  >
                    حذف فصل
                  </Button>
                </div>
                <div className="pr-6 space-y-2 border-r border-muted">
                  {ch.lessons?.map((les: any, lesIdx: number) => (
                    <div key={lesIdx} className="flex gap-2 items-center">
                      <input
                        type="text"
                        placeholder="عنوان درس"
                        value={les.title || ""}
                        onChange={(e) => {
                          const updated = [...chapters];
                          const updatedLessons = [...(updated[chIdx].lessons || [])];
                          updatedLessons[lesIdx] = { ...updatedLessons[lesIdx], title: e.target.value };
                          updated[chIdx] = { ...updated[chIdx], lessons: updatedLessons };
                          setFormData({ ...formData, [field.name]: updated });
                        }}
                        className="flex-1 p-1.5 border rounded bg-background text-xs"
                      />
                      <input
                        type="number"
                        placeholder="دقیقه"
                        value={les.duration || 0}
                        onChange={(e) => {
                          const updated = [...chapters];
                          const updatedLessons = [...(updated[chIdx].lessons || [])];
                          updatedLessons[lesIdx] = { ...updatedLessons[lesIdx], duration: parseInt(e.target.value) || 0 };
                          updated[chIdx] = { ...updated[chIdx], lessons: updatedLessons };
                          setFormData({ ...formData, [field.name]: updated });
                        }}
                        className="w-16 p-1.5 border rounded bg-background text-xs"
                      />
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        className="h-8 w-8 p-0"
                        onClick={() => {
                          const updated = [...chapters];
                          const updatedLessons = [...(updated[chIdx].lessons || [])];
                          updatedLessons.splice(lesIdx, 1);
                          updated[chIdx] = { ...updated[chIdx], lessons: updatedLessons };
                          setFormData({ ...formData, [field.name]: updated });
                        }}
                      >
                        ✕
                      </Button>
                    </div>
                  ))}
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    className="text-xs h-7 px-2"
                    onClick={() => {
                      const updated = [...chapters];
                      const lessons = updated[chIdx].lessons || [];
                      updated[chIdx] = {
                        ...updated[chIdx],
                        lessons: [...lessons, { title: "", duration: 0 }],
                      };
                      setFormData({ ...formData, [field.name]: updated });
                    }}
                  >
                    + افزودن درس
                  </Button>
                </div>
              </div>
            ))}
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => {
                setFormData({
                  ...formData,
                  [field.name]: [...chapters, { title: "", lessons: [] }],
                });
              }}
            >
              + افزودن فصل جدید
            </Button>
          </div>
        );

      case "comments-selector":
        if (!initialData?.id) {
          return (
            <div className="rounded-lg border border-yellow-200 bg-yellow-50 p-4 text-sm text-yellow-800 text-right">
              برای انتخاب نظرات منتخب، ابتدا دوره را ایجاد و ذخیره کنید.
            </div>
          );
        }

        const selectedCommentsList = Array.isArray(value) ? value : [];

        if (adminCommentsLoading) {
          return <div className="text-sm text-muted-foreground text-right">در حال بارگذاری نظرات...</div>;
        }

        if (courseComments.length === 0) {
          return (
            <div className="rounded-lg border border-dashed p-6 text-center text-sm text-muted-foreground">
              هیچ نظری برای این دوره ثبت نشده است.
            </div>
          );
        }

        // Filtering & Pagination Logic
        const filteredComments = courseComments.filter((c: any) => {
          const searchLower = commentSearch.toLowerCase();
          const nameMatch = (c.user?.name || "").toLowerCase().includes(searchLower);
          const contentMatch = (c.content || "").toLowerCase().includes(searchLower);
          return nameMatch || contentMatch;
        });

        const PAGE_SIZE = 5;
        const totalPages = Math.ceil(filteredComments.length / PAGE_SIZE) || 1;
        const currentPage = Math.min(commentPage, totalPages);
        const paginatedComments = filteredComments.slice((currentPage - 1) * PAGE_SIZE, currentPage * PAGE_SIZE);

        return (
          <div className="space-y-4 text-right" dir="rtl">
            <div className="flex items-center justify-between p-4 border rounded-xl bg-accent/10">
              <span className="text-sm font-medium">
                تعداد نظرات منتخب: {selectedCommentsList.length.toLocaleString("fa-IR")} نظر
              </span>
              <Dialog open={isCommentsDialogOpen} onOpenChange={setIsCommentsDialogOpen}>
                <DialogTrigger asChild>
                  <Button type="button" variant="outline" size="sm">
                    مدیریت و انتخاب نظرات
                  </Button>
                </DialogTrigger>
                <DialogContent className="sm:max-w-xl max-w-[95vw] md:max-w-2xl text-right" dir="rtl">
                  <DialogHeader className="text-right">
                    <DialogTitle className="text-lg font-bold">
                      انتخاب نظرات منتخب (Testimonials)
                    </DialogTitle>
                    <DialogDescription className="text-right text-xs text-muted-foreground">
                      نظراتی که می‌خواهید در صفحه دوره نمایش داده شوند را انتخاب کنید:
                    </DialogDescription>
                  </DialogHeader>

                  <div className="space-y-4 my-3">
                    {/* Search input */}
                    <input
                      type="text"
                      value={commentSearch}
                      onChange={(e) => {
                        setCommentSearch(e.target.value);
                        setCommentPage(1); // Reset page on search
                      }}
                      placeholder="جستجو در نام کاربر یا متن نظر..."
                      className="w-full p-2.5 border border-border bg-background rounded-lg text-sm text-right"
                    />

                    {/* Comments list */}
                    {paginatedComments.length === 0 ? (
                      <div className="py-8 text-center text-sm text-muted-foreground border border-dashed rounded-lg">
                        هیچ نظری یافت نشد.
                      </div>
                    ) : (
                      <div className="grid grid-cols-1 gap-3 max-h-96 overflow-y-auto p-1">
                        {paginatedComments.map((comment: any) => {
                          const isSelected = selectedCommentsList.some((sc: any) => sc.id === comment.id);
                          return (
                            <div
                              key={comment.id}
                              onClick={() => {
                                let updated;
                                if (isSelected) {
                                  updated = selectedCommentsList.filter((sc: any) => sc.id !== comment.id);
                                } else {
                                  const newTestimonial = {
                                    id: comment.id,
                                    name: comment.user?.name || "کاربر سایت",
                                    role: comment.user?.role === "admin" ? "مدیر" : comment.user?.role === "student" ? "دانش آموز" : "کاربر",
                                    content: comment.content,
                                    avatar: comment.user?.avatar || null,
                                    createdAt: comment.createdAt,
                                    rating: comment.rating || 5
                                  };
                                  updated = [...selectedCommentsList, newTestimonial];
                                }
                                setFormData({ ...formData, [field.name]: updated });
                              }}
                              className={`flex items-start gap-3 p-3.5 border rounded-xl cursor-pointer transition-all hover:bg-accent/10 ${isSelected ? "border-primary bg-primary/5" : "border-border"
                                }`}
                            >
                              <input
                                type="checkbox"
                                checked={isSelected}
                                readOnly
                                className="mt-1 h-4 w-4 rounded border-gray-300 text-primary focus:ring-primary shrink-0"
                              />
                              <div className="flex-1 space-y-1 min-w-0">
                                <div className="flex items-center justify-between gap-2">
                                  <span className="font-bold text-sm text-foreground">
                                    {comment.user?.name || "کاربر سایت"}
                                  </span>
                                  <div className="flex items-center gap-1.5 font-sans">
                                    {comment.rating && (
                                      <span className="text-xs text-yellow-500 font-bold">
                                        {comment.rating} ★
                                      </span>
                                    )}
                                    <span className="text-[10px] text-muted-foreground">
                                      {new Date(comment.createdAt).toLocaleDateString("fa-IR")}
                                    </span>
                                  </div>
                                </div>
                                <p className="text-xs text-muted-foreground leading-relaxed wrap-break-word whitespace-pre-wrap">
                                  {comment.content}
                                </p>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    )}

                    {/* Pagination */}
                    {totalPages > 1 && (
                      <div className="flex items-center justify-between pt-2 border-t font-sans">
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          disabled={currentPage === 1}
                          onClick={() => setCommentPage((p) => Math.max(1, p - 1))}
                        >
                          صفحه قبل
                        </Button>
                        <span className="text-xs text-muted-foreground">
                          صفحه {currentPage.toLocaleString("fa-IR")} از {totalPages.toLocaleString("fa-IR")}
                        </span>
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          disabled={currentPage === totalPages}
                          onClick={() => setCommentPage((p) => Math.min(totalPages, p + 1))}
                        >
                          صفحه بعد
                        </Button>
                      </div>
                    )}
                  </div>

                  <DialogFooter className="sm:justify-start gap-2 pt-2 border-t">
                    <Button
                      type="button"
                      onClick={() => setIsCommentsDialogOpen(false)}
                      className="w-full sm:w-auto"
                    >
                      تایید و بستن
                    </Button>
                  </DialogFooter>
                </DialogContent>
              </Dialog>
            </div>
          </div>
        );

      default:
        return null;
    }
  };

  // Watch for slug fields to auto-populate from their source field
  useEffect(() => {
    fields.forEach((field) => {
      if (field.type === "slug" && field.sourceField) {
        const sourceVal = formData[field.sourceField];
        const isManual = slugManuallyEdited[field.name];
        const expectedSlug = sourceVal ? generateSlug(sourceVal) : "";
        const currentSlug = formData[field.name] || "";

        if (sourceVal && !isManual && currentSlug !== expectedSlug) {
          setFormData((prev) => ({
            ...prev,
            [field.name]: expectedSlug,
          }));
        }
      }
    });
  }, [formData, fields, slugManuallyEdited]);

  return (
    <div className="bg-card text-card-foreground rounded-[28px] border border-border/80 shadow-xs p-6 md:p-8 max-w-4xl mx-auto">
      <div className="flex items-center justify-between mb-6 border-b pb-4 gap-4">
        <div className="flex items-center gap-2">
          {Icon && <Icon className="h-6 w-6 text-primary" />}
          <h2 className="text-xl font-semibold">
            {initialData ? `ویرایش ${title}` : `افزودن ${title} جدید`}
          </h2>
        </div>

        {/* Form-wide AI Fill Dialog */}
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
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="flex items-center gap-1.5 border-primary/40 hover:border-primary text-primary bg-primary/5 hover:bg-primary/10 transition-all font-medium text-xs rounded-full px-4 py-2"
            >
              <Sparkles className="h-3.5 w-3.5" />
              ساخت با دستیار هوشمند
            </Button>
          </DialogTrigger>
          <DialogContent className="sm:max-w-xl max-w-[95vw] md:max-w-2xl">
            <DialogHeader>
              <DialogTitle className="flex items-center gap-2 text-lg">
                <Sparkles className="h-5 w-5 text-primary" />
                پرکردن مشخصات با دستیار هوشمند
              </DialogTitle>
              <DialogDescription>
                {formAiMode === "prompt"
                  ? `موضوع یا محتوایی را که می‌خواهید برای این ${title} ایجاد شود توضیح دهید. هوش مصنوعی تمام فیلدها را به طور خودکار به زبان فارسی تکمیل می‌کند.`
                  : "داده‌های JSON تولید شده را قبل از اعمال روی فرم بررسی و ویرایش کنید."}
              </DialogDescription>
            </DialogHeader>

            {formAiMode === "prompt" ? (
              <div className="space-y-4 py-2">
                <textarea
                  className="w-full p-3 border rounded bg-background min-h-28 text-sm"
                  placeholder={`مثلاً: یک ${title} درباره آموزش روتینگ در Next.js 15 برای مبتدیان، شامل مقادیر مناسب برای همه فیلدها`}
                  value={formAiPrompt}
                  onChange={(e) => setFormAiPrompt(e.target.value)}
                />
              </div>
            ) : (
              <div className="space-y-4 py-2">
                <div className="flex justify-between items-center mb-1">
                  <label className="text-xs font-semibold text-muted-foreground block">
                    تولید JSON
                  </label>
                  <div className="flex bg-muted rounded-md p-0.5 text-xs">
                    <button
                      type="button"
                      className={`px-3 py-1 rounded-md transition-all ${previewTab === "preview"
                          ? "bg-background text-foreground shadow-xs font-medium"
                          : "text-muted-foreground hover:text-foreground"
                        }`}
                      onClick={() => setPreviewTab("preview")}
                    >
                      پیشنمایش
                    </button>
                    <button
                      type="button"
                      className={`px-3 py-1 rounded-md transition-all ${previewTab === "edit"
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
                  <textarea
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
                    disabled={isGeneratingForm}
                  >
                    {isGeneratingForm ? (
                      <>
                        <Loader2 className="h-4 w-4 animate-spin ml-1.5" />
                        در حال تولید محتوا...
                      </>
                    ) : (
                      "تولید محتوا"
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
                    تایید و درج در فرم
                  </Button>
                </>
              )}
            </DialogFooter>
          </DialogContent>
        </Dialog>
      </div>

      <form onSubmit={handleSubmit} className="space-y-6">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {fields.map((field) => {
            // Skip fields whose visibility condition is not met
            if (field.visibleWhen && !field.visibleWhen(formData)) {
              return null;
            }
            const isFullWidth =
              field.gridCols !== 2 ||
              field.type === "editor" ||
              field.type === "textarea";
            return (
              <div
                key={field.name}
                className={
                  isFullWidth ? "col-span-1 md:col-span-2" : "col-span-1"
                }
              >
                <div className="flex items-center justify-between mb-1.5">
                  <label className="block text-sm font-medium">
                    {field.label}
                    {(field.name === "price" || field.name === "discountPrice") && (
                      <span className="text-xs font-normal text-muted-foreground mr-1.5">
                        ({globalCurrency === "IRT" ? "تومان" : "ریال"})
                      </span>
                    )}
                  </label>

                  <div className="flex items-center gap-1">
                    {/* Field-level AI Sparkles Icon */}
                    {field.type !== "slug" && (
                      <Popover>
                        <PopoverTrigger asChild>
                          <button
                            type="button"
                            className="text-muted-foreground hover:text-primary transition-colors p-1 rounded-full hover:bg-muted inline-flex items-center justify-center cursor-pointer"
                            title={`تولید ${field.label} با هوش مصنوعی`}
                          >
                            <Sparkles className="h-3.5 w-3.5" />
                          </button>
                        </PopoverTrigger>
                        <PopoverContent
                          className="w-80 p-3 space-y-3"
                          align="end"
                        >
                          <div className="space-y-1">
                            <h4 className="text-xs font-semibold">
                              دستیار هوشمند: {field.label}
                            </h4>
                            <p className="text-[11px] text-muted-foreground">
                              دستورالعمل مورد نظرتان را بنویسید یا روی دکمه تولید کلیک کنید تا بر اساس سایر فیلدها تکمیل شود.
                            </p>
                          </div>
                          <textarea
                            className="w-full p-2 text-xs border rounded bg-background min-h-16"
                            placeholder={
                              field.type === "image"
                                ? "تصویر مورد نظر برای تولید را توصیف کنید"
                                : "مثلاً: یک خلاصه کوتاه به زبان فارسی بنویس"
                            }
                            value={fieldAiPrompt[field.name] || ""}
                            onChange={(e) =>
                              setFieldAiPrompt({
                                ...fieldAiPrompt,
                                [field.name]: e.target.value,
                              })
                            }
                          />
                          <Button
                            type="button"
                            className="w-full text-xs h-8"
                            size="sm"
                            onClick={() => handleFieldAiFill(field)}
                            disabled={isGeneratingField[field.name]}
                          >
                            {isGeneratingField[field.name] ? (
                              <>
                                <Loader2 className="h-3 w-3 animate-spin ml-1" />
                                در حال تولید...
                              </>
                            ) : (
                              "تولید"
                            )}
                          </Button>
                        </PopoverContent>
                      </Popover>
                    )}

                    {/* Field-level Preview Icon for editor fields */}
                    {field.type === "editor" && (
                      <button
                        type="button"
                        onClick={() =>
                          setPreviewField({
                            label: field.label,
                            content: formData[field.name] || "",
                          })
                        }
                        className="text-muted-foreground hover:text-primary transition-colors p-1 rounded-full hover:bg-muted inline-flex items-center justify-center cursor-pointer"
                        title={`پیش‌نمایش ${field.label}`}
                      >
                        <Eye className="h-3.5 w-3.5" />
                      </button>
                    )}
                  </div>
                </div>
                {renderField(field)}
                {formErrors[field.name] &&
                  field.type !== "number" &&
                  field.type !== "relation" && (
                    <p className="text-red-500 text-sm mt-1">
                      {formErrors[field.name]}
                    </p>
                  )}
              </div>
            );
          })}
        </div>

        <div className="flex justify-end gap-3 border-t border-border/60 pt-6">
          <Button
            type="button"
            variant="outline"
            onClick={onCancel}
            disabled={loading}
            className="rounded-full px-6 h-10 text-xs font-bold"
          >
            انصراف
          </Button>
          <Button
            type="submit"
            loading={loading}
            loadingText={initialData ? `در حال به‌روزرسانی ${title}...` : `در حال ایجاد ${title}...`}
            className="rounded-full px-7 h-10 text-xs font-bold bg-[#0381fe] hover:bg-[#006bd1] text-white shadow-xs"
          >
            {initialData
              ? `ذخیره تغییرات ${title}`
              : `ایجاد ${title}`}
          </Button>
        </div>
      </form>

      {/* Field-level Live Preview Modal (MDXRenderer) */}
      <Dialog
        open={Boolean(previewField)}
        onOpenChange={(open) => {
          if (!open) setPreviewField(null);
        }}
      >
        <DialogContent className="sm:max-w-4xl max-h-[85vh] flex flex-col p-0 overflow-hidden bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 rounded-2xl shadow-2xl z-50">
          <DialogHeader className="px-6 py-4 border-b border-neutral-100 dark:border-neutral-800 bg-neutral-50/50 dark:bg-neutral-900/50 flex flex-row items-center justify-between">
            <div className="space-y-1 text-right">
              <DialogTitle className="text-base font-bold flex items-center gap-2">
                <Eye className="h-4 w-4 text-primary" />
                <span>پیش‌نمایش: {previewField?.label}</span>
              </DialogTitle>
              <DialogDescription className="text-xs text-muted-foreground">
                نمایش واقعی محتوا بر اساس رندر نهایی سایت (همراه با فلوچارت، فرمول‌های ریاضی و کادرها)
              </DialogDescription>
            </div>
          </DialogHeader>
          <div className="flex-1 min-h-0 overflow-y-auto p-6 text-right" dir="rtl">
            {previewField?.content?.trim() ? (
              <div className="prose prose-slate dark:prose-invert max-w-none text-slate-800 dark:text-slate-200 leading-relaxed min-w-0 break-words">
                <MDXRenderer content={previewField.content} />
              </div>
            ) : (
              <div className="flex flex-col items-center justify-center h-48 text-muted-foreground text-xs gap-2">
                <Eye className="h-8 w-8 text-neutral-300 dark:text-neutral-700" />
                <span>محتوایی برای پیش‌نمایش این فیلد وجود ندارد.</span>
              </div>
            )}
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}

function VideoFieldInput({
  value,
  onChange,
  disabled,
}: {
  value: string;
  onChange: (url: string) => void;
  disabled?: boolean;
}) {
  const [isLoading, setIsLoading] = useState(false);
  const [showMediaPicker, setShowMediaPicker] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleUpload = async (event: React.ChangeEvent<HTMLInputElement>) => {
    if (!event.target.files || event.target.files.length === 0) {
      return;
    }

    const file = event.target.files[0];
    setIsLoading(true);

    try {
      const newBlob = await uploadFile(file);
      onChange(newBlob.url);
      toast.success("ویدیو با موفقیت بارگذاری شد");
    } catch (error) {
      console.error("Error uploading video:", error);
      toast.error("خطا در بارگذاری ویدیو");
    } finally {
      setIsLoading(false);
      if (fileInputRef.current) {
        fileInputRef.current.value = "";
      }
    }
  };

  return (
    <div className="space-y-3 w-full">
      <MediaPicker
        open={showMediaPicker}
        onOpenChange={setShowMediaPicker}
        mediaType="video"
        onSelect={(url) => onChange(url)}
      />

      {value ? (
        <div className="relative group rounded-xl overflow-hidden border border-border bg-black aspect-video shadow-xs max-h-56">
          <video
            src={value}
            controls
            className="w-full h-full object-contain"
          />
          <div className="absolute top-2 left-2 opacity-0 group-hover:opacity-100 transition-opacity flex items-center gap-2 bg-black/60 p-1.5 rounded-lg backdrop-blur-xs">
            <Button
              type="button"
              variant="secondary"
              size="sm"
              className="h-7 text-xs font-medium"
              onClick={() => setShowMediaPicker(true)}
              disabled={disabled}
            >
              تغییر ویدیو
            </Button>
            <Button
              type="button"
              variant="destructive"
              size="sm"
              className="h-7 w-7 p-0 rounded-md"
              onClick={() => onChange("")}
              disabled={disabled}
              title="حذف ویدیو"
            >
              <Trash2 className="h-3.5 w-3.5" />
            </Button>
          </div>
        </div>
      ) : (
        <div className="border-2 border-dashed border-border hover:border-border/80 rounded-xl p-6 flex flex-col items-center justify-center gap-2 bg-muted/20 transition-all">
          <VideoIcon className="w-8 h-8 text-muted-foreground/60" />
          <p className="text-xs text-muted-foreground font-medium">
            ویدیویی انتخاب نشده است
          </p>
          <div className="flex flex-wrap items-center justify-center gap-2 mt-1">
            <Button
              type="button"
              size="sm"
              variant="outline"
              className="text-xs gap-1.5"
              onClick={() => setShowMediaPicker(true)}
              disabled={disabled || isLoading}
            >
              <VideoIcon className="w-3.5 h-3.5" />
              انتخاب از رسانه‌ها
            </Button>
            <Button
              type="button"
              size="sm"
              variant="secondary"
              className="text-xs gap-1.5"
              onClick={() => fileInputRef.current?.click()}
              disabled={disabled || isLoading}
            >
              {isLoading ? (
                <>
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  در حال آپلود...
                </>
              ) : (
                <>
                  <Upload className="w-3.5 h-3.5" />
                  آپلود ویدیو
                </>
              )}
            </Button>
          </div>
        </div>
      )}

      <input
        ref={fileInputRef}
        type="file"
        accept="video/*"
        className="hidden"
        onChange={handleUpload}
        disabled={isLoading || disabled}
      />
    </div>
  );
}

function GalleryFieldInput({
  value,
  onChange,
  disabled,
}: {
  value: string[];
  onChange: (val: string[]) => void;
  disabled?: boolean;
}) {
  const [showMediaPicker, setShowMediaPicker] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleUpload = async (event: React.ChangeEvent<HTMLInputElement>) => {
    if (!event.target.files || event.target.files.length === 0) {
      return;
    }

    const files = Array.from(event.target.files);
    setIsLoading(true);

    try {
      const uploadPromises = files.map((file) => uploadFile(file));
      const results = await Promise.all(uploadPromises);
      const newUrls = results.map((r) => r.url).filter((url) => !value.includes(url));
      onChange([...value, ...newUrls]);
      toast.success(`${newUrls.length} تصویر با موفقیت بارگذاری شد`);
    } catch (error) {
      console.error("Error uploading gallery images:", error);
      toast.error("خطا در بارگذاری تصاویر گالری");
    } finally {
      setIsLoading(false);
      if (fileInputRef.current) {
        fileInputRef.current.value = "";
      }
    }
  };

  const handleSelectFromMedia = (urls: string[]) => {
    const newUrls = urls.filter((u) => !value.includes(u));
    if (newUrls.length < urls.length) {
      toast.info("تصاویر تکراری نادیده گرفته شدند.");
    }
    if (newUrls.length > 0) {
      onChange([...value, ...newUrls]);
      toast.success(`${newUrls.length} تصویر به گالری افزوده شد.`);
    }
  };

  const handleRemoveImage = (index: number) => {
    const updated = [...value];
    updated.splice(index, 1);
    onChange(updated);
  };

  return (
    <div className="space-y-3 w-full">
      <MediaPicker
        open={showMediaPicker}
        onOpenChange={setShowMediaPicker}
        mediaType="image"
        multiple={true}
        onSelect={handleSelectFromMedia}
      />

      {value && value.length > 0 ? (
        <div className="space-y-3">
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3">
            {value.map((imgUrl: string, idx: number) => (
              <div
                key={idx}
                className="relative group rounded-xl overflow-hidden border border-border bg-muted/20 shadow-xs aspect-video"
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={imgUrl}
                  className="w-full h-full object-cover"
                  alt={`Gallery ${idx + 1}`}
                />
                <div className="absolute inset-0 bg-black/60 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center gap-1.5 backdrop-blur-xs">
                  <Button
                    type="button"
                    variant="destructive"
                    size="sm"
                    className="h-7 w-7 p-0 rounded-md"
                    onClick={() => handleRemoveImage(idx)}
                    disabled={disabled}
                    title="حذف تصویر"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </Button>
                </div>
              </div>
            ))}

            {/* Quick Add Card Tile */}
            <div
              onClick={() => !disabled && !isLoading && setShowMediaPicker(true)}
              className="border-2 border-dashed border-border hover:border-primary/50 hover:bg-primary/5 rounded-xl aspect-video flex flex-col items-center justify-center gap-1 cursor-pointer transition-all text-muted-foreground hover:text-primary"
            >
              <Plus className="w-5 h-5" />
              <span className="text-[11px] font-medium">افزودن تصویر</span>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
            <span className="text-xs text-muted-foreground">
              {value.length.toLocaleString("fa-IR")} تصویر در گالری ثبت شده است
            </span>
            <div className="flex items-center gap-2">
              <Button
                type="button"
                size="sm"
                variant="outline"
                className="text-xs gap-1.5 h-8"
                onClick={() => setShowMediaPicker(true)}
                disabled={disabled || isLoading}
              >
                <ImageIcon className="w-3.5 h-3.5" />
                انتخاب از رسانه‌ها
              </Button>
              <Button
                type="button"
                size="sm"
                variant="secondary"
                className="text-xs gap-1.5 h-8"
                onClick={() => fileInputRef.current?.click()}
                disabled={disabled || isLoading}
              >
                {isLoading ? (
                  <>
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    در حال آپلود...
                  </>
                ) : (
                  <>
                    <Upload className="w-3.5 h-3.5" />
                    آپلود تصاویر جدید
                  </>
                )}
              </Button>
            </div>
          </div>
        </div>
      ) : (
        <div className="border-2 border-dashed border-border hover:border-border/80 rounded-xl p-6 flex flex-col items-center justify-center gap-2 bg-muted/20 transition-all">
          <ImageIcon className="w-8 h-8 text-muted-foreground/60" />
          <p className="text-xs text-muted-foreground font-medium">
            تصویری در گالری انتخاب نشده است
          </p>
          <div className="flex flex-wrap items-center justify-center gap-2 mt-1">
            <Button
              type="button"
              size="sm"
              variant="outline"
              className="text-xs gap-1.5"
              onClick={() => setShowMediaPicker(true)}
              disabled={disabled || isLoading}
            >
              <ImageIcon className="w-3.5 h-3.5" />
              انتخاب از رسانه‌ها
            </Button>
            <Button
              type="button"
              size="sm"
              variant="secondary"
              className="text-xs gap-1.5"
              onClick={() => fileInputRef.current?.click()}
              disabled={disabled || isLoading}
            >
              {isLoading ? (
                <>
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  در حال آپلود...
                </>
              ) : (
                <>
                  <Upload className="w-3.5 h-3.5" />
                  آپلود تصاویر
                </>
              )}
            </Button>
          </div>
        </div>
      )}

      <input
        ref={fileInputRef}
        type="file"
        accept="image/*"
        multiple
        className="hidden"
        onChange={handleUpload}
        disabled={isLoading || disabled}
      />
    </div>
  );
}

const PRESET_BG_COLORS = [
  { name: "مرجانی", bg: "#ff7675", text: "#ffffff" },
  { name: "نعنایی", bg: "#55efc4", text: "#1e293b" },
  { name: "هلویی", bg: "#fab1a0", text: "#1e293b" },
  { name: "آسمانی", bg: "#74b9ff", text: "#ffffff" },
  { name: "بنفش روشن", bg: "#a29bfe", text: "#ffffff" },
  { name: "زمردی", bg: "#10b981", text: "#ffffff" },
  { name: "نیلی", bg: "#6366f1", text: "#ffffff" },
  { name: "کهربایی", bg: "#f59e0b", text: "#ffffff" },
  { name: "رز", bg: "#f43f5e", text: "#ffffff" },
  { name: "سورمه‌ای تیره", bg: "#1e293b", text: "#ffffff" },
];

function FeaturesFieldInput({
  value,
  onChange,
  disabled,
}: {
  value: any[];
  onChange: (val: any[]) => void;
  disabled?: boolean;
}) {
  const [activeMediaPickerIdx, setActiveMediaPickerIdx] = useState<number | null>(null);
  const featuresList = Array.isArray(value) ? value : [];

  const isValidHex = (hex?: string) =>
    !hex || /^#([0-9A-F]{3}){1,2}$/i.test(hex);

  const handleUpdate = (index: number, updatedItem: any) => {
    const updated = [...featuresList];
    updated[index] = updatedItem;
    onChange(updated);
  };

  const handleRemove = (index: number) => {
    const updated = [...featuresList];
    updated.splice(index, 1);
    onChange(updated);
  };

  const handleAdd = () => {
    const nextPreset = PRESET_BG_COLORS[featuresList.length % PRESET_BG_COLORS.length];
    onChange([
      ...featuresList,
      {
        icon: "",
        title: "",
        description: "",
        backgroundColor: nextPreset.bg,
        textColor: nextPreset.text,
      },
    ]);
  };

  return (
    <div className="space-y-4 w-full" dir="rtl">
      {featuresList.length > 0 && (
        <div className="space-y-4">
          {featuresList.map((feat: any, idx: number) => {
            const bgValid = isValidHex(feat.backgroundColor);
            const textValid = isValidHex(feat.textColor);
            const currentBg = feat.backgroundColor || PRESET_BG_COLORS[idx % PRESET_BG_COLORS.length].bg;
            const currentText = feat.textColor || PRESET_BG_COLORS[idx % PRESET_BG_COLORS.length].text;

            return (
              <div
                key={idx}
                className="p-4 rounded-2xl border border-border bg-card shadow-xs transition-all space-y-4"
              >
                {/* Header row */}
                <div className="flex items-center justify-between border-b pb-3">
                  <div className="flex items-center gap-2">
                    <span className="w-6 h-6 rounded-full bg-primary/10 text-primary flex items-center justify-center text-xs font-bold">
                      {(idx + 1).toLocaleString("fa-IR")}
                    </span>
                    <span className="font-semibold text-sm">
                      {feat.title ? feat.title : `کارت ویژگی شماره ${(idx + 1).toLocaleString("fa-IR")}`}
                    </span>
                  </div>
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    className="h-8 w-8 p-0 text-muted-foreground hover:text-destructive hover:bg-destructive/10 rounded-lg"
                    onClick={() => handleRemove(idx)}
                    disabled={disabled}
                    title="حذف ویژگی"
                  >
                    <Trash2 className="w-4 h-4" />
                  </Button>
                </div>

                {/* Main Content Grid: Inputs & Live Preview */}
                <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
                  {/* Left: Inputs (8 cols) */}
                  <div className="lg:col-span-8 space-y-3">
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div className="space-y-1">
                        <label className="text-xs font-semibold text-muted-foreground">
                          عنوان ویژگی
                        </label>
                        <input
                          type="text"
                          placeholder="مثلاً: پروژه‌محور و کاربردی"
                          value={feat.title || ""}
                          onChange={(e) =>
                            handleUpdate(idx, { ...feat, title: e.target.value })
                          }
                          disabled={disabled}
                          className="w-full p-2 text-sm border rounded-xl bg-background"
                        />
                      </div>

                      <div className="space-y-1">
                        <label className="text-xs font-semibold text-muted-foreground">
                          آیکون / تصویر نشان
                        </label>
                        <div className="flex gap-1.5">
                          <input
                            type="text"
                            placeholder="آدرس آیکون یا انتخاب از رسانه‌ها"
                            value={feat.icon || ""}
                            onChange={(e) =>
                              handleUpdate(idx, { ...feat, icon: e.target.value })
                            }
                            disabled={disabled}
                            className="flex-1 p-2 text-xs border rounded-xl bg-background font-mono"
                            dir="ltr"
                          />
                          <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            className="h-9 px-2.5 rounded-xl shrink-0"
                            onClick={() => setActiveMediaPickerIdx(idx)}
                            disabled={disabled}
                            title="انتخاب آیکون از رسانه‌ها"
                          >
                            <ImageIcon className="w-4 h-4" />
                          </Button>
                        </div>
                      </div>
                    </div>

                    <div className="space-y-1">
                      <label className="text-xs font-semibold text-muted-foreground">
                        توضیح کوتاه ویژگی
                      </label>
                      <input
                        type="text"
                        placeholder="مثلاً: بیش از ۲۰ ساعت تمرین عملی و آماده‌سازی برای بازار کار"
                        value={feat.description || ""}
                        onChange={(e) =>
                          handleUpdate(idx, { ...feat, description: e.target.value })
                        }
                        disabled={disabled}
                        className="w-full p-2 text-sm border rounded-xl bg-background"
                      />
                    </div>

                    {/* Palette Presets & Custom Colors */}
                    <div className="space-y-2 pt-2 border-t">
                      <div className="flex items-center justify-between">
                        <label className="text-xs font-semibold text-muted-foreground flex items-center gap-1.5">
                          <Palette className="w-3.5 h-3.5 text-primary" />
                          رنگ‌بندی کارت
                        </label>
                        <div className="flex items-center gap-2 text-xs">
                          {/* Bg Color picker */}
                          <div className="flex items-center gap-1">
                            <span className="text-[11px] text-muted-foreground">پس‌زمینه:</span>
                            <input
                              type="color"
                              value={bgValid && feat.backgroundColor ? feat.backgroundColor : currentBg}
                              onChange={(e) =>
                                handleUpdate(idx, { ...feat, backgroundColor: e.target.value })
                              }
                              className="w-6 h-6 p-0 border-0 rounded-md cursor-pointer shrink-0"
                            />
                          </div>

                          {/* Text Color picker */}
                          <div className="flex items-center gap-1">
                            <span className="text-[11px] text-muted-foreground">متن:</span>
                            <input
                              type="color"
                              value={textValid && feat.textColor ? feat.textColor : currentText}
                              onChange={(e) =>
                                handleUpdate(idx, { ...feat, textColor: e.target.value })
                              }
                              className="w-6 h-6 p-0 border-0 rounded-md cursor-pointer shrink-0"
                            />
                          </div>
                        </div>
                      </div>

                      {/* Quick preset color circles */}
                      <div className="flex flex-wrap gap-1.5 items-center">
                        {PRESET_BG_COLORS.map((preset, pIdx) => (
                          <button
                            key={pIdx}
                            type="button"
                            onClick={() =>
                              handleUpdate(idx, {
                                ...feat,
                                backgroundColor: preset.bg,
                                textColor: preset.text,
                              })
                            }
                            className={`w-6 h-6 rounded-full border-2 transition-transform hover:scale-110 flex items-center justify-center ${feat.backgroundColor === preset.bg
                                ? "border-primary ring-2 ring-primary/30 scale-105"
                                : "border-transparent"
                              }`}
                            style={{ backgroundColor: preset.bg }}
                            title={preset.name}
                          >
                            {feat.backgroundColor === preset.bg && (
                              <Check
                                className="w-3 h-3"
                                style={{ color: preset.text }}
                              />
                            )}
                          </button>
                        ))}
                      </div>
                    </div>
                  </div>

                  {/* Right: Live Course Preview (4 cols) */}
                  <div className="lg:col-span-4 flex flex-col items-center justify-center p-3 rounded-2xl bg-muted/30 border border-border/50">
                    <span className="text-[11px] font-semibold text-muted-foreground mb-2 flex items-center gap-1">
                      <Eye className="w-3 h-3" />
                      پیش‌نمایش در صفحه دوره
                    </span>
                    <div
                      style={{
                        backgroundColor: currentBg,
                        color: currentText,
                      }}
                      className="w-full max-w-[170px] aspect-square rounded-2xl p-3.5 flex flex-col items-center justify-center text-center gap-2 shadow-sm transition-all"
                    >
                      {feat.icon ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img
                          src={feat.icon}
                          alt={feat.title || "Icon"}
                          className="w-10 h-10 object-contain drop-shadow-xs"
                        />
                      ) : (
                        <Award className="w-10 h-10 opacity-90" />
                      )}
                      <div className="flex flex-col">
                        <span className="font-bold text-sm leading-tight line-clamp-2">
                          {feat.title || "عنوان ویژگی"}
                        </span>
                        {feat.description && (
                          <span className="text-[10px] opacity-90 mt-1 line-clamp-2 leading-relaxed">
                            {feat.description}
                          </span>
                        )}
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Add New Feature Card Button */}
      <Button
        type="button"
        variant="outline"
        onClick={handleAdd}
        disabled={disabled}
        className="w-full py-5 border-2 border-dashed border-border hover:border-primary hover:bg-primary/5 rounded-2xl text-xs font-semibold gap-2 transition-all"
      >
        <Plus className="w-4 h-4 text-primary" />
        افزودن کارت ویژگی و دستاورد جدید
      </Button>

      {/* Media Picker for Features icon */}
      {activeMediaPickerIdx !== null && (
        <MediaPicker
          open={activeMediaPickerIdx !== null}
          onOpenChange={(open) => {
            if (!open) setActiveMediaPickerIdx(null);
          }}
          mediaType="image"
          onSelect={(url) => {
            if (activeMediaPickerIdx !== null) {
              const feat = featuresList[activeMediaPickerIdx];
              handleUpdate(activeMediaPickerIdx, { ...feat, icon: url });
              setActiveMediaPickerIdx(null);
            }
          }}
        />
      )}
    </div>
  );
}
