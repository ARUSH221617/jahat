"use client";

import React, { useState } from "react";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/admin/dialog";
import { Button } from "@/components/ui/admin/button";
import { Input } from "@/components/ui/admin/input";
import { Textarea } from "@/components/ui/admin/textarea";
import { Label } from "@/components/ui/admin/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/admin/select";
import { Switch } from "@/components/ui/admin/switch";
import { RadioGroup, RadioGroupItem } from "@/components/ui/admin/radio-group";
import { QUESTION_TYPES } from "@/lib/constants/bosses";
import { Plus, Trash2, HelpCircle, UploadCloud, CheckCircle, FileText } from "lucide-react";

export interface QuestionFormData {
  id?: string;
  questionText: string;
  mediaUrl?: string | null;
  type: "TRUE_FALSE" | "MULTIPLE_CHOICE" | "SHORT_ANSWER" | "DESCRIPTIVE";
  submissionType: "IN_APP_INPUT" | "PAPER_UPLOAD";
  options?: any;
  correctAnswer?: string | null;
  rubric?: string | null;
  score: number;
  damagePoints: number;
  order: number;
}

interface QuestionEditorModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSave: (question: QuestionFormData) => void;
  initialData?: QuestionFormData | null;
}

export function QuestionEditorModal({
  isOpen,
  onClose,
  onSave,
  initialData,
}: QuestionEditorModalProps) {
  const [formData, setFormData] = useState<QuestionFormData>(() => {
    if (initialData) {
      return {
        ...initialData,
        score: initialData.score ?? 1,
        damagePoints: initialData.damagePoints ?? 20,
        submissionType: initialData.submissionType || "IN_APP_INPUT",
        options: initialData.options || [
          { id: "1", text: "" },
          { id: "2", text: "" },
          { id: "3", text: "" },
          { id: "4", text: "" },
        ],
      };
    }
    return {
      questionText: "",
      mediaUrl: null,
      type: "MULTIPLE_CHOICE",
      submissionType: "IN_APP_INPUT",
      options: [
        { id: "1", text: "" },
        { id: "2", text: "" },
        { id: "3", text: "" },
        { id: "4", text: "" },
      ],
      correctAnswer: "1",
      rubric: "",
      score: 1,
      damagePoints: 20,
      order: 0,
    };
  });

  // Re-sync when initialData changes
  React.useEffect(() => {
    if (initialData) {
      setFormData({
        ...initialData,
        score: initialData.score ?? 1,
        damagePoints: initialData.damagePoints ?? 20,
        submissionType: initialData.submissionType || "IN_APP_INPUT",
        options:
          initialData.type === "MULTIPLE_CHOICE" && (!initialData.options || !Array.isArray(initialData.options) || initialData.options.length === 0)
            ? [
                { id: "1", text: "" },
                { id: "2", text: "" },
                { id: "3", text: "" },
                { id: "4", text: "" },
              ]
            : initialData.options,
      });
    } else {
      setFormData({
        questionText: "",
        mediaUrl: null,
        type: "MULTIPLE_CHOICE",
        submissionType: "IN_APP_INPUT",
        options: [
          { id: "1", text: "" },
          { id: "2", text: "" },
          { id: "3", text: "" },
          { id: "4", text: "" },
        ],
        correctAnswer: "1",
        rubric: "",
        score: 1,
        damagePoints: 20,
        order: 0,
      });
    }
  }, [initialData, isOpen]);

  const handleOptionTextChange = (index: number, text: string) => {
    const currentOptions = Array.isArray(formData.options) ? [...formData.options] : [];
    if (!currentOptions[index]) {
      currentOptions[index] = { id: String(index + 1), text: "" };
    }
    currentOptions[index] = { ...currentOptions[index], text };
    setFormData((prev) => ({ ...prev, options: currentOptions }));
  };

  const handleAddOption = () => {
    const currentOptions = Array.isArray(formData.options) ? [...formData.options] : [];
    const newId = String(currentOptions.length + 1);
    setFormData((prev) => ({
      ...prev,
      options: [...currentOptions, { id: newId, text: "" }],
    }));
  };

  const handleRemoveOption = (index: number) => {
    const currentOptions = Array.isArray(formData.options) ? [...formData.options] : [];
    if (currentOptions.length <= 2) return;
    const removedId = currentOptions[index]?.id;
    const updated = currentOptions.filter((_, idx) => idx !== index);
    let newCorrect = formData.correctAnswer;
    if (newCorrect === removedId || !newCorrect) {
      newCorrect = updated[0]?.id || null;
    }
    setFormData((prev) => ({
      ...prev,
      options: updated,
      correctAnswer: newCorrect,
    }));
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!formData.questionText.trim()) return;
    onSave(formData);
    onClose();
  };

  return (
    <Dialog open={isOpen} onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto rounded-[24px] p-6 text-right">
        <DialogHeader className="text-right pb-3 border-b border-border/50">
          <DialogTitle className="text-lg font-bold text-foreground">
            {initialData ? "ویرایش سوال آزمون" : "افزودن سوال جدید"}
          </DialogTitle>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-5 pt-2">
          {/* Question text */}
          <div className="space-y-1.5">
            <Label className="text-xs font-bold text-foreground">
              متن سوال <span className="text-destructive">*</span>
            </Label>
            <Textarea
              value={formData.questionText}
              onChange={(e) => setFormData((prev) => ({ ...prev, questionText: e.target.value }))}
              placeholder="صورت سوال، مسئله ریاضی یا دستورالعمل را وارد کنید..."
              className="rounded-[16px] min-h-[90px] text-sm"
              required
            />
          </div>

          {/* Media URL / image attachment */}
          <div className="space-y-1.5">
            <Label className="text-xs font-bold text-foreground">آدرس تصویر یا نمودار سوال (اختیاری)</Label>
            <Input
              value={formData.mediaUrl || ""}
              onChange={(e) => setFormData((prev) => ({ ...prev, mediaUrl: e.target.value || null }))}
              placeholder="https://example.com/question-chart.png"
              className="rounded-[14px] text-xs font-mono ltr text-left"
            />
          </div>

          {/* Question Type & Submission Type */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <Label className="text-xs font-bold text-foreground">نوع سوال</Label>
              <Select
                value={formData.type}
                onValueChange={(val: any) => {
                  setFormData((prev) => ({
                    ...prev,
                    type: val,
                    correctAnswer:
                      val === "TRUE_FALSE"
                        ? prev.correctAnswer === "true" || prev.correctAnswer === "false"
                          ? prev.correctAnswer
                          : "true"
                        : val === "MULTIPLE_CHOICE"
                          ? "1"
                          : null,
                    options:
                      val === "MULTIPLE_CHOICE" && (!prev.options || !Array.isArray(prev.options) || prev.options.length === 0)
                        ? [
                            { id: "1", text: "" },
                            { id: "2", text: "" },
                            { id: "3", text: "" },
                            { id: "4", text: "" },
                          ]
                        : prev.options,
                  }));
                }}
              >
                <SelectTrigger className="rounded-[14px] h-10 text-xs">
                  <SelectValue placeholder="نوع سوال را انتخاب کنید" />
                </SelectTrigger>
                <SelectContent className="rounded-[16px]">
                  {QUESTION_TYPES.map((qt) => (
                    <SelectItem key={qt.value} value={qt.value} className="text-xs">
                      {qt.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-1.5">
              <Label className="text-xs font-bold text-foreground">شیوه ارسال پاسخ دانش‌آموز</Label>
              <Select
                value={formData.submissionType}
                onValueChange={(val: any) => setFormData((prev) => ({ ...prev, submissionType: val }))}
              >
                <SelectTrigger className="rounded-[14px] h-10 text-xs">
                  <SelectValue placeholder="شیوه پاسخ" />
                </SelectTrigger>
                <SelectContent className="rounded-[16px]">
                  <SelectItem value="IN_APP_INPUT" className="text-xs">
                    ورود مستقیم در اپلیکیشن (تستی/متنی)
                  </SelectItem>
                  <SelectItem value="PAPER_UPLOAD" className="text-xs">
                    عکس‌برداری و ارسال دست‌نویس روی برگه (Paper Upload)
                  </SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>

          {/* Options for MULTIPLE_CHOICE */}
          {formData.type === "MULTIPLE_CHOICE" && (
            <div className="p-4 bg-muted/30 rounded-[20px] border border-border/50 space-y-3">
              <div className="flex items-center justify-between">
                <Label className="text-xs font-bold text-foreground">گزینه‌ها و انتخاب پاسخ صحیح</Label>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={handleAddOption}
                  className="h-7 text-[11px] rounded-[10px] gap-1"
                >
                  <Plus className="w-3.5 h-3.5" />
                  افزودن گزینه
                </Button>
              </div>

              <div className="space-y-2">
                {(Array.isArray(formData.options) ? formData.options : []).map((opt: any, idx: number) => {
                  const optId = opt.id || String(idx + 1);
                  const isCorrect = formData.correctAnswer === optId;

                  return (
                    <div
                      key={idx}
                      className={`flex items-center gap-2 p-2 rounded-[14px] border transition-colors ${
                        isCorrect ? "bg-[#0381fe]/10 border-[#0381fe]/40" : "bg-card border-border/60"
                      }`}
                    >
                      <button
                        type="button"
                        onClick={() => setFormData((prev) => ({ ...prev, correctAnswer: optId }))}
                        className={`w-7 h-7 rounded-full flex items-center justify-center shrink-0 transition-colors ${
                          isCorrect ? "bg-[#0381fe] text-white" : "border border-border text-muted-foreground hover:bg-muted"
                        }`}
                        title="انتخاب به عنوان پاسخ صحیح"
                      >
                        {isCorrect ? <CheckCircle className="w-4 h-4" /> : <span className="text-xs">{idx + 1}</span>}
                      </button>

                      <Input
                        value={opt.text || ""}
                        onChange={(e) => handleOptionTextChange(idx, e.target.value)}
                        placeholder={`متن گزینه ${idx + 1}`}
                        className="rounded-[10px] h-8 text-xs flex-1"
                      />

                      {(formData.options?.length || 0) > 2 && (
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon"
                          onClick={() => handleRemoveOption(idx)}
                          className="h-8 w-8 text-destructive hover:bg-destructive/10 rounded-[10px] shrink-0"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </Button>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* TRUE / FALSE toggle */}
          {formData.type === "TRUE_FALSE" && (
            <div className="p-4 bg-muted/30 rounded-[20px] border border-border/50 space-y-2">
              <Label className="text-xs font-bold text-foreground">پاسخ صحیح</Label>
              <RadioGroup
                value={formData.correctAnswer || "true"}
                onValueChange={(val) => setFormData((prev) => ({ ...prev, correctAnswer: val }))}
                className="flex items-center gap-6 pt-1"
              >
                <div className="flex items-center gap-2">
                  <RadioGroupItem value="true" id="tf-true" />
                  <Label htmlFor="tf-true" className="text-xs cursor-pointer">
                    صحیح (True)
                  </Label>
                </div>
                <div className="flex items-center gap-2">
                  <RadioGroupItem value="false" id="tf-false" />
                  <Label htmlFor="tf-false" className="text-xs cursor-pointer">
                    غلط (False)
                  </Label>
                </div>
              </RadioGroup>
            </div>
          )}

          {/* SHORT ANSWER */}
          {formData.type === "SHORT_ANSWER" && (
            <div className="space-y-1.5">
              <Label className="text-xs font-bold text-foreground">کلید پاسخ صحیح یا عبارت نهایی</Label>
              <Input
                value={formData.correctAnswer || ""}
                onChange={(e) => setFormData((prev) => ({ ...prev, correctAnswer: e.target.value }))}
                placeholder="مقدار، عدد یا کلمه کلیدی پاسخ صحیح..."
                className="rounded-[14px] text-xs"
              />
            </div>
          )}

          {/* DESCRIPTIVE Rubric Guide */}
          <div className="space-y-1.5">
            <div className="flex items-center justify-between">
              <Label className="text-xs font-bold text-foreground">
                راهنمای تصحیح و بارم‌بندی (Rubric)
              </Label>
              <span className="text-[10px] text-muted-foreground">برای دستیار هوش مصنوعی و مصحح</span>
            </div>
            <Textarea
              value={formData.rubric || ""}
              onChange={(e) => setFormData((prev) => ({ ...prev, rubric: e.target.value }))}
              placeholder="نکات کلیدی پاسخ: به ازای نوشتن فرمول ۱ نمره، جایگذاری داده‌ها ۱ نمره، جواب نهایی ۰.۵ نمره..."
              className="rounded-[16px] min-h-[70px] text-xs"
            />
          </div>

          {/* Score and Boss Damage Points */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <Label className="text-xs font-bold text-foreground">بارم / نمره سوال</Label>
              <Input
                type="number"
                step="0.25"
                min="0"
                value={formData.score}
                onChange={(e) => setFormData((prev) => ({ ...prev, score: parseFloat(e.target.value) || 0 }))}
                className="rounded-[14px] h-10 text-xs font-mono"
              />
            </div>

            <div className="space-y-1.5">
              <Label className="text-xs font-bold text-foreground">میزان ضربه به غول (Damage Points)</Label>
              <Input
                type="number"
                min="0"
                value={formData.damagePoints}
                onChange={(e) => setFormData((prev) => ({ ...prev, damagePoints: parseInt(e.target.value) || 0 }))}
                className="rounded-[14px] h-10 text-xs font-mono"
              />
            </div>
          </div>

          <DialogFooter className="gap-2 sm:gap-0 pt-3 border-t border-border/50">
            <Button
              type="button"
              variant="outline"
              onClick={onClose}
              className="rounded-[16px] text-xs"
            >
              انصراف
            </Button>
            <Button
              type="submit"
              className="rounded-[16px] bg-[#0381fe] hover:bg-[#0381fe]/90 text-white text-xs px-5"
            >
              {initialData ? "به‌روزرسانی سوال" : "ثبت و افزودن سوال"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
