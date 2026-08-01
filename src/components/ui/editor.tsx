'use client';

import '@mdxeditor/editor/style.css';
import { type FC, useEffect, useState } from 'react';
import dynamic from 'next/dynamic';
import { Sigma, Palette, Highlighter, Maximize2, Minimize2, Image as ImageIcon, FileText, Code2 } from 'lucide-react';
import { $getSelection, $isRangeSelection } from 'lexical';
import { $patchStyleText, $getSelectionStyleValueForProperty } from '@lexical/selection';
import { useCellValues } from '@mdxeditor/editor';
import { activeEditor$ } from '@mdxeditor/editor';

const MDXEditor = dynamic(
  () => import('@mdxeditor/editor').then((mod) => mod.MDXEditor),
  { ssr: false }
);

import {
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
} from '@mdxeditor/editor';

import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from '@/components/ui/tooltip';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { cn } from '@/lib/utils';
import { Tabs, TabsList, TabsTrigger, TabsContent } from '@/components/ui/tabs';

import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";

import MathBlockEditor from '@/components/admin/MathBlockEditor';
import MermaidBlockEditor from '@/components/admin/MermaidBlockEditor';
import { MediaPicker } from '@/components/admin/media-picker';

// Local colors & highlights presets
const COLORS = [
  { name: 'Default (مشکی)', value: '' },
  { name: 'خاکستری', value: '#4b5563' },
  { name: 'قرمز', value: '#dc2626' },
  { name: 'آبی', value: '#2563eb' },
  { name: 'سبز', value: '#16a34a' },
  { name: 'زرد', value: '#ca8a04' },
  { name: 'نارنجی', value: '#ea580c' },
  { name: 'بنفش', value: '#9333ea' },
];

const HIGHLIGHTS = [
  { name: 'No Highlight (بدون رنگ)', value: '' },
  { name: 'زرد', value: '#fef08a' },
  { name: 'سبز', value: '#bbf7d0' },
  { name: 'آبی', value: '#bfdbfe' },
  { name: 'صورتی', value: '#fbcfe8' },
  { name: 'نارنجی', value: '#fed7aa' },
];

const FONTS = [
  { label: 'Default (پیش‌فرض)', value: '' },
  { label: 'ایران سنس', value: 'IRANSans' },
  { label: 'Monospace (کد)', value: 'monospace' },
  { label: 'Serif (کتابی)', value: 'serif' },
  { label: 'Tahoma (تاهما)', value: 'Tahoma' },
];

const FONT_SIZES = [
  { label: 'Default', value: '' },
  { label: '12px', value: '12px' },
  { label: '14px', value: '14px' },
  { label: '16px', value: '16px' },
  { label: '18px', value: '18px' },
  { label: '20px', value: '20px' },
  { label: '24px', value: '24px' },
  { label: '28px', value: '28px' },
  { label: '32px', value: '32px' },
];

// Helper to count words and characters
const getCounts = (md: string) => {
  if (!md) return { words: 0, chars: 0 };
  const textWithoutMarkdown = md
    .replace(/\[([^\]]+)\]\([^)]+\)/g, '$1') // replace links with anchor text
    .replace(/[#*_\-`~>]/g, '') // strip simple md syntax
    .trim();
  const words = textWithoutMarkdown ? textWithoutMarkdown.split(/\s+/).filter(Boolean).length : 0;
  const chars = md.length;
  return { words, chars };
};

// Custom Text Color Picker Component
const TextColorPicker: FC<{ activeEditor: any; currentColor: string }> = ({ activeEditor, currentColor }) => {
  return (
    <Popover>
      <Tooltip>
        <TooltipTrigger asChild>
          <PopoverTrigger asChild>
            <button
              type="button"
              className="flex items-center justify-center h-8 w-8 rounded text-gray-700 hover:bg-gray-100 active:bg-gray-200 transition-colors focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-primary"
            >
              <Palette className="h-4 w-4" style={{ color: currentColor || undefined }} />
            </button>
          </PopoverTrigger>
        </TooltipTrigger>
        <TooltipContent>رنگ متن</TooltipContent>
      </Tooltip>
      <PopoverContent className="w-48 p-2 bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 rounded-md shadow-md z-50">
        <span className="block text-[10px] text-neutral-400 mb-1.5 px-1">رنگ متن:</span>
        <div className="flex flex-wrap gap-1">
          {COLORS.map((c) => (
            <button
              key={c.value}
              type="button"
              className={cn(
                "w-6 h-6 rounded-full border border-gray-200 dark:border-neutral-700 cursor-pointer focus:outline-none focus:ring-2 focus:ring-primary flex items-center justify-center overflow-hidden",
                c.value === '' && "bg-neutral-100 dark:bg-neutral-800"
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
              {c.value === '' && <span className="text-[10px] text-gray-400">×</span>}
            </button>
          ))}
        </div>
      </PopoverContent>
    </Popover>
  );
};

// Custom Highlight/Background Picker Component
const HighlightPicker: FC<{ activeEditor: any; currentBgColor: string }> = ({ activeEditor, currentBgColor }) => {
  return (
    <Popover>
      <Tooltip>
        <TooltipTrigger asChild>
          <PopoverTrigger asChild>
            <button
              type="button"
              className="flex items-center justify-center h-8 w-8 rounded text-gray-700 hover:bg-gray-100 active:bg-gray-200 transition-colors focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-primary"
            >
              <Highlighter className="h-4 w-4" style={{ backgroundColor: currentBgColor || undefined }} />
            </button>
          </PopoverTrigger>
        </TooltipTrigger>
        <TooltipContent>رنگ پس‌زمینه (هایلایت)</TooltipContent>
      </Tooltip>
      <PopoverContent className="w-48 p-2 bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 rounded-md shadow-md z-50">
        <span className="block text-[10px] text-neutral-400 mb-1.5 px-1">رنگ پس‌زمینه:</span>
        <div className="flex flex-wrap gap-1">
          {HIGHLIGHTS.map((c) => (
            <button
              key={c.value}
              type="button"
              className={cn(
                "w-6 h-6 rounded-full border border-gray-200 dark:border-neutral-700 cursor-pointer focus:outline-none focus:ring-2 focus:ring-primary flex items-center justify-center overflow-hidden",
                c.value === '' && "bg-neutral-100 dark:bg-neutral-800"
              )}
              style={{ backgroundColor: c.value || undefined }}
              title={c.name}
              onClick={() => {
                activeEditor?.update(() => {
                  const selection = $getSelection();
                  if ($isRangeSelection(selection)) {
                    $patchStyleText(selection, { 'background-color': c.value });
                  }
                });
              }}
            >
              {c.value === '' && <span className="text-[10px] text-gray-400">×</span>}
            </button>
          ))}
        </div>
      </PopoverContent>
    </Popover>
  );
};

// Custom Font Family Dropdown Component
const FontFamilySelector: FC<{ activeEditor: any; currentFont: string }> = ({ activeEditor, currentFont }) => {
  const value = FONTS.find(f => f.value === currentFont || (f.value && currentFont.includes(f.value)))?.value || '';

  return (
    <Select
      value={value}
      onValueChange={(val) => {
        activeEditor?.update(() => {
          const selection = $getSelection();
          if ($isRangeSelection(selection)) {
            $patchStyleText(selection, { 'font-family': val });
          }
        });
      }}
    >
      <SelectTrigger size="sm" className="w-27.5 h-8 text-xs font-sans">
        <SelectValue placeholder="قلم" />
      </SelectTrigger>
      <SelectContent>
        {FONTS.map((f) => (
          <SelectItem key={f.value} value={f.value} className="text-xs font-sans">
            {f.label}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
};

// Toolbar button to insert media/files/images from Media Library
const InsertMediaButton: FC = () => {
  const [open, setOpen] = useState(false);
  const [configOpen, setConfigOpen] = useState(false);
  const [pendingUrl, setPendingUrl] = useState('');
  const [pendingFilename, setPendingFilename] = useState('');
  
  // Image styling configuration states
  const [align, setAlign] = useState<'left' | 'center' | 'right'>('center');
  const [border, setBorder] = useState<'none' | 'thin' | 'medium' | 'thick'>('none');
  const [rounded, setRounded] = useState<'none' | 'sm' | 'md' | 'lg' | 'full'>('none');
  const [shadow, setShadow] = useState<'none' | 'sm' | 'md' | 'lg' | 'xl'>('none');
  const [isInline, setIsInline] = useState<boolean>(false);

  const insertMarkdown = usePublisher(insertMarkdown$);

  const handleSelect = (url: string) => {
    const filename = url.split('/').pop() || 'file';
    const isImg = /\.(jpg|jpeg|png|gif|webp|svg|bmp|tiff|ico)$/i.test(filename);
    
    if (isImg) {
      setPendingUrl(url);
      setPendingFilename(filename);
      // Reset image config defaults
      setAlign('center');
      setBorder('none');
      setRounded('none');
      setShadow('none');
      setIsInline(false);
      
      setConfigOpen(true);
    } else {
      insertMarkdown(`\n[${filename}](${url})\n`);
    }
  };

  const handleInsertWithConfig = () => {
    if (!pendingUrl) return;
    
    const params = new URLSearchParams();
    params.set('align', align);
    params.set('border', border);
    params.set('rounded', rounded);
    params.set('shadow', shadow);
    params.set('inline', String(isInline));

    const finalUrl = `${pendingUrl}?${params.toString()}`;
    insertMarkdown(`\n![${pendingFilename}](${finalUrl})\n`);
    
    setConfigOpen(false);
    setPendingUrl('');
    setPendingFilename('');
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
      
      <MediaPicker
        open={open}
        onOpenChange={setOpen}
        onSelect={handleSelect}
      />

      <Dialog open={configOpen} onOpenChange={setConfigOpen}>
        <DialogContent className="sm:max-w-md bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 rounded-lg p-6 shadow-lg z-50">
          <DialogHeader className="mb-4">
            <DialogTitle className="text-right text-base font-bold text-foreground">تنظیمات تصویر</DialogTitle>
            <DialogDescription className="text-right text-xs text-muted-foreground mt-1">
              تنظیمات نحوه نمایش و استایل تصویر انتخابی را مشخص کنید.
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-4 text-right font-sans" dir="rtl">
            {/* Inline Checkbox */}
            <div className="flex items-center justify-between py-2 border-b border-gray-100 dark:border-neutral-800">
              <label htmlFor="is-inline" className="text-xs font-medium text-muted-foreground">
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
                <label className="text-xs font-medium text-muted-foreground">چینش تصویر</label>
                <Select value={align} onValueChange={(val: any) => setAlign(val)}>
                  <SelectTrigger className="w-full h-9 text-xs">
                    <SelectValue placeholder="انتخاب چینش" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="right" className="text-xs">راست</SelectItem>
                    <SelectItem value="center" className="text-xs">وسط</SelectItem>
                    <SelectItem value="left" className="text-xs">چپ</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            )}

            {/* Border Select */}
            <div className="flex flex-col gap-1.5">
              <label className="text-xs font-medium text-muted-foreground">حاشیه (Border)</label>
              <Select value={border} onValueChange={(val: any) => setBorder(val)}>
                <SelectTrigger className="w-full h-9 text-xs">
                  <SelectValue placeholder="انتخاب حاشیه" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="none" className="text-xs font-sans">بدون حاشیه</SelectItem>
                  <SelectItem value="thin" className="text-xs font-sans">باریک (Thin)</SelectItem>
                  <SelectItem value="medium" className="text-xs font-sans">متوسط (Medium)</SelectItem>
                  <SelectItem value="thick" className="text-xs font-sans">ضخیم (Thick)</SelectItem>
                </SelectContent>
              </Select>
            </div>

            {/* Border Radius Select */}
            <div className="flex flex-col gap-1.5">
              <label className="text-xs font-medium text-muted-foreground">گردی لبه‌ها (Border Radius)</label>
              <Select value={rounded} onValueChange={(val: any) => setRounded(val)}>
                <SelectTrigger className="w-full h-9 text-xs">
                  <SelectValue placeholder="انتخاب گردی لبه" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="none" className="text-xs font-sans">تیز (بدون گردی)</SelectItem>
                  <SelectItem value="sm" className="text-xs font-sans">کم (Small)</SelectItem>
                  <SelectItem value="md" className="text-xs font-sans">متوسط (Medium)</SelectItem>
                  <SelectItem value="lg" className="text-xs font-sans">زیاد (Large)</SelectItem>
                  <SelectItem value="full" className="text-xs font-sans">دایره کامل (Full)</SelectItem>
                </SelectContent>
              </Select>
            </div>

            {/* Shadow Select */}
            <div className="flex flex-col gap-1.5">
              <label className="text-xs font-medium text-muted-foreground">سایه (Shadow)</label>
              <Select value={shadow} onValueChange={(val: any) => setShadow(val)}>
                <SelectTrigger className="w-full h-9 text-xs">
                  <SelectValue placeholder="انتخاب سایه" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="none" className="text-xs font-sans">بدون سایه</SelectItem>
                  <SelectItem value="sm" className="text-xs font-sans">سایه خفیف (Small)</SelectItem>
                  <SelectItem value="md" className="text-xs font-sans">سایه متوسط (Medium)</SelectItem>
                  <SelectItem value="lg" className="text-xs font-sans">سایه مشخص (Large)</SelectItem>
                  <SelectItem value="xl" className="text-xs font-sans">سایه بزرگ (Extra Large)</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>

          <DialogFooter className="mt-6 flex gap-2 justify-end">
            <Button variant="outline" onClick={() => setConfigOpen(false)} className="text-xs h-9">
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
const FontSizeSelector: FC<{ activeEditor: any; currentFontSize: string }> = ({ activeEditor, currentFontSize }) => {
  const value = FONT_SIZES.find(f => f.value === currentFontSize)?.value || '';

  return (
    <Select
      value={value}
      onValueChange={(val) => {
        activeEditor?.update(() => {
          const selection = $getSelection();
          if ($isRangeSelection(selection)) {
            $patchStyleText(selection, { 'font-size': val });
          }
        });
      }}
    >
      <SelectTrigger size="sm" className="w-20 h-8 text-xs font-sans">
        <SelectValue placeholder="اندازه" />
      </SelectTrigger>
      <SelectContent>
        {FONT_SIZES.map((f) => (
          <SelectItem key={f.value} value={f.value} className="text-xs font-sans">
            {f.label}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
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
            insertMarkdown('\n```math\nE = mc^2\n```\n');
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

// Custom Fullscreen Toggle button component
const FullscreenToggle: FC<{ isFullscreen: boolean; onToggle: () => void }> = ({ isFullscreen, onToggle }) => {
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
      <TooltipContent>
        {label}
      </TooltipContent>
    </Tooltip>
  );
};

// Consolidated custom toolbar contents wrapper to hook into Lexical selection updates
const CustomToolbar: FC<{ isFullscreen: boolean; setIsFullscreen: (val: boolean) => void }> = ({ isFullscreen, setIsFullscreen }) => {
  const [activeEditor] = useCellValues(activeEditor$);
  const [currentColor, setCurrentColor] = useState<string>('');
  const [currentBgColor, setCurrentBgColor] = useState<string>('');
  const [currentFont, setCurrentFont] = useState<string>('');
  const [currentFontSize, setCurrentFontSize] = useState<string>('');

  useEffect(() => {
    if (!activeEditor) return;
    return activeEditor.registerUpdateListener(({ editorState }) => {
      editorState.read(() => {
        const selection = $getSelection();
        if ($isRangeSelection(selection)) {
          setCurrentColor($getSelectionStyleValueForProperty(selection, 'color', ''));
          setCurrentBgColor($getSelectionStyleValueForProperty(selection, 'background-color', ''));
          setCurrentFont($getSelectionStyleValueForProperty(selection, 'font-family', ''));
          setCurrentFontSize($getSelectionStyleValueForProperty(selection, 'font-size', ''));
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
            <FontFamilySelector activeEditor={activeEditor} currentFont={currentFont} />
          </div>
        </TooltipTrigger>
        <TooltipContent>قلم (Font Family)</TooltipContent>
      </Tooltip>
      <Tooltip>
        <TooltipTrigger asChild>
          <div>
            <FontSizeSelector activeEditor={activeEditor} currentFontSize={currentFontSize} />
          </div>
        </TooltipTrigger>
        <TooltipContent>اندازه قلم (Font Size)</TooltipContent>
      </Tooltip>
      <div className="h-4 w-px bg-gray-200 dark:bg-neutral-800 my-auto mx-1" />
      <BoldItalicUnderlineToggles />
      <TextColorPicker activeEditor={activeEditor} currentColor={currentColor} />
      <HighlightPicker activeEditor={activeEditor} currentBgColor={currentBgColor} />
      <div className="h-4 w-px bg-gray-200 dark:bg-neutral-800 my-auto mx-1" />
      <ListsToggle />
      <div className="h-4 w-px bg-gray-200 dark:bg-neutral-800 my-auto mx-1" />
      <CreateLink />
      <InsertTable />
      <CodeToggle />
      <InsertCodeBlock />
      <InsertMathBlock />
      <InsertMediaButton />
      <div className="h-4 w-px bg-gray-200 dark:bg-neutral-800 my-auto mx-1" />
      <FullscreenToggle isFullscreen={isFullscreen} onToggle={() => setIsFullscreen(!isFullscreen)} />
    </DiffSourceToggleWrapper>
  );
};

interface EditorProps {
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
}

const Editor: FC<EditorProps> = ({ value, onChange, placeholder = "شروع به نوشتن کنید یا از فرمول‌ها استفاده کنید..." }) => {
  const [activeTab, setActiveTab] = useState<'markdown' | 'html'>('markdown');
  const [isFullscreen, setIsFullscreen] = useState(false);
  const { words, chars } = getCounts(value);

  return (
    <div className={cn(
      "border border-gray-300 dark:border-neutral-800 rounded-md prose max-w-none flex flex-col bg-background transition-shadow duration-150 focus-within:ring-2 focus-within:ring-primary/40 focus-within:border-primary/50",
      isFullscreen ? "my-editor-fullscreen" : "relative"
    )}>
      {/* Switcher header */}
      <div className="flex items-center justify-between border-b border-gray-200 dark:border-neutral-800 px-4 py-2 bg-gray-50/50 dark:bg-neutral-900/50 select-none">
        <Tabs value={activeTab} onValueChange={(val) => setActiveTab(val)} className="w-fit">
          <TabsList className="h-8 p-0.5 bg-neutral-100 dark:bg-neutral-800">
            <TabsTrigger value="markdown" className="text-xs px-3 py-1 flex items-center gap-1.5 font-sans">
              <FileText className="h-3.5 w-3.5" />
              <span>ویرایشگر پیشرفته (Markdown)</span>
            </TabsTrigger>
            <TabsTrigger value="html" className="text-xs px-3 py-1 flex items-center gap-1.5 font-sans">
              <Code2 className="h-3.5 w-3.5" />
              <span>ویرایشگر کد (HTML)</span>
            </TabsTrigger>
          </TabsList>
        </Tabs>
      </div>

      <Tabs value={activeTab} className="flex-1 flex flex-col min-h-0">
        <TabsContent value="markdown" className="m-0 flex-1 flex flex-col min-h-0">
          <div className="my-editor-container flex flex-col flex-1 min-h-0">
            <MDXEditor
              markdown={value}
              onChange={onChange}
              placeholder={placeholder}
              plugins={[
                headingsPlugin(),
                listsPlugin(),
                quotePlugin(),
                thematicBreakPlugin(),
                markdownShortcutPlugin(),
                tablePlugin(),
                linkPlugin(),
                linkDialogPlugin(),
                imagePlugin(),
                codeBlockPlugin({
                  codeBlockEditorDescriptors: [
                    {
                      priority: 100,
                      match: (language) => language === 'mermaid',
                      Editor: MermaidBlockEditor,
                    },
                    {
                      priority: 100,
                      match: (language) => language === 'math' || language === 'latex',
                      Editor: MathBlockEditor,
                    }
                  ]
                }),
                codeMirrorPlugin({
                  codeBlockLanguages: {
                    js: 'JavaScript',
                    ts: 'TypeScript',
                    tsx: 'React TypeScript',
                    python: 'Python',
                    css: 'CSS',
                    html: 'HTML',
                    mermaid: 'Mermaid',
                    math: 'Math (LaTeX)',
                    latex: 'LaTeX',
                  }
                }),
                diffSourcePlugin({
                  diffMarkdown: value,
                  viewMode: 'rich-text'
                }),
                toolbarPlugin({
                  toolbarContents: () => (
                    <CustomToolbar isFullscreen={isFullscreen} setIsFullscreen={setIsFullscreen} />
                  )
                })
              ]}
              contentEditableClassName={cn(
                "outline-none p-4 font-sans text-neutral-800 dark:text-neutral-200 min-h-full",
                !isFullscreen && "min-h-[200px]"
              )}
            />
          </div>
        </TabsContent>

        <TabsContent value="html" className="m-0 flex-1 flex flex-col min-h-0">
          <div className="flex-1 flex flex-col min-h-50">
            <textarea
              value={value}
              onChange={(e) => onChange(e.target.value)}
              placeholder="کد HTML خود را در اینجا وارد کنید..."
              className="flex-1 w-full p-4 font-mono text-sm bg-neutral-50 dark:bg-neutral-900 border-none outline-none resize-none text-neutral-800 dark:text-neutral-200"
              dir="ltr"
            />
          </div>
        </TabsContent>
      </Tabs>
      
      {/* Footer bar displaying word and character counts */}
      <div className="flex items-center justify-between border-t border-gray-200 dark:border-neutral-800 px-4 py-2 text-[11px] text-muted-foreground bg-gray-50/50 dark:bg-neutral-900/50 rounded-b-md select-none font-sans mt-auto">
        <div className="flex gap-4">
          <span>تعداد کلمات: {words}</span>
          <span>تعداد کاراکترها: {chars}</span>
        </div>
        {isFullscreen && <span className="text-[10px] text-primary/70">حالت تمام صفحه فعال است (ESC برای خروج)</span>}
      </div>
      
      {/* Escape key listener for exiting fullscreen */}
      {isFullscreen && (
        <FullscreenEscapeListener onEscape={() => setIsFullscreen(false)} />
      )}
    </div>
  );
};

// Auxiliary component to register escape key listener when fullscreen is active
const FullscreenEscapeListener: FC<{ onEscape: () => void }> = ({ onEscape }) => {
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onEscape();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [onEscape]);

  return null;
};

export default Editor;
