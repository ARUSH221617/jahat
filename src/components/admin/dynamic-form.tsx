"use client";

import React, { useState, useEffect } from "react";
import { toast } from "sonner";
import { Plus } from "lucide-react";
import ImageUpload from "@/components/ui/image-upload";
import FileUpload from "@/components/ui/file-upload";
import { InstructorSelect } from "@/components/ui/instructor-select";
import { Button } from "@/components/ui/button";
import { Combobox } from "@/components/ui/combobox";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { Badge } from "@/components/ui/badge";
import { generateSlug } from "@/lib/utils";
import dynamic from "next/dynamic";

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
    | "slug"
    | "relation"
    | "relation-badges"
    | "date";
  placeholder?: string;
  gridCols?: 1 | 2;
  options?: { label: string; value: string }[];
  sourceField?: string; // For slug fields
  relationOptionsFetchUrl?: string; // Optional fetch URL to dynamically load options
  inlineCreation?: {
    title: string;
    placeholderName: string;
    apiEndpoint: string;
  };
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
            const data = await response.json();
            const options = Array.isArray(data)
              ? data.map((item: any) => ({
                  label: item.name || item.title || item.code,
                  value: item.id,
                }))
              : [];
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

        setFormData((prev) => ({ ...prev, [fieldName]: newItem.id }));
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
        initialData && finalMethod !== "PUT"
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

      const result = await response.json();

      if (response.ok) {
        toast.success(`Saved successfully`);
        onSuccess();
      } else {
        toast.error(result.error || `Failed to save changes`);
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
            value={value}
            onChange={(val) => setFormData({ ...formData, [field.name]: val })}
          />
        );

      case "image":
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
        return (
          <div className="space-y-2">
            <div className="flex flex-wrap gap-2 mb-2">
              {badgeOptions.map((opt) => {
                const isSelected = selectedValues.includes(opt.value);
                return (
                  <Badge
                    key={opt.value}
                    variant={isSelected ? "default" : "outline"}
                    className="cursor-pointer select-none"
                    onClick={() => {
                      const newVals = isSelected
                        ? selectedValues.filter((v: any) => v !== opt.value)
                        : [...selectedValues, opt.value];
                      setFormData({ ...formData, [field.name]: newVals });
                    }}
                  >
                    {opt.label}
                  </Badge>
                );
              })}
            </div>
            {badgeOptions.length === 0 && (
              <p className="text-xs text-muted-foreground">
                Loading options or no options available...
              </p>
            )}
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

        if (sourceVal && !isManual) {
          setFormData((prev) => ({
            ...prev,
            [field.name]: generateSlug(sourceVal),
          }));
        }
      }
    });
  }, [formData, fields, slugManuallyEdited]);

  return (
    <div className="bg-card text-card-foreground rounded-lg border shadow-sm p-6 max-w-4xl mx-auto">
      <div className="flex items-center gap-2 mb-6 border-b pb-4">
        {Icon && <Icon className="h-6 w-6 text-primary" />}
        <h2 className="text-xl font-semibold">
          {initialData ? `Edit ${title}` : `Add New ${title}`}
        </h2>
      </div>

      <form onSubmit={handleSubmit} className="space-y-6">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {fields.map((field) => {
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
                <label className="block text-sm font-medium mb-1.5">
                  {field.label}
                </label>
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
