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
import { RadioGroup, RadioGroupItem } from "@/components/ui/admin/radio-group";
import { QUESTION_TYPES } from "@/lib/constants/bosses";
import { Plus, Trash2, HelpCircle, CheckCircle, FileQuestion, Sparkles } from "lucide-react";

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
          initialData.type === "MULTIPLE_CHOICE" &&
          (!initialData.options || !Array.isArray(initialData.options) || initialData.options.length === 0)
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
      <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto rounded-[32px] p-6 sm:p-8 text-right border-border/80 shadow-2xl" dir="rtl">
        <DialogHeader className="text-right pb-4 border-b border-border/40 space-y-1">
          <div className="flex items-center gap-2 text-[11px] font-bold text-[#0381fe] uppercase">
            <Sparkles className="w-3.5 h-3.5" />
            <span>طراحی سوال • Samsung One UI</span>
          </div>
          <DialogTitle className="text-lg sm:text-xl font-bold text-foreground">
            {initialData ? "ویرایش سوال آزمون" : "افزودن سوال جدید به آزمون"}
          </DialogTitle>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-5 pt-3">
          {/* Question text */}
          <div className="space-y-2">
            <Label className="text-xs font-bold text-foreground">
              صورت سوال <span className="text-[#ff647c]">*</span>
            </Label>
            <Textarea
              value={formData.questionText}
              onChange={(e) => setFormData((prev) => ({ ...prev, questionText: e.target.value }))}
              placeholder="صورت سوال، مسئله ریاضی یا دستورالعمل را وارد نمایید..."
              className="rounded-[18px] min-h-[90px] text-xs sm:text-sm border-border/70 bg-background/50 leading-relaxed"
              required
            />
          </div>

          {/* Media URL / image attachment */}
          <div className="space-y-2">
            <Label className="text-xs font-bold text-foreground">آدرس تصویر یا نمودار سوال (اختیاری)</Label>
            <Input
              value={formData.mediaUrl || ""}
              onChange={(e) => setFormData((prev) => ({ ...prev, mediaUrl: e.target.value || null }))}
              placeholder="https://example.com/question-chart.png"
              className="rounded-[16px] text-xs font-mono ltr text-left border-border/70 bg-background/50"
            />
          </div>

          {/* Question Type & Submission Type */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-2">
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
                      val === "MULTIPLE_CHOICE" &&
                      (!prev.options || !Array.isArray(prev.options) || prev.options.length === 0)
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
                <SelectTrigger className="rounded-[16px] h-11 text-xs border-border/70 bg-background/50">
                  <SelectValue placeholder="نوع سوال را انتخاب کنید" />
                </SelectTrigger>
                <SelectContent className="rounded-[20px]">
                  {QUESTION_TYPES.map((qt) => (
                    <SelectItem key={qt.value} value={qt.value} className="text-xs font-medium">
                      {qt.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-2">
              <Label className="text-xs font-bold text-foreground">شیوه ارسال پاسخ دانش‌آموز</Label>
              <Select
                value={formData.submissionType}
                onValueChange={(val: any) => setFormData((prev) => ({ ...prev, submissionType: val }))}
              >
                <SelectTrigger className="rounded-[16px] h-11 text-xs border-border/70 bg-background/50">
                  <SelectValue placeholder="شیوه پاسخ" />
                </SelectTrigger>
                <SelectContent className="rounded-[20px]">
                  <SelectItem value="IN_APP_INPUT" className="text-xs font-medium">
                    ورود مستقیم در اپلیکیشن (تستی / متنی)
                  </SelectItem>
                  <SelectItem value="PAPER_UPLOAD" className="text-xs font-medium">
                    عکس‌برداری و ارسال دست‌نویس روی برگه (Paper Upload)
                  </SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>

          {/* Options for MULTIPLE_CHOICE */}
          {formData.type === "MULTIPLE_CHOICE" && (
            <div className="p-4 sm:p-5 bg-muted/30 rounded-[24px] border border-border/50 space-y-3.5">
              <div className="flex items-center justify-between">
                <Label className="text-xs font-bold text-foreground">گزینه‌ها و انتخاب پاسخ صحیح</Label>
                <button
                  type="button"
                  onClick={handleAddOption}
                  className="px-3 py-1 rounded-[12px] bg-muted hover:bg-muted/80 text-foreground text-xs font-bold border border-border transition flex items-center gap-1"
                >
                  <Plus className="w-3.5 h-3.5 text-[#0381fe]" />
                  <span>افزودن گزینه</span>
                </button>
              </div>

              <div className="space-y-2.5">
                {(Array.isArray(formData.options) ? formData.options : []).map((opt: any, idx: number) => {
                  const optId = opt.id || String(idx + 1);
                  const isCorrect = formData.correctAnswer === optId;

                  return (
                    <div
                      key={idx}
                      className={`flex items-center gap-2.5 p-2.5 rounded-[18px] border transition-all duration-150 ${
                        isCorrect
                          ? "bg-[#0381fe]/10 border-[#0381fe]/50 ring-1 ring-[#0381fe]/30"
                          : "bg-card border-border/60 hover:border-border"
                      }`}
                    >
                      <button
                        type="button"
                        onClick={() => setFormData((prev) => ({ ...prev, correctAnswer: optId }))}
                        className={`w-7 h-7 rounded-full flex items-center justify-center shrink-0 transition-colors ${
                          isCorrect
                            ? "bg-[#0381fe] text-white"
                            : "border border-border text-muted-foreground hover:bg-muted"
                        }`}
                        title="انتخاب به عنوان پاسخ صحیح"
                      >
                        {isCorrect ? <CheckCircle className="w-4 h-4" /> : <span className="text-xs font-bold">{idx + 1}</span>}
                      </button>

                      <Input
                        value={opt.text || ""}
                        onChange={(e) => handleOptionTextChange(idx, e.target.value)}
                        placeholder={`متن گزینه ${idx + 1}`}
                        className="rounded-[14px] h-9 text-xs flex-1 border-border/60 bg-background/50"
                      />

                      {(formData.options?.length || 0) > 2 && (
                        <button
                          type="button"
                          onClick={() => handleRemoveOption(idx)}
                          className="p-1.5 text-[#ff647c] hover:bg-[#ff647c]/10 rounded-[12px] transition shrink-0"
                          title="حذف گزینه"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* TRUE / FALSE toggle */}
          {formData.type === "TRUE_FALSE" && (
            <div className="p-4 sm:p-5 bg-muted/30 rounded-[24px] border border-border/50 space-y-3">
              <Label className="text-xs font-bold text-foreground">پاسخ صحیح</Label>
              <RadioGroup
                value={formData.correctAnswer || "true"}
                onValueChange={(val) => setFormData((prev) => ({ ...prev, correctAnswer: val }))}
                className="flex items-center gap-6 pt-1"
              >
                <div className="flex items-center gap-2">
                  <RadioGroupItem value="true" id="tf-true" />
                  <Label htmlFor="tf-true" className="text-xs font-bold cursor-pointer">
                    صحیح (True)
                  </Label>
                </div>
                <div className="flex items-center gap-2">
                  <RadioGroupItem value="false" id="tf-false" />
                  <Label htmlFor="tf-false" className="text-xs font-bold cursor-pointer">
                    غلط (False)
                  </Label>
                </div>
              </RadioGroup>
            </div>
          )}

          {/* SHORT ANSWER */}
          {formData.type === "SHORT_ANSWER" && (
            <div className="space-y-2">
              <Label className="text-xs font-bold text-foreground">کلید پاسخ صحیح یا عبارت نهایی</Label>
              <Input
                value={formData.correctAnswer || ""}
                onChange={(e) => setFormData((prev) => ({ ...prev, correctAnswer: e.target.value }))}
                placeholder="مقدار، عدد یا کلمه کلیدی پاسخ صحیح..."
                className="rounded-[16px] text-xs h-11 border-border/70 bg-background/50"
              />
            </div>
          )}

          {/* DESCRIPTIVE Rubric Guide */}
          <div className="space-y-2">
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
              className="rounded-[18px] min-h-[75px] text-xs border-border/70 bg-background/50 leading-relaxed"
            />
          </div>

          {/* Score and Boss Damage Points */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label className="text-xs font-bold text-foreground">بارم / نمره سوال</Label>
              <Input
                type="number"
                step="0.25"
                min="0"
                value={formData.score}
                onChange={(e) => setFormData((prev) => ({ ...prev, score: parseFloat(e.target.value) || 0 }))}
                className="rounded-[16px] h-11 text-xs font-mono border-border/70 bg-background/50"
              />
            </div>

            <div className="space-y-2">
              <Label className="text-xs font-bold text-foreground">میزان ضربه به غول (Damage Points)</Label>
              <Input
                type="number"
                min="0"
                value={formData.damagePoints}
                onChange={(e) => setFormData((prev) => ({ ...prev, damagePoints: parseInt(e.target.value) || 0 }))}
                className="rounded-[16px] h-11 text-xs font-mono border-border/70 bg-background/50"
              />
            </div>
          </div>

          <DialogFooter className="gap-2 sm:gap-0 pt-4 border-t border-border/40">
            <button
              type="button"
              onClick={onClose}
              className="px-5 py-2.5 rounded-[20px] bg-card hover:bg-muted border border-border/80 text-foreground text-xs font-bold transition"
            >
              انصراف
            </button>
            <button
              type="submit"
              className="px-6 py-2.5 rounded-[20px] bg-[#0381fe] hover:bg-[#006bd1] text-white text-xs font-bold shadow-xs transition"
            >
              {initialData ? "به‌روزرسانی سوال" : "ثبت و افزودن سوال"}
            </button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
