"use client";

import "@mdxeditor/editor/style.css";
import { type FC, useEffect, useState, useRef, forwardRef } from "react";
import {
  Sigma,
  Palette,
  Highlighter,
  Maximize2,
  Minimize2,
  Image as ImageIcon,
  FileText,
  Code2,
  Search,
  ChevronDown,
  ChevronUp,
  X,
  Replace,
  ReplaceAll,
  FileUp,
  Sparkles,
} from "lucide-react";
import {
  $getSelection,
  $isRangeSelection,
  $getRoot,
  $insertNodes,
} from "lexical";
import {
  $patchStyleText,
  $getSelectionStyleValueForProperty,
} from "@lexical/selection";
import {
  $generateHtmlFromNodes,
  $generateNodesFromDOM,
} from "@lexical/html";
import { EditorState as CMEditorState } from "@codemirror/state";
import { EditorView as CMEditorView, lineNumbers, keymap } from "@codemirror/view";
import { html as htmlLang } from "@codemirror/lang-html";
import { defaultKeymap, history, historyKeymap } from "@codemirror/commands";
import {
  syntaxHighlighting,
  defaultHighlightStyle,
  bracketMatching,
  foldGutter,
} from "@codemirror/language";

import {
  MDXEditor,
  type MDXEditorMethods,
  headingsPlugin,
  listsPlugin,
  quotePlugin,
  thematicBreakPlugin,
  markdownShortcutPlugin,
  toolbarPlugin,
  UndoRedo,
  BoldItalicUnderlineToggles,
  BlockTypeSelect,
  CodeToggle,
  ListsToggle,
  CreateLink,
  InsertTable,
  tablePlugin,
  linkPlugin,
  linkDialogPlugin,
  imagePlugin,
  codeBlockPlugin,
  codeMirrorPlugin,
  diffSourcePlugin,
  InsertCodeBlock,
  DiffSourceToggleWrapper,
  usePublisher,
  insertMarkdown$,
  useCellValues,
  useCellValue,
  activeEditor$,
  directivesPlugin,
  AdmonitionDirectiveDescriptor,
  InsertAdmonition,
  searchPlugin,
  useEditorSearch,
  viewMode$,
  realmPlugin,
  Cell,
} from "@mdxeditor/editor";

import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { cn } from "@/lib/utils";

import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";

import { toast } from "sonner";
import MathBlockEditor from "@/components/admin/MathBlockEditor";
import MermaidBlockEditor from "@/components/admin/MermaidBlockEditor";
import SvgBlockEditor from "@/components/admin/SvgBlockEditor";
import AISvgDialog from "@/components/admin/ai-svg-dialog";
import { MediaPicker } from "@/components/admin/media-picker";
import * as mammoth from "mammoth";

// Local colors & highlights presets
const COLORS = [
  { name: "Default (مشکی)", value: "" },
  { name: "خاکستری", value: "#4b5563" },
  { name: "قرمز", value: "#dc2626" },
  { name: "آبی", value: "#2563eb" },
  { name: "سبز", value: "#16a34a" },
  { name: "زرد", value: "#ca8a04" },
  { name: "نارنجی", value: "#ea580c" },
  { name: "بنفش", value: "#9333ea" },
];

const HIGHLIGHTS = [
  { name: "No Highlight (بدون رنگ)", value: "" },
  { name: "زرد", value: "#fef08a" },
  { name: "سبز", value: "#bbf7d0" },
  { name: "آبی", value: "#bfdbfe" },
  { name: "صورتی", value: "#fbcfe8" },
  { name: "نارنجی", value: "#fed7aa" },
];

const FONTS = [
  { label: "Default (پیش‌فرض)", value: "" },
  { label: "ایران سنس", value: "IRANSans" },
  { label: "Monospace (کد)", value: "monospace" },
  { label: "Serif (کتابی)", value: "serif" },
  { label: "Tahoma (تاهما)", value: "Tahoma" },
];

const FONT_SIZES = [
  { label: "Default", value: "" },
  { label: "12px", value: "12px" },
  { label: "14px", value: "14px" },
  { label: "16px", value: "16px" },
  { label: "18px", value: "18px" },
  { label: "20px", value: "20px" },
  { label: "24px", value: "24px" },
  { label: "28px", value: "28px" },
  { label: "32px", value: "32px" },
];

// Helper to count words and characters
const getCounts = (md: string) => {
  if (!md) return { words: 0, chars: 0 };
  const textWithoutMarkdown = md
    .replace(/\[([^\]]+)\]\([^)]+\)/g, "$1") // replace links with anchor text
    .replace(/[#*_\-`~>]/g, "") // strip simple md syntax
    .trim();
  const words = textWithoutMarkdown
    ? textWithoutMarkdown.split(/\s+/).filter(Boolean).length
    : 0;
  const chars = md.length;
  return { words, chars };
};

// Custom Text Color Picker Component
const TextColorPicker: FC<{ activeEditor: any; currentColor: string }> = ({
  activeEditor,
  currentColor,
}) => {
  return (
    <Popover>
      <Tooltip>
        <TooltipTrigger asChild>
          <PopoverTrigger asChild>
            <button
              type="button"
              className="flex items-center justify-center h-8 w-8 rounded text-gray-700 hover:bg-gray-100 active:bg-gray-200 transition-colors focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-primary"
            >
              <Palette
                className="h-4 w-4"
                style={{ color: currentColor || undefined }}
              />
            </button>
          </PopoverTrigger>
        </TooltipTrigger>
        <TooltipContent>رنگ متن</TooltipContent>
      </Tooltip>
      <PopoverContent className="w-48 p-2 bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 rounded-md shadow-md z-50">
        <span className="block text-[10px] text-neutral-400 mb-1.5 px-1">
          رنگ متن:
        </span>
        <div className="flex flex-wrap gap-1">
          {COLORS.map((c) => (
            <button
              key={c.value}
              type="button"
              className={cn(
                "w-6 h-6 rounded-full border border-gray-200 dark:border-neutral-700 cursor-pointer focus:outline-none focus:ring-2 focus:ring-primary flex items-center justify-center overflow-hidden",
                c.value === "" && "bg-neutral-100 dark:bg-neutral-800",
              )}
              style={{ backgroundColor: c.value || undefined }}
              title={c.name}
              onClick={() => {
                activeEditor?.update(() => {
                  const selection = $getSelection();
                  if ($isRangeSelection(selection)) {
                    $patchStyleText(selection, { color: c.value });
                  }
                });
              }}
            >
              {c.value === "" && (
                <span className="text-[10px] text-gray-400">×</span>
              )}
            </button>
          ))}
        </div>
      </PopoverContent>
    </Popover>
  );
};

// Custom Highlight/Background Picker Component
const HighlightPicker: FC<{ activeEditor: any; currentBgColor: string }> = ({
  activeEditor,
  currentBgColor,
}) => {
  return (
    <Popover>
      <Tooltip>
        <TooltipTrigger asChild>
          <PopoverTrigger asChild>
            <button
              type="button"
              className="flex items-center justify-center h-8 w-8 rounded text-gray-700 hover:bg-gray-100 active:bg-gray-200 transition-colors focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-primary"
            >
              <Highlighter
                className="h-4 w-4"
                style={{ backgroundColor: currentBgColor || undefined }}
              />
            </button>
          </PopoverTrigger>
        </TooltipTrigger>
        <TooltipContent>رنگ پس‌زمینه (هایلایت)</TooltipContent>
      </Tooltip>
      <PopoverContent className="w-48 p-2 bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 rounded-md shadow-md z-50">
        <span className="block text-[10px] text-neutral-400 mb-1.5 px-1">
          رنگ پس‌زمینه:
        </span>
        <div className="flex flex-wrap gap-1">
          {HIGHLIGHTS.map((c) => (
            <button
              key={c.value}
              type="button"
              className={cn(
                "w-6 h-6 rounded-full border border-gray-200 dark:border-neutral-700 cursor-pointer focus:outline-none focus:ring-2 focus:ring-primary flex items-center justify-center overflow-hidden",
                c.value === "" && "bg-neutral-100 dark:bg-neutral-800",
              )}
              style={{ backgroundColor: c.value || undefined }}
              title={c.name}
              onClick={() => {
                activeEditor?.update(() => {
                  const selection = $getSelection();
                  if ($isRangeSelection(selection)) {
                    $patchStyleText(selection, { "background-color": c.value });
                  }
                });
              }}
            >
              {c.value === "" && (
                <span className="text-[10px] text-gray-400">×</span>
              )}
            </button>
          ))}
        </div>
      </PopoverContent>
    </Popover>
  );
};

// Custom Font Family Dropdown Component
const FontFamilySelector: FC<{ activeEditor: any; currentFont: string }> = ({
  activeEditor,
  currentFont,
}) => {
  const value =
    FONTS.find(
      (f) =>
        f.value === currentFont || (f.value && currentFont.includes(f.value)),
    )?.value || "";

  return (
    <Select
      value={value}
      onValueChange={(val) => {
        activeEditor?.update(() => {
          const selection = $getSelection();
          if ($isRangeSelection(selection)) {
            $patchStyleText(selection, { "font-family": val });
          }
        });
      }}
    >
      <SelectTrigger size="sm" className="w-27.5 h-8 text-xs font-sans">
        <SelectValue placeholder="قلم" />
      </SelectTrigger>
      <SelectContent>
        {FONTS.map((f) => (
          <SelectItem
            key={f.value}
            value={f.value}
            className="text-xs font-sans"
          >
            {f.label}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
};

// Toolbar button to insert media/files/images from Media Library
const ImportWordButton: FC = () => {
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [pendingMarkdown, setPendingMarkdown] = useState("");
  const [warnings, setWarnings] = useState<string[]>([]);
  const [isLoading, setIsLoading] = useState(false);

  const fileInputRef = useRef<HTMLInputElement>(null);
  const insertMarkdown = usePublisher(insertMarkdown$);
  const [activeEditor] = useCellValues(activeEditor$);

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (!file.name.endsWith(".docx")) {
      toast.error("فرمت فایل باید DOCX باشد (.docx)");
      if (fileInputRef.current) fileInputRef.current.value = "";
      return;
    }

    try {
      setIsLoading(true);
      const arrayBuffer = await file.arrayBuffer();
      const result = await (mammoth as any).convertToMarkdown({ arrayBuffer });

      const convertedMd = result.value || "";
      const msgs = result.messages?.map((m) => m.message) || [];
      setWarnings(msgs);

      if (msgs.length > 0) {
        console.warn("Mammoth conversion warnings:", msgs);
      }

      // Check current editor markdown content
      let currentMd = "";
      if (activeEditor) {
        activeEditor.getEditorState().read(() => {
          const root = $getRoot();
          currentMd = root.getTextContent().trim();
        });
      }

      if (currentMd) {
        setPendingMarkdown(convertedMd);
        setConfirmOpen(true);
      } else {
        insertMarkdown(convertedMd);
        toast.success("فایل Word با موفقیت وارد شد.");
      }
    } catch (err: any) {
      console.error("Failed to import Word document:", err);
      toast.error("خطا در تبدیل فایل Word. لطفا فایل دیگری را امتحان کنید.");
    } finally {
      setIsLoading(false);
      if (fileInputRef.current) fileInputRef.current.value = "";
    }
  };

  const handleConfirmReplace = () => {
    if (activeEditor) {
      activeEditor.update(() => {
        const root = $getRoot();
        root.clear();
      });
    }
    insertMarkdown(pendingMarkdown);
    setConfirmOpen(false);
    setPendingMarkdown("");
    toast.success("محتوای ویرایشگر با فایل Word جایگزین شد.");
  };

  return (
    <>
      <Tooltip>
        <TooltipTrigger asChild>
          <button
            type="button"
            disabled={isLoading}
            onClick={() => fileInputRef.current?.click()}
            className="flex items-center justify-center gap-1 h-8 px-2.5 rounded text-xs font-medium text-gray-700 hover:bg-gray-100 active:bg-gray-200 transition-colors focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-primary disabled:opacity-50"
          >
            <FileUp className="h-4 w-4" />
            <span>Word</span>
          </button>
        </TooltipTrigger>
        <TooltipContent>وارد کردن فایل Word (.docx)</TooltipContent>
      </Tooltip>

      <input
        ref={fileInputRef}
        type="file"
        accept=".docx,application/vnd.openxmlformats-officedocument.wordprocessingml.document"
        className="hidden"
        onChange={handleFileChange}
      />

      <Dialog open={confirmOpen} onOpenChange={setConfirmOpen}>
        <DialogContent className="sm:max-w-md bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 rounded-lg p-6 shadow-lg z-50">
          <DialogHeader className="mb-2">
            <DialogTitle className="text-right text-base font-bold text-foreground">
              تایید جایگزینی محتوا
            </DialogTitle>
            <DialogDescription className="text-right text-xs text-muted-foreground mt-1">
              ویرایشگر در حال حاضر دارای محتوا است. آیا می‌خواهید محتوای موجود با فایل Word جایگزین شود؟
            </DialogDescription>
          </DialogHeader>

          {warnings.length > 0 && (
            <div className="bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-900 rounded p-2.5 text-xs text-amber-800 dark:text-amber-300 text-right space-y-1">
              <span className="font-semibold block">هشدارهای تبدیل:</span>
              <ul className="list-disc list-inside space-y-0.5 max-h-24 overflow-y-auto">
                {warnings.map((w, idx) => (
                  <li key={idx}>{w}</li>
                ))}
              </ul>
            </div>
          )}

          <DialogFooter className="mt-4 flex gap-2 justify-end">
            <Button
              variant="outline"
              onClick={() => {
                setConfirmOpen(false);
                setPendingMarkdown("");
              }}
              className="text-xs h-9"
            >
              انصراف
            </Button>
            <Button onClick={handleConfirmReplace} className="text-xs h-9">
              جایگزینی محتوا
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
};

// Toolbar button to insert media/files/images from Media Library
const InsertMediaButton: FC = () => {
  const [open, setOpen] = useState(false);
  const [configOpen, setConfigOpen] = useState(false);
  const [pendingUrl, setPendingUrl] = useState("");
  const [pendingFilename, setPendingFilename] = useState("");

  // Image styling configuration states
  const [align, setAlign] = useState<"left" | "center" | "right">("center");
  const [border, setBorder] = useState<"none" | "thin" | "medium" | "thick">(
    "none",
  );
  const [rounded, setRounded] = useState<"none" | "sm" | "md" | "lg" | "full">(
    "none",
  );
  const [shadow, setShadow] = useState<"none" | "sm" | "md" | "lg" | "xl">(
    "none",
  );
  const [isInline, setIsInline] = useState<boolean>(false);

  const insertMarkdown = usePublisher(insertMarkdown$);

  const handleSelect = (url: string) => {
    const filename = url.split("/").pop() || "file";
    const isImg = /\.(jpg|jpeg|png|gif|webp|svg|bmp|tiff|ico)$/i.test(filename);

    if (isImg) {
      setPendingUrl(url);
      setPendingFilename(filename);
      // Reset image config defaults
      setAlign("center");
      setBorder("none");
      setRounded("none");
      setShadow("none");
      setIsInline(false);

      setConfigOpen(true);
    } else {
      insertMarkdown(`\n[${filename}](${url})\n`);
    }
  };

  const handleInsertWithConfig = () => {
    if (!pendingUrl) return;

    const params = new URLSearchParams();
    params.set("align", align);
    params.set("border", border);
    params.set("rounded", rounded);
    params.set("shadow", shadow);
    params.set("inline", String(isInline));

    const finalUrl = `${pendingUrl}?${params.toString()}`;
    insertMarkdown(`\n![${pendingFilename}](${finalUrl})\n`);

    setConfigOpen(false);
    setPendingUrl("");
    setPendingFilename("");
  };

  return (
    <>
      <Tooltip>
        <TooltipTrigger asChild>
          <button
            type="button"
            onClick={() => setOpen(true)}
            className="flex items-center justify-center gap-1 h-8 px-2.5 rounded text-xs font-medium text-gray-700 hover:bg-gray-100 active:bg-gray-200 transition-colors focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-primary"
          >
            <ImageIcon className="h-4 w-4" />
            <span>رسانه</span>
          </button>
        </TooltipTrigger>
        <TooltipContent>درج تصویر یا فایل (رسانه)</TooltipContent>
      </Tooltip>

      <MediaPicker open={open} onOpenChange={setOpen} onSelect={handleSelect} />

      <Dialog open={configOpen} onOpenChange={setConfigOpen}>
        <DialogContent className="sm:max-w-md bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 rounded-lg p-6 shadow-lg z-50">
          <DialogHeader className="mb-4">
            <DialogTitle className="text-right text-base font-bold text-foreground">
              تنظیمات تصویر
            </DialogTitle>
            <DialogDescription className="text-right text-xs text-muted-foreground mt-1">
              تنظیمات نحوه نمایش و استایل تصویر انتخابی را مشخص کنید.
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-4 text-right font-sans" dir="rtl">
            {/* Inline Checkbox */}
            <div className="flex items-center justify-between py-2 border-b border-gray-100 dark:border-neutral-800">
              <label
                htmlFor="is-inline"
                className="text-xs font-medium text-muted-foreground"
              >
                نمایش درون‌خطی (Inline)
              </label>
              <input
                id="is-inline"
                type="checkbox"
                checked={isInline}
                onChange={(e) => setIsInline(e.target.checked)}
                className="h-4 w-4 rounded border-gray-300 text-primary focus:ring-primary accent-primary cursor-pointer"
              />
            </div>

            {/* Alignment Select */}
            {!isInline && (
              <div className="flex flex-col gap-1.5">
                <label className="text-xs font-medium text-muted-foreground">
                  چینش تصویر
                </label>
                <Select
                  value={align}
                  onValueChange={(val: any) => setAlign(val)}
                >
                  <SelectTrigger className="w-full h-9 text-xs">
                    <SelectValue placeholder="انتخاب چینش" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="right" className="text-xs">
                      راست
                    </SelectItem>
                    <SelectItem value="center" className="text-xs">
                      وسط
                    </SelectItem>
                    <SelectItem value="left" className="text-xs">
                      چپ
                    </SelectItem>
                  </SelectContent>
                </Select>
              </div>
            )}

            {/* Border Select */}
            <div className="flex flex-col gap-1.5">
              <label className="text-xs font-medium text-muted-foreground">
                حاشیه (Border)
              </label>
              <Select
                value={border}
                onValueChange={(val: any) => setBorder(val)}
              >
                <SelectTrigger className="w-full h-9 text-xs">
                  <SelectValue placeholder="انتخاب حاشیه" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="none" className="text-xs font-sans">
                    بدون حاشیه
                  </SelectItem>
                  <SelectItem value="thin" className="text-xs font-sans">
                    باریک (Thin)
                  </SelectItem>
                  <SelectItem value="medium" className="text-xs font-sans">
                    متوسط (Medium)
                  </SelectItem>
                  <SelectItem value="thick" className="text-xs font-sans">
                    ضخیم (Thick)
                  </SelectItem>
                </SelectContent>
              </Select>
            </div>

            {/* Border Radius Select */}
            <div className="flex flex-col gap-1.5">
              <label className="text-xs font-medium text-muted-foreground">
                گردی لبه‌ها (Border Radius)
              </label>
              <Select
                value={rounded}
                onValueChange={(val: any) => setRounded(val)}
              >
                <SelectTrigger className="w-full h-9 text-xs">
                  <SelectValue placeholder="انتخاب گردی لبه" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="none" className="text-xs font-sans">
                    تیز (بدون گردی)
                  </SelectItem>
                  <SelectItem value="sm" className="text-xs font-sans">
                    کم (Small)
                  </SelectItem>
                  <SelectItem value="md" className="text-xs font-sans">
                    متوسط (Medium)
                  </SelectItem>
                  <SelectItem value="lg" className="text-xs font-sans">
                    زیاد (Large)
                  </SelectItem>
                  <SelectItem value="full" className="text-xs font-sans">
                    دایره کامل (Full)
                  </SelectItem>
                </SelectContent>
              </Select>
            </div>

            {/* Shadow Select */}
            <div className="flex flex-col gap-1.5">
              <label className="text-xs font-medium text-muted-foreground">
                سایه (Shadow)
              </label>
              <Select
                value={shadow}
                onValueChange={(val: any) => setShadow(val)}
              >
                <SelectTrigger className="w-full h-9 text-xs">
                  <SelectValue placeholder="انتخاب سایه" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="none" className="text-xs font-sans">
                    بدون سایه
                  </SelectItem>
                  <SelectItem value="sm" className="text-xs font-sans">
                    سایه خفیف (Small)
                  </SelectItem>
                  <SelectItem value="md" className="text-xs font-sans">
                    سایه متوسط (Medium)
                  </SelectItem>
                  <SelectItem value="lg" className="text-xs font-sans">
                    سایه مشخص (Large)
                  </SelectItem>
                  <SelectItem value="xl" className="text-xs font-sans">
                    سایه بزرگ (Extra Large)
                  </SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>

          <DialogFooter className="mt-6 flex gap-2 justify-end">
            <Button
              variant="outline"
              onClick={() => setConfigOpen(false)}
              className="text-xs h-9"
            >
              انصراف
            </Button>
            <Button onClick={handleInsertWithConfig} className="text-xs h-9">
              درج در متن
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
};

// Custom Font Size Dropdown Component
const FontSizeSelector: FC<{ activeEditor: any; currentFontSize: string }> = ({
  activeEditor,
  currentFontSize,
}) => {
  const value =
    FONT_SIZES.find((f) => f.value === currentFontSize)?.value || "";

  return (
    <Select
      value={value}
      onValueChange={(val) => {
        activeEditor?.update(() => {
          const selection = $getSelection();
          if ($isRangeSelection(selection)) {
            $patchStyleText(selection, { "font-size": val });
          }
        });
      }}
    >
      <SelectTrigger size="sm" className="w-20 h-8 text-xs font-sans">
        <SelectValue placeholder="اندازه" />
      </SelectTrigger>
      <SelectContent>
        {FONT_SIZES.map((f) => (
          <SelectItem
            key={f.value}
            value={f.value}
            className="text-xs font-sans"
          >
            {f.label}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
};

// Custom Search Component
const SearchToggle: FC = () => {
  const {
    next,
    prev,
    total,
    cursor,
    setSearch,
    search,
    isSearchOpen,
    toggleSearch,
    closeSearch,
    replace,
    replaceAll,
  } = useEditorSearch();

  const [replaceText, setReplaceText] = useState("");
  const [showReplace, setShowReplace] = useState(false);

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "Enter") {
      e.preventDefault();
      if (e.shiftKey) {
        prev();
      } else {
        next();
      }
    } else if (e.key === "Escape") {
      closeSearch();
    }
  };

  return (
    <Popover open={isSearchOpen} onOpenChange={(open) => !open && closeSearch()}>
      <Tooltip>
        <TooltipTrigger asChild>
          <PopoverTrigger asChild>
            <button
              type="button"
              onClick={toggleSearch}
              className={cn(
                "flex items-center justify-center h-8 w-8 rounded text-gray-700 hover:bg-gray-100 active:bg-gray-200 transition-colors focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-primary",
                isSearchOpen && "bg-gray-100 dark:bg-neutral-800 text-primary",
              )}
            >
              <Search className="h-4 w-4" />
            </button>
          </PopoverTrigger>
        </TooltipTrigger>
        <TooltipContent>جستجو و جایگزینی (Ctrl+F)</TooltipContent>
      </Tooltip>
      <PopoverContent
        align="start"
        className="w-84 p-3 bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 rounded-lg shadow-lg z-50 text-xs font-sans space-y-2"
      >
        <div className="flex items-center gap-1.5">
          <div className="relative flex-1">
            <input
              type="text"
              value={search || ""}
              onChange={(e) => setSearch(e.target.value)}
              onKeyDown={handleKeyDown}
              placeholder="جستجو (Regex/متن)..."
              className="w-full h-8 pl-16 pr-7 rounded border border-neutral-300 dark:border-neutral-700 bg-transparent text-xs focus:outline-none focus:ring-1 focus:ring-primary"
              dir="auto"
              autoFocus
            />
            {search && (
              <button
                type="button"
                onClick={() => setSearch("")}
                className="absolute right-2 top-1/2 -translate-y-1/2 text-neutral-400 hover:text-neutral-600 dark:hover:text-neutral-200"
                title="پاک کردن"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            )}
            {total > 0 ? (
              <span className="absolute left-2 top-1/2 -translate-y-1/2 text-[10px] text-muted-foreground select-none">
                {cursor} از {total}
              </span>
            ) : search ? (
              <span className="absolute left-2 top-1/2 -translate-y-1/2 text-[10px] text-muted-foreground select-none">
                0 نتیجه
              </span>
            ) : null}
          </div>

          <button
            type="button"
            onClick={prev}
            disabled={total === 0}
            className="h-8 w-8 flex items-center justify-center rounded border border-neutral-200 dark:border-neutral-700 hover:bg-neutral-100 dark:hover:bg-neutral-800 disabled:opacity-40"
            title="قبلی (Shift+Enter)"
          >
            <ChevronUp className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            onClick={next}
            disabled={total === 0}
            className="h-8 w-8 flex items-center justify-center rounded border border-neutral-200 dark:border-neutral-700 hover:bg-neutral-100 dark:hover:bg-neutral-800 disabled:opacity-40"
            title="بعدی (Enter)"
          >
            <ChevronDown className="h-3.5 w-3.5" />
          </button>

          <button
            type="button"
            onClick={() => setShowReplace(!showReplace)}
            className={cn(
              "h-8 px-2 flex items-center justify-center rounded border border-neutral-200 dark:border-neutral-700 hover:bg-neutral-100 dark:hover:bg-neutral-800 text-[11px]",
              showReplace && "bg-neutral-100 dark:bg-neutral-800 text-primary font-medium",
            )}
            title="جایگزینی"
          >
            جایگزینی
          </button>
        </div>

        {showReplace && (
          <div className="flex items-center gap-1.5 pt-1.5 border-t border-neutral-100 dark:border-neutral-800">
            <input
              type="text"
              value={replaceText}
              onChange={(e) => setReplaceText(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter" && total > 0) {
                  e.preventDefault();
                  replace(replaceText);
                }
              }}
              placeholder="جایگزینی با..."
              className="flex-1 h-8 px-2 rounded border border-neutral-300 dark:border-neutral-700 bg-transparent text-xs focus:outline-none focus:ring-1 focus:ring-primary"
              dir="auto"
            />
            <button
              type="button"
              onClick={() => replace(replaceText)}
              disabled={total === 0}
              className="h-8 px-2 flex items-center justify-center gap-1 rounded border border-neutral-200 dark:border-neutral-700 hover:bg-neutral-100 dark:hover:bg-neutral-800 text-[11px] disabled:opacity-40"
              title="جایگزینی این مورد"
            >
              <Replace className="h-3.5 w-3.5" />
              <span>تک</span>
            </button>
            <button
              type="button"
              onClick={() => replaceAll(replaceText)}
              disabled={total === 0}
              className="h-8 px-2 flex items-center justify-center gap-1 rounded border border-neutral-200 dark:border-neutral-700 hover:bg-neutral-100 dark:hover:bg-neutral-800 text-[11px] disabled:opacity-40"
              title="جایگزینی همه موارد"
            >
              <ReplaceAll className="h-3.5 w-3.5" />
              <span>همه</span>
            </button>
          </div>
        )}
      </PopoverContent>
    </Popover>
  );
};

// Toolbar button to insert a LaTeX math block
const InsertMathBlock: FC = () => {
  const insertMarkdown = usePublisher(insertMarkdown$);

  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <button
          type="button"
          onClick={() => {
            insertMarkdown("\n```math\nE = mc^2\n```\n");
          }}
          className="flex items-center justify-center gap-1 h-8 px-2.5 rounded text-xs font-medium text-gray-700 hover:bg-gray-100 active:bg-gray-200 transition-colors focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-primary"
        >
          <Sigma className="h-4 w-4" />
          <span>فرمول</span>
        </button>
      </TooltipTrigger>
      <TooltipContent>درج فرمول ریاضی (LaTeX)</TooltipContent>
    </Tooltip>
  );
};

// Toolbar button to open AI SVG Generator dialog
const InsertSvgButton: FC = () => {
  const [open, setOpen] = useState(false);
  const insertMarkdown = usePublisher(insertMarkdown$);

  return (
    <>
      <Tooltip>
        <TooltipTrigger asChild>
          <button
            type="button"
            onClick={() => setOpen(true)}
            className="flex items-center justify-center gap-1 h-8 px-2.5 rounded text-xs font-medium text-gray-700 hover:bg-gray-100 active:bg-gray-200 transition-colors focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-primary"
          >
            <Sparkles className="h-3.5 w-3.5 text-primary" />
            <span>وکتور SVG</span>
          </button>
        </TooltipTrigger>
        <TooltipContent>طراحی و درج وکتور هوشمند با هوش مصنوعی</TooltipContent>
      </Tooltip>

      <AISvgDialog
        open={open}
        onOpenChange={setOpen}
        onInsert={(md) => insertMarkdown(md)}
      />
    </>
  );
};

// Gurx Cell for HTML Mode State
export const isHtmlMode$ = Cell<boolean>(false);

// Custom Plugin for HTML Source Mode Extension
export const htmlModePlugin = realmPlugin<{ isHtmlMode?: boolean }>({
  init(realm) {
    realm.pub(isHtmlMode$, false);
  },
  update(realm, params) {
    if (params?.isHtmlMode !== undefined) {
      realm.pub(isHtmlMode$, params.isHtmlMode);
    }
  },
});

// Custom Toolbar Button to Toggle HTML Mode
export const HTMLModeToggle: FC = () => {
  const isHtmlMode = useCellValue(isHtmlMode$);
  const setHtmlMode = usePublisher(isHtmlMode$);
  const viewMode = useCellValue(viewMode$);

  const disabled = viewMode !== "rich-text";

  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <button
          type="button"
          disabled={disabled}
          onClick={() => setHtmlMode(!isHtmlMode)}
          className={cn(
            "flex items-center justify-center h-8 w-8 rounded text-gray-700 hover:bg-gray-100 active:bg-gray-200 transition-colors focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-primary disabled:opacity-40",
            isHtmlMode && "bg-gray-100 dark:bg-neutral-800 text-primary",
          )}
        >
          <Code2 className="h-4 w-4" />
        </button>
      </TooltipTrigger>
      <TooltipContent>حالت سورس HTML</TooltipContent>
    </Tooltip>
  );
};

// Custom Fullscreen Toggle button component
const FullscreenToggle: FC<{ isFullscreen: boolean; onToggle: () => void }> = ({
  isFullscreen,
  onToggle,
}) => {
  const Icon = isFullscreen ? Minimize2 : Maximize2;
  const label = isFullscreen ? "خروج از تمام صفحه" : "تمام صفحه";

  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <button
          type="button"
          onClick={onToggle}
          className="flex items-center justify-center h-8 w-8 rounded text-gray-700 hover:bg-gray-100 active:bg-gray-200 transition-colors focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-primary"
        >
          <Icon className="h-4 w-4" />
        </button>
      </TooltipTrigger>
      <TooltipContent>{label}</TooltipContent>
    </Tooltip>
  );
};

// Consolidated custom toolbar contents wrapper to hook into Lexical selection updates
const CustomToolbar: FC<{
  isFullscreen: boolean;
  setIsFullscreen: (val: boolean) => void;
}> = ({ isFullscreen, setIsFullscreen }) => {
  const [activeEditor] = useCellValues(activeEditor$);
  const [currentColor, setCurrentColor] = useState<string>("");
  const [currentBgColor, setCurrentBgColor] = useState<string>("");
  const [currentFont, setCurrentFont] = useState<string>("");
  const [currentFontSize, setCurrentFontSize] = useState<string>("");

  useEffect(() => {
    if (!activeEditor) return;
    return activeEditor.registerUpdateListener(({ editorState }) => {
      editorState.read(() => {
        const selection = $getSelection();
        if ($isRangeSelection(selection)) {
          setCurrentColor(
            $getSelectionStyleValueForProperty(selection, "color", ""),
          );
          setCurrentBgColor(
            $getSelectionStyleValueForProperty(
              selection,
              "background-color",
              "",
            ),
          );
          setCurrentFont(
            $getSelectionStyleValueForProperty(selection, "font-family", ""),
          );
          setCurrentFontSize(
            $getSelectionStyleValueForProperty(selection, "font-size", ""),
          );
        }
      });
    });
  }, [activeEditor]);

  return (
    <DiffSourceToggleWrapper>
      <UndoRedo />
      <div className="h-4 w-px bg-gray-200 dark:bg-neutral-800 my-auto mx-1" />
      <BlockTypeSelect />
      <div className="h-4 w-px bg-gray-200 dark:bg-neutral-800 my-auto mx-1" />
      <Tooltip>
        <TooltipTrigger asChild>
          <div>
            <FontFamilySelector
              activeEditor={activeEditor}
              currentFont={currentFont}
            />
          </div>
        </TooltipTrigger>
        <TooltipContent>قلم (Font Family)</TooltipContent>
      </Tooltip>
      <Tooltip>
        <TooltipTrigger asChild>
          <div>
            <FontSizeSelector
              activeEditor={activeEditor}
              currentFontSize={currentFontSize}
            />
          </div>
        </TooltipTrigger>
        <TooltipContent>اندازه قلم (Font Size)</TooltipContent>
      </Tooltip>
      <div className="h-4 w-px bg-gray-200 dark:bg-neutral-800 my-auto mx-1" />
      <BoldItalicUnderlineToggles />
      <TextColorPicker
        activeEditor={activeEditor}
        currentColor={currentColor}
      />
      <HighlightPicker
        activeEditor={activeEditor}
        currentBgColor={currentBgColor}
      />
      <div className="h-4 w-px bg-gray-200 dark:bg-neutral-800 my-auto mx-1" />
      <ListsToggle />
      <div className="h-4 w-px bg-gray-200 dark:bg-neutral-800 my-auto mx-1" />
      <CreateLink />
      <InsertTable />
      <InsertAdmonition />
      <CodeToggle />
      <InsertCodeBlock />
      <InsertMathBlock />
      <InsertSvgButton />
      <InsertMediaButton />
      <ImportWordButton />
      <div className="h-4 w-px bg-gray-200 dark:bg-neutral-800 my-auto mx-1" />
      <HTMLModeToggle />
      <SearchToggle />
      <FullscreenToggle
        isFullscreen={isFullscreen}
        onToggle={() => setIsFullscreen(!isFullscreen)}
      />
    </DiffSourceToggleWrapper>
  );
};

export interface InitializedMDXEditorProps {
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
}

// Client component isolated from SSR
export const InitializedMDXEditor = forwardRef<
  MDXEditorMethods,
  InitializedMDXEditorProps
>(
  (
    {
      value,
      onChange,
      placeholder = "شروع به نوشتن کنید یا از فرمول‌ها استفاده کنید...",
    },
    ref,
  ) => {
    const [isFullscreen, setIsFullscreen] = useState(false);
    const { words, chars } = getCounts(value);

    useEffect(() => {
      if (isFullscreen) {
        document.body.classList.add("editor-fullscreen-active");
      } else {
        document.body.classList.remove("editor-fullscreen-active");
      }
      return () => {
        document.body.classList.remove("editor-fullscreen-active");
      };
    }, [isFullscreen]);

    return (
      <div
        className={cn(
          "border border-gray-300 dark:border-neutral-800 rounded-md prose max-w-none flex flex-col bg-background transition-shadow duration-150 focus-within:ring-2 focus-within:ring-primary/40 focus-within:border-primary/50 text-right",
          isFullscreen ? "my-editor-fullscreen" : "relative",
        )}
        dir="rtl"
      >
        <div className="my-editor-container relative flex flex-col flex-1 min-h-0 text-right" dir="rtl">
          <MDXEditor
            ref={ref}
            markdown={value}
            onChange={onChange}
            placeholder={placeholder}
            plugins={[
              htmlModePlugin(),
              headingsPlugin(),
              listsPlugin(),
              quotePlugin(),
              thematicBreakPlugin(),
              markdownShortcutPlugin(),
              tablePlugin(),
              linkPlugin(),
              linkDialogPlugin(),
              imagePlugin(),
              directivesPlugin({
                directiveDescriptors: [AdmonitionDirectiveDescriptor],
              }),
              searchPlugin({
                searchHighlightClass: "bg-yellow-200 dark:bg-yellow-900/60 text-black dark:text-yellow-200",
                focusSearchHighlightClass: "bg-pink-400 dark:bg-pink-700 text-white",
              }),
              codeBlockPlugin({
                codeBlockEditorDescriptors: [
                  {
                    priority: 100,
                    match: (language) => language === "mermaid",
                    Editor: MermaidBlockEditor,
                  },
                  {
                    priority: 100,
                    match: (language) =>
                      language === "math" || language === "latex",
                    Editor: MathBlockEditor,
                  },
                  {
                    priority: 100,
                    match: (language) => language === "svg",
                    Editor: SvgBlockEditor,
                  },
                ],
              }),
              codeMirrorPlugin({
                codeBlockLanguages: {
                  js: "JavaScript",
                  ts: "TypeScript",
                  tsx: "React TypeScript",
                  python: "Python",
                  css: "CSS",
                  html: "HTML",
                  mermaid: "Mermaid",
                  math: "Math (LaTeX)",
                  latex: "LaTeX",
                  svg: "SVG Vector",
                },
              }),
              diffSourcePlugin({
                diffMarkdown: value,
                viewMode: "rich-text",
                readOnlyDiff: true,
              }),
              toolbarPlugin({
                toolbarContents: () => (
                  <>
                    <HTMLEditorView />
                    <CustomToolbar
                      isFullscreen={isFullscreen}
                      setIsFullscreen={setIsFullscreen}
                    />
                  </>
                ),
              }),
            ]}
            contentEditableClassName={cn(
              "outline-none p-4 font-sans text-neutral-800 dark:text-neutral-200 min-h-full",
              !isFullscreen && "min-h-[200px]",
            )}
          />
        </div>

        {/* Footer bar displaying word and character counts */}
        <div className="flex items-center justify-between border-t border-gray-200 dark:border-neutral-800 px-4 py-2 text-[11px] text-muted-foreground bg-gray-50/50 dark:bg-neutral-900/50 rounded-b-md select-none font-sans mt-auto">
          <div className="flex gap-4">
            <span>تعداد کلمات: {words}</span>
            <span>تعداد کاراکترها: {chars}</span>
          </div>
          {isFullscreen && (
            <span className="text-[10px] text-primary/70">
              حالت تمام صفحه فعال است (ESC برای خروج)
            </span>
          )}
        </div>

        {/* Escape key listener for exiting fullscreen */}
        {isFullscreen && (
          <FullscreenEscapeListener onEscape={() => setIsFullscreen(false)} />
        )}
      </div>
    );
  },
);

InitializedMDXEditor.displayName = "InitializedMDXEditor";

// CodeMirror-based HTML source editor that converts Lexical content to/from HTML
const HTMLEditorView: FC = () => {
  const isHtmlMode = useCellValue(isHtmlMode$);
  const [activeEditor] = useCellValues(activeEditor$);
  const containerRef = useRef<HTMLDivElement>(null);
  const cmViewRef = useRef<CMEditorView | null>(null);
  // Store the HTML snapshot taken when entering HTML mode
  const htmlSnapshotRef = useRef<string>("");
  const prevIsHtmlMode = useRef(false);

  // Handle transitions between HTML mode and rich-text mode
  useEffect(() => {
    if (isHtmlMode && !prevIsHtmlMode.current && activeEditor) {
      // Entering HTML mode: read HTML from Lexical
      activeEditor.getEditorState().read(() => {
        const htmlString = $generateHtmlFromNodes(activeEditor, null);
        htmlSnapshotRef.current = htmlString;
      });
    } else if (!isHtmlMode && prevIsHtmlMode.current && activeEditor && htmlSnapshotRef.current) {
      // Exiting HTML mode: parse HTML back into Lexical
      const htmlString = htmlSnapshotRef.current;
      activeEditor.update(() => {
        const parser = new DOMParser();
        const dom = parser.parseFromString(htmlString, "text/html");
        const nodes = $generateNodesFromDOM(activeEditor, dom);
        const root = $getRoot();
        root.clear();
        root.selectEnd();
        $insertNodes(nodes);
      });
    }
    prevIsHtmlMode.current = isHtmlMode;
  }, [isHtmlMode, activeEditor]);

  // Initialize / destroy CodeMirror when HTML mode toggles
  useEffect(() => {
    if (!isHtmlMode || !containerRef.current) {
      if (cmViewRef.current) {
        cmViewRef.current.destroy();
        cmViewRef.current = null;
      }
      return;
    }

    // Create CodeMirror with the HTML snapshot
    const updateListener = CMEditorView.updateListener.of((update) => {
      if (update.docChanged) {
        htmlSnapshotRef.current = update.state.doc.toString();
      }
    });

    const cmTheme = CMEditorView.theme({
      "&": {
        height: "100%",
        fontSize: "13px",
        backgroundColor: "transparent",
      },
      ".cm-scroller": {
        overflow: "auto",
        fontFamily: "'Consolas', 'Monaco', 'Courier New', monospace",
      },
      ".cm-content": {
        caretColor: "var(--foreground)",
        color: "var(--foreground)",
      },
      ".cm-gutters": {
        backgroundColor: "transparent",
        borderRight: "1px solid var(--border)",
        color: "var(--muted-foreground)",
      },
      ".cm-activeLineGutter": {
        backgroundColor: "var(--accent)",
      },
      ".cm-activeLine": {
        backgroundColor: "color-mix(in srgb, var(--accent) 20%, transparent)",
      },
      "&.cm-focused .cm-cursor": {
        borderLeftColor: "var(--foreground)",
      },
      "&.cm-focused .cm-selectionBackground, .cm-selectionBackground": {
        backgroundColor: "color-mix(in srgb, var(--primary) 25%, transparent)",
      },
    });

    const state = CMEditorState.create({
      doc: htmlSnapshotRef.current,
      extensions: [
        lineNumbers(),
        history(),
        foldGutter(),
        bracketMatching(),
        syntaxHighlighting(defaultHighlightStyle, { fallback: true }),
        htmlLang({ selfClosingTags: true }),
        keymap.of([...defaultKeymap, ...historyKeymap]),
        updateListener,
        cmTheme,
        CMEditorView.lineWrapping,
      ],
    });

    cmViewRef.current = new CMEditorView({
      state,
      parent: containerRef.current,
    });

    // Focus the CodeMirror editor
    cmViewRef.current.focus();

    return () => {
      cmViewRef.current?.destroy();
      cmViewRef.current = null;
    };
    // Only run when isHtmlMode changes
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isHtmlMode]);

  if (!isHtmlMode) return null;

  return (
    <div className="absolute inset-0 z-30 bg-background flex flex-col">
      <div className="flex items-center justify-between border-b border-neutral-200 dark:border-neutral-800 px-4 py-1.5 text-xs text-muted-foreground bg-neutral-50 dark:bg-neutral-900 font-sans select-none">
        <span>ویرایش سورس HTML</span>
        <span className="text-[10px] opacity-60">تغییرات هنگام خروج از حالت HTML اعمال می‌شوند</span>
      </div>
      <div
        ref={containerRef}
        className="flex-1 min-h-0 overflow-hidden"
        dir="ltr"
      />
    </div>
  );
};
const FullscreenEscapeListener: FC<{ onEscape: () => void }> = ({
  onEscape,
}) => {
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        onEscape();
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [onEscape]);

  return null;
};

export default InitializedMDXEditor;
