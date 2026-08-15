"use client";

import React, { useState, useEffect } from "react";
import { toast } from "sonner";
import { Plus, Sparkles, Wand2, Loader2, Image as ImageIcon } from "lucide-react";
import ImageUpload from "@/components/ui/image-upload";
import FileUpload from "@/components/ui/file-upload";
import { InstructorSelect } from "@/components/ui/instructor-select";
import { Button } from "@/components/ui/button";
import { Combobox } from "@/components/ui/combobox";
import { MediaPicker } from "@/components/admin/media-picker";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
  DialogDescription,
  DialogFooter,
} from "@/components/ui/dialog";
import { Badge } from "@/components/ui/badge";
import { generateSlug } from "@/lib/utils";
import dynamic from "next/dynamic";
import { Prism as SyntaxHighlighter } from "react-syntax-highlighter";
import {
  oneDark,
  oneLight,
} from "react-syntax-highlighter/dist/esm/styles/prism";

// Dynamically import Editor to avoid SSR issues
const Editor = dynamic(() => import("@/components/ui/editor"), { ssr: false });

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
    | "file"
    | "instructor"
    | "switch"
    | "switch"
    | "slug"
    | "relation"
    | "relation-badges"
    | "date"
    | "gallery"
    | "features"
    | "syllabus"
    | "comments-selector"
    | "combobox";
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
  onFormDataChange?: (field: string, value: any) => void;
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
  onFormDataChange,
}: DynamicFormProps) {
  const [formData, setFormData] = useState<Record<string, any>>({});
  const [formErrors, setFormErrors] = useState<Record<string, string>>({});
  const [slugManuallyEdited, setSlugManuallyEdited] = useState<
    Record<string, boolean>
  >({});
  const [loading, setLoading] = useState(false);
  const [globalCurrency, setGlobalCurrency] = useState("IRR");

  // Notify parent of form data changes
  useEffect(() => {
    if (onFormDataChange) {
      Object.keys(formData).forEach((key) => {
        onFormDataChange(key, formData[key]);
      });
    }
  }, [formData, onFormDataChange]);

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
        toast.success("Image generated successfully!");
      } else {
        toast.error(result.error || "Failed to generate image");
      }
    } catch (err: any) {
      console.error("Image generation error:", err);
      toast.error("Error generating image");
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
        toast.error(result.error || "Failed to fill form using AI");
      }
    } catch (err: any) {
      console.error("Form AI Error:", err);
      toast.error("Error generating form data");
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
      toast.success("Form fields filled successfully!");
      setIsFormAiOpen(false);
      setFormAiPrompt("");
      setFormAiMode("prompt");
    } catch (err) {
      toast.error("Invalid JSON format. Please correct it before applying.");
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
            throw new Error(result.error || "Failed to generate image prompt");
          }
        }

        toast.info("Generating image using AI...");
        const imgRes = await fetch("/api/admin/generate-image", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ prompt: finalPrompt }),
        });
        const imgResult = await imgRes.json();
        if (imgResult.success && imgResult.url) {
          setFormData((prev) => ({ ...prev, [field.name]: imgResult.url }));
          toast.success("Image generated successfully!");
        } else {
          setFormData((prev) => ({ ...prev, [field.name]: finalPrompt }));
          toast.warning(
            "Image generation model failed, saved prompt text instead.",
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
          toast.success(`${field.label} filled!`);
          setFieldAiPrompt((prev) => ({ ...prev, [field.name]: "" }));
        } else {
          toast.error(result.error || `Failed to fill ${field.label}`);
        }
      }
    } catch (err: any) {
      console.error("Field AI Error:", err);
      toast.error(`Error generating ${field.label}`);
    } finally {
      setIsGeneratingField((prev) => ({ ...prev, [field.name]: false }));
    }
  };

  // Initialize form data
  useEffect(() => {
    const defaultData: Record<string, any> = {};
    const manualSlugs: Record<string, boolean> = {};

    fields.forEach((field) => {
      if (field.type === "switch") {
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
      fields.forEach((field) => {
        let val = initialData[field.name];
        if (field.type === "instructor" && initialData.instructor?.id) {
          val = initialData.instructor.id;
        } else if (field.type === "relation" && initialData[field.name]) {
          val = initialData[field.name];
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
          val = val.toString();
        } else if (field.type === "switch") {
          val = !!val;
        }

        defaultData[field.name] =
          val !== undefined && val !== null
            ? val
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
  }, [initialData, fields]);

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
        const response = await fetch("/api/admin/users");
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
              : Array.isArray(rawData.categories)
                ? rawData.categories
                : Array.isArray(rawData.data)
                  ? rawData.data
                  : Array.isArray(rawData.users)
                    ? rawData.users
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
  }, [fields]);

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
        toast.success("Created successfully");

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
        toast.error("Failed to create item");
      }
    } catch (e) {
      toast.error("Error creating item");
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
        field.name === "categoryId" ||
        field.name === "levelId";

      const val = formData[field.name];

      if (isRequired && (!val || (typeof val === "string" && !val.trim()))) {
        errors[field.name] = `${field.label} is required`;
      }

      if (field.type === "number" && val && isNaN(parseFloat(val))) {
        errors[field.name] = `${field.label} must be a valid number`;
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

      // Convert numbers
      fields.forEach((field) => {
        if (field.type === "number" && payload[field.name] !== undefined) {
          payload[field.name] = parseFloat(payload[field.name]) || 0;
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
          toast.success(`Saved successfully`);
        }
        onSuccess();
      } else {
        toast.error(result?.error || result?.message || `Failed to save changes (Status: ${response.status})`);
      }
    } catch (error) {
      console.error("Error submitting dynamic form:", error);
      toast.error("An error occurred");
    } finally {
      setLoading(false);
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
            className={`w-full p-2.5 border rounded bg-background ${
              error ? "border-red-500" : "border-border"
            }`}
            placeholder={
              field.placeholder || `Enter ${field.label.toLowerCase()}`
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
            className={`w-full p-2.5 border rounded bg-background ${
              error ? "border-red-500" : "border-border"
            }`}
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
              className="w-full p-2.5 border border-border bg-background rounded font-mono text-sm"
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
              onChange={(e) =>
                setFormData({ ...formData, [field.name]: e.target.value })
              }
              className={`w-full p-2.5 border rounded bg-background ${
                error ? "border-red-500" : "border-border"
              }`}
              placeholder={field.placeholder || "0"}
              min="0"
              step="any"
            />
            {field.name === "price" &&
              value &&
              !isNaN(parseFloat(value)) &&
              globalCurrency === "IRT" && (
                <p className="text-xs text-muted-foreground mt-1">
                  Equivalent: {(parseFloat(value) / 10).toLocaleString()} تومان
                </p>
              )}
          </div>
        );

      case "textarea":
        return (
          <textarea
            value={value}
            onChange={(e) =>
              setFormData({ ...formData, [field.name]: e.target.value })
            }
            className={`w-full p-2.5 border rounded bg-background min-h-25 ${
              error ? "border-red-500" : "border-border"
            }`}
            placeholder={
              field.placeholder || `Enter ${field.label.toLowerCase()}`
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
                    AI Prompt Ready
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
                      Generating...
                    </>
                  ) : (
                    "Generate Image"
                  )}
                </Button>
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={() => setFormData({ ...formData, [field.name]: "" })}
                >
                  Clear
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

      case "file":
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
            className="w-full p-2.5 border border-border bg-background rounded"
          >
            <option value="">Select option...</option>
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
            placeholder={field.placeholder || "Select option..."}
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
              {field.placeholder || "Enable this option"}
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
                placeholder={field.placeholder || "Select option..."}
              />
            </div>
            {field.inlineCreation && (
              <Popover>
                <PopoverTrigger asChild>
                  <Button type="button" variant="outline" size="icon">
                    <Plus className="h-4 w-4" />
                  </Button>
                </PopoverTrigger>
                <PopoverContent className="w-64 p-3 space-y-2">
                  <label className="text-xs font-semibold">
                    New {field.inlineCreation.title}
                  </label>
                  <input
                    type="text"
                    className="w-full p-1 text-sm border rounded bg-background"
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
                    className="w-full p-1 text-xs border rounded bg-background font-mono"
                    value={inlineCreateSlug[field.name] || ""}
                    onChange={(e) =>
                      setInlineCreateSlug((prev) => ({
                        ...prev,
                        [field.name]: e.target.value,
                      }))
                    }
                    placeholder="Slug (e.g. url-slug)"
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
                    disabled={isCreating}
                  >
                    {isCreating ? "Creating..." : "Create"}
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
                  placeholder={`Select ${field.label.toLowerCase()} to add...`}
                  searchPlaceholder="Search options..."
                />
              </div>
              {field.inlineCreation && (
                <Popover>
                  <PopoverTrigger asChild>
                    <Button type="button" variant="outline" size="icon" className="shrink-0">
                      <Plus className="h-4 w-4" />
                    </Button>
                  </PopoverTrigger>
                  <PopoverContent className="w-64 p-3 space-y-2" align="end">
                    <label className="text-xs font-semibold">
                      New {field.inlineCreation.title}
                    </label>
                    <input
                      type="text"
                      className="w-full p-1 text-sm border rounded bg-background"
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
                      className="w-full p-1 text-xs border rounded bg-background font-mono"
                      value={inlineCreateSlug[field.name] || ""}
                      onChange={(e) =>
                        setInlineCreateSlug((prev) => ({
                          ...prev,
                          [field.name]: e.target.value,
                        }))
                      }
                      placeholder="Slug (e.g. url-slug)"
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
                      disabled={isCreatingBadge}
                    >
                      {isCreatingBadge ? "Creating..." : "Create"}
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
                  No items selected. Use the dropdown above to add items.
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
        const isValidHex = (hex?: string) =>
          !hex || /^#([0-9A-F]{3}){1,2}$/i.test(hex);

        return (
          <div className="space-y-4">
            <div className="space-y-2">
              {featuresList.map((feat: any, idx: number) => {
                const bgValid = isValidHex(feat.backgroundColor);
                const textValid = isValidHex(feat.textColor);

                return (
                  <div
                    key={idx}
                    className="flex gap-2 items-start border p-3 rounded bg-accent/20"
                  >
                    <div className="flex-1 grid grid-cols-1 sm:grid-cols-2 gap-2">
                      <input
                        type="text"
                        placeholder="Icon URL / Name"
                        value={feat.icon || ""}
                        onChange={(e) => {
                          const updated = [...featuresList];
                          updated[idx] = {
                            ...updated[idx],
                            icon: e.target.value,
                          };
                          setFormData({ ...formData, [field.name]: updated });
                        }}
                        className="p-1.5 border rounded bg-background text-sm"
                      />
                      <input
                        type="text"
                        placeholder="Title"
                        value={feat.title || ""}
                        onChange={(e) => {
                          const updated = [...featuresList];
                          updated[idx] = {
                            ...updated[idx],
                            title: e.target.value,
                          };
                          setFormData({ ...formData, [field.name]: updated });
                        }}
                        className="p-1.5 border rounded bg-background text-sm"
                      />
                      <input
                        type="text"
                        placeholder="Description"
                        value={feat.description || ""}
                        onChange={(e) => {
                          const updated = [...featuresList];
                          updated[idx] = {
                            ...updated[idx],
                            description: e.target.value,
                          };
                          setFormData({ ...formData, [field.name]: updated });
                        }}
                        className="p-1.5 border rounded bg-background text-sm col-span-2"
                      />

                      {/* Custom Background Color Input & Picker */}
                      <div className="flex items-center gap-1.5">
                        <label className="text-xs text-muted-foreground whitespace-nowrap">
                          Bg Color:
                        </label>
                        <input
                          type="color"
                          value={
                            isValidHex(feat.backgroundColor) &&
                            feat.backgroundColor
                              ? feat.backgroundColor
                              : "#ff7675"
                          }
                          onChange={(e) => {
                            const updated = [...featuresList];
                            updated[idx] = {
                              ...updated[idx],
                              backgroundColor: e.target.value,
                            };
                            setFormData({
                              ...formData,
                              [field.name]: updated,
                            });
                          }}
                          className="w-7 h-7 p-0 border-0 rounded cursor-pointer shrink-0"
                        />
                        <input
                          type="text"
                          placeholder="#ff7675"
                          value={feat.backgroundColor || ""}
                          onChange={(e) => {
                            const updated = [...featuresList];
                            updated[idx] = {
                              ...updated[idx],
                              backgroundColor: e.target.value,
                            };
                            setFormData({
                              ...formData,
                              [field.name]: updated,
                            });
                          }}
                          className={`p-1 text-xs border rounded bg-background font-mono flex-1 ${
                            !bgValid ? "border-red-500" : ""
                          }`}
                        />
                      </div>

                      {/* Custom Text Color Input & Picker */}
                      <div className="flex items-center gap-1.5">
                        <label className="text-xs text-muted-foreground whitespace-nowrap">
                          Text Color:
                        </label>
                        <input
                          type="color"
                          value={
                            isValidHex(feat.textColor) && feat.textColor
                              ? feat.textColor
                              : "#ffffff"
                          }
                          onChange={(e) => {
                            const updated = [...featuresList];
                            updated[idx] = {
                              ...updated[idx],
                              textColor: e.target.value,
                            };
                            setFormData({
                              ...formData,
                              [field.name]: updated,
                            });
                          }}
                          className="w-7 h-7 p-0 border-0 rounded cursor-pointer shrink-0"
                        />
                        <input
                          type="text"
                          placeholder="#ffffff"
                          value={feat.textColor || ""}
                          onChange={(e) => {
                            const updated = [...featuresList];
                            updated[idx] = {
                              ...updated[idx],
                              textColor: e.target.value,
                            };
                            setFormData({
                              ...formData,
                              [field.name]: updated,
                            });
                          }}
                          className={`p-1 text-xs border rounded bg-background font-mono flex-1 ${
                            !textValid ? "border-red-500" : ""
                          }`}
                        />
                      </div>
                    </div>
                    <Button
                      type="button"
                      variant="destructive"
                      size="sm"
                      onClick={() => {
                        const updated = [...featuresList];
                        updated.splice(idx, 1);
                        setFormData({ ...formData, [field.name]: updated });
                      }}
                    >
                      ✕
                    </Button>
                  </div>
                );
              })}
            </div>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => {
                setFormData({
                  ...formData,
                  [field.name]: [
                    ...featuresList,
                    { icon: "", title: "", description: "" },
                  ],
                });
              }}
            >
              + Add Feature Card
            </Button>
          </div>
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
                    placeholder="Chapter Title"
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
                    Delete Chapter
                  </Button>
                </div>
                <div className="pl-6 space-y-2 border-l border-muted">
                  {ch.lessons?.map((les: any, lesIdx: number) => (
                    <div key={lesIdx} className="flex gap-2 items-center">
                      <input
                        type="text"
                        placeholder="Lesson Title"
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
                        placeholder="Min"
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
                    + Add Lesson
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
              + Add Chapter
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
                                    role: comment.user?.role === "admin" ? "مدیر" : comment.user?.role === "student" ? "دانشجو" : "کاربر",
                                    content: comment.content,
                                    avatar: comment.user?.avatar || null,
                                    createdAt: comment.createdAt,
                                    rating: comment.rating || 5
                                  };
                                  updated = [...selectedCommentsList, newTestimonial];
                                }
                                setFormData({ ...formData, [field.name]: updated });
                              }}
                              className={`flex items-start gap-3 p-3.5 border rounded-xl cursor-pointer transition-all hover:bg-accent/10 ${
                                isSelected ? "border-primary bg-primary/5" : "border-border"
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
    <div className="bg-card text-card-foreground rounded-lg border shadow-sm p-6 max-w-4xl mx-auto">
      <div className="flex items-center justify-between mb-6 border-b pb-4 gap-4">
        <div className="flex items-center gap-2">
          {Icon && <Icon className="h-6 w-6 text-primary" />}
          <h2 className="text-xl font-semibold">
            {initialData ? `Edit ${title}` : `Add New ${title}`}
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
              Fill with AI
            </Button>
          </DialogTrigger>
          <DialogContent className="sm:max-w-xl max-w-[95vw] md:max-w-2xl">
            <DialogHeader>
              <DialogTitle className="flex items-center gap-2 text-lg">
                <Sparkles className="h-5 w-5 text-primary" />
                Fill Form with AI
              </DialogTitle>
              <DialogDescription>
                {formAiMode === "prompt"
                  ? `Describe the topic or content you want to generate for this ${title}. The AI will fill all fields automatically in Persian.`
                  : "Review and edit the generated JSON data before applying it to the form."}
              </DialogDescription>
            </DialogHeader>

            {formAiMode === "prompt" ? (
              <div className="space-y-4 py-2">
                <textarea
                  className="w-full p-3 border rounded bg-background min-h-28 text-sm"
                  placeholder={`e.g. A ${title.toLowerCase()} about learning Next.js 15 routing for beginners, including appropriate values for all fields`}
                  value={formAiPrompt}
                  onChange={(e) => setFormAiPrompt(e.target.value)}
                />
              </div>
            ) : (
              <div className="space-y-4 py-2">
                <div className="flex justify-between items-center mb-1">
                  <label className="text-xs font-semibold text-muted-foreground block">
                    Generated JSON Data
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
                      Preview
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
                      Edit Raw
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
                    Cancel
                  </Button>
                  <Button
                    type="button"
                    onClick={handleFormAiFill}
                    disabled={isGeneratingForm}
                  >
                    {isGeneratingForm ? (
                      <>
                        <Loader2 className="h-4 w-4 animate-spin mr-1.5" />
                        Generating...
                      </>
                    ) : (
                      "Generate Content"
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
                    Back
                  </Button>
                  <Button type="button" onClick={handleApplyGeneratedJson}>
                    Apply & Fill Form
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
                  </label>

                  {/* Field-level AI Sparkles Icon */}
                  {field.type !== "slug" && (
                    <Popover>
                      <PopoverTrigger asChild>
                        <button
                          type="button"
                          className="text-muted-foreground hover:text-primary transition-colors p-1 rounded-full hover:bg-muted"
                          title={`Generate ${field.label} with AI`}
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
                            AI Assistant: {field.label}
                          </h4>
                          <p className="text-[11px] text-muted-foreground">
                            Provide specific instructions or click Generate to
                            auto-fill based on other fields.
                          </p>
                        </div>
                        <textarea
                          className="w-full p-2 text-xs border rounded bg-background min-h-16"
                          placeholder={
                            field.type === "image"
                              ? "Describe the image to generate"
                              : "e.g. Write a brief summary in Persian"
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
                              <Loader2 className="h-3 w-3 animate-spin mr-1" />
                              Generating...
                            </>
                          ) : (
                            "Generate"
                          )}
                        </Button>
                      </PopoverContent>
                    </Popover>
                  )}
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

        <div className="flex justify-end gap-3 border-t pt-6">
          <Button
            type="button"
            variant="outline"
            onClick={onCancel}
            disabled={loading}
          >
            Cancel
          </Button>
          <Button type="submit" disabled={loading}>
            {loading
              ? "Saving..."
              : initialData
                ? `Update ${title}`
                : `Create ${title}`}
          </Button>
        </div>
      </form>
    </div>
  );
}

function GalleryFieldInput({
  value,
  onChange,
}: {
  value: string[];
  onChange: (val: string[]) => void;
}) {
  const [showMediaPicker, setShowMediaPicker] = useState(false);
  const [inputUrl, setInputUrl] = useState("");

  const handleAddUrl = (urlToAdd: string) => {
    const trimmed = urlToAdd.trim();
    if (!trimmed) return;
    if (value.includes(trimmed)) {
      toast.warning("This image URL is already in the gallery.");
      return;
    }
    onChange([...value, trimmed]);
    setInputUrl("");
  };

  const handleSelectFromMedia = (urls: string[]) => {
    const newUrls = urls.filter((u) => !value.includes(u));
    if (newUrls.length < urls.length) {
      toast.info("Duplicate image(s) skipped.");
    }
    if (newUrls.length > 0) {
      onChange([...value, ...newUrls]);
    }
  };

  return (
    <div className="space-y-3">
      {value.length > 0 && (
        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-2">
          {value.map((imgUrl: string, idx: number) => (
            <div key={idx} className="relative border rounded p-1 group">
              <img
                src={imgUrl}
                className="w-full aspect-video object-cover rounded"
                alt={`Gallery ${idx}`}
              />
              <button
                type="button"
                onClick={() => {
                  const updated = [...value];
                  updated.splice(idx, 1);
                  onChange(updated);
                }}
                className="absolute top-1 right-1 bg-red-500 text-white rounded-full p-1 opacity-0 group-hover:opacity-100 transition-opacity"
              >
                ✕
              </button>
            </div>
          ))}
        </div>
      )}

      <div className="flex gap-2">
        <input
          type="text"
          placeholder="Add Image URL"
          className="flex-1 p-2 border rounded bg-background text-sm"
          value={inputUrl}
          onChange={(e) => setInputUrl(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter") {
              e.preventDefault();
              handleAddUrl(inputUrl);
            }
          }}
        />
        <Button
          type="button"
          onClick={() => handleAddUrl(inputUrl)}
        >
          Add URL
        </Button>
        <Button
          type="button"
          variant="outline"
          onClick={() => setShowMediaPicker(true)}
          className="gap-1.5"
        >
          <ImageIcon className="h-4 w-4" />
          <span>Select from Library</span>
        </Button>
      </div>

      <MediaPicker
        open={showMediaPicker}
        onOpenChange={setShowMediaPicker}
        mediaType="image"
        multiple={true}
        onSelect={handleSelectFromMedia}
      />
    </div>
  );
}
