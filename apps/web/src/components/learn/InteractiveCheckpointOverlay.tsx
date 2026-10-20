"use client";

import React, { useState } from "react";
import { CheckCircle2, XCircle, ArrowLeft, HelpCircle } from "lucide-react";
import { Button } from "@/components/ui/button";
import katex from "katex";

export interface CheckpointData {
  id: string;
  timestampSec: number;
  title?: string;
  question: string;
  options: string[];
  correctIndex: number;
  explanation?: string;
  isRequired?: boolean;
}

interface InteractiveCheckpointOverlayProps {
  checkpoint: CheckpointData;
  isOpen: boolean;
  onSubmit: (selectedIndex: number, isCorrect: boolean) => void;
  onResume: () => void;
}

function renderMathText(text: string) {
  if (!text) return null;
  // Splits text by $...$ (inline math) and $$...$$ (display math)
  const regex = /(\$\$[\s\S]*?\$\$|\$[\s\S]*?\$)/g;
  const parts = text.split(regex);

  return (
    <>
      {parts.map((part, index) => {
        if (part.startsWith("$$") && part.endsWith("$$")) {
          const math = part.slice(2, -2);
          try {
            const html = katex.renderToString(math, { displayMode: true, throwOnError: false });
            return (
              <span
                key={index}
                dir="ltr"
                className="inline-block my-2"
                dangerouslySetInnerHTML={{ __html: html }}
              />
            );
          } catch {
            return <bdi key={index} dir="ltr">{part}</bdi>;
          }
        } else if (part.startsWith("$") && part.endsWith("$")) {
          const math = part.slice(1, -1);
          try {
            const html = katex.renderToString(math, { displayMode: false, throwOnError: false });
            return (
              <span
                key={index}
                dir="ltr"
                className="inline-block px-1"
                dangerouslySetInnerHTML={{ __html: html }}
              />
            );
          } catch {
            return <bdi key={index} dir="ltr">{part}</bdi>;
          }
        }
        return <span key={index}>{part}</span>;
      })}
    </>
  );
}

export function InteractiveCheckpointOverlay({
  checkpoint,
  isOpen,
  onSubmit,
  onResume,
}: InteractiveCheckpointOverlayProps) {
  const [selectedIndex, setSelectedIndex] = useState<number | null>(null);
  const [isSubmitted, setIsSubmitted] = useState(false);

  if (!isOpen) return null;

  const isCorrect = selectedIndex !== null && selectedIndex === checkpoint.correctIndex;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (selectedIndex === null) return;
    setIsSubmitted(true);
    onSubmit(selectedIndex, isCorrect);
  };

  const handleContinue = () => {
    setIsSubmitted(false);
    setSelectedIndex(null);
    onResume();
  };

  return (
    <div
      dir="rtl"
      className="absolute inset-0 z-40 bg-black/85 backdrop-blur-md flex items-center justify-center p-4 text-foreground animate-in fade-in duration-300"
    >
      <div className="bg-card text-card-foreground border border-border rounded-3xl p-6 sm:p-8 max-w-lg w-full shadow-2xl space-y-6">
        <div className="flex items-center gap-2.5 pb-2 border-b border-border">
          <div className="w-9 h-9 rounded-xl bg-primary/10 text-primary flex items-center justify-center shrink-0">
            <HelpCircle className="w-5 h-5" />
          </div>
          <div>
            <span className="text-[11px] font-bold text-primary uppercase tracking-wider">
              نقطه توقف تعاملی (سنجش درک مطلب)
            </span>
            <h3 className="text-base font-bold text-card-foreground">
              {checkpoint.title || "تست خودسنجی ویدیو"}
            </h3>
          </div>
        </div>

        {/* Question Text */}
        <div className="text-sm sm:text-base font-medium text-foreground leading-relaxed">
          {renderMathText(checkpoint.question)}
        </div>

        {/* Options */}
        <form onSubmit={handleSubmit} className="space-y-3">
          {checkpoint.options.map((opt, idx) => {
            let optionStyles =
              "border-border bg-card hover:bg-muted/50 text-foreground";
            if (isSubmitted) {
              if (idx === checkpoint.correctIndex) {
                optionStyles = "border-emerald-500 bg-emerald-500/10 text-emerald-400 font-bold";
              } else if (selectedIndex === idx) {
                optionStyles = "border-red-500 bg-red-500/10 text-red-400 font-bold";
              } else {
                optionStyles = "border-border/50 opacity-40 text-muted-foreground";
              }
            } else if (selectedIndex === idx) {
              optionStyles = "border-primary bg-primary/10 text-primary font-bold shadow-sm";
            }

            return (
              <label
                key={idx}
                className={`flex items-center gap-3 p-3.5 rounded-2xl border text-sm transition-all duration-200 cursor-pointer ${optionStyles}`}
              >
                <input
                  type="radio"
                  name="checkpoint-option"
                  value={idx}
                  disabled={isSubmitted}
                  checked={selectedIndex === idx}
                  onChange={() => setSelectedIndex(idx)}
                  className="w-4 h-4 text-primary focus:ring-primary focus:ring-offset-background"
                />
                <span className="flex-1">{renderMathText(opt)}</span>
                {isSubmitted && idx === checkpoint.correctIndex && (
                  <CheckCircle2 className="w-4 h-4 text-emerald-500 shrink-0" />
                )}
                {isSubmitted && selectedIndex === idx && idx !== checkpoint.correctIndex && (
                  <XCircle className="w-4 h-4 text-red-500 shrink-0" />
                )}
              </label>
            );
          })}

          {/* Feedback & Explanation */}
          {isSubmitted && (
            <div
              className={`p-4 rounded-2xl text-xs sm:text-sm border leading-relaxed ${
                isCorrect
                  ? "bg-emerald-500/10 border-emerald-500/30 text-emerald-300"
                  : "bg-red-500/10 border-red-500/30 text-red-300"
              }`}
            >
              <div className="font-bold mb-1 flex items-center gap-1.5">
                {isCorrect ? (
                  <>
                    <CheckCircle2 className="w-4 h-4 text-emerald-400" />
                    <span>آفرین! پاسخ شما کاملاً درست است.</span>
                  </>
                ) : (
                  <>
                    <XCircle className="w-4 h-4 text-red-400" />
                    <span>پاسخ صحیح گزینه دیگری است.</span>
                  </>
                )}
              </div>
              {checkpoint.explanation && (
                <div className="text-foreground/90 mt-2 text-xs">
                  {renderMathText(checkpoint.explanation)}
                </div>
              )}
            </div>
          )}

          {/* Submit / Continue Buttons */}
          <div className="pt-2 flex items-center justify-end gap-3">
            {!isSubmitted ? (
              <Button
                type="submit"
                disabled={selectedIndex === null}
                className="w-full sm:w-auto px-6 py-2.5 rounded-xl font-bold text-sm bg-primary hover:bg-primary/90 text-primary-foreground shadow-md"
              >
                ثبت و بررسی پاسخ
              </Button>
            ) : (
              <Button
                type="button"
                onClick={handleContinue}
                className="w-full sm:w-auto px-6 py-2.5 rounded-xl font-bold text-sm bg-emerald-600 hover:bg-emerald-700 text-white shadow-md flex items-center justify-center gap-2"
              >
                <span>ادامه پخش ویدیو</span>
                <ArrowLeft className="w-4 h-4" />
              </Button>
            )}
          </div>
        </form>
      </div>
    </div>
  );
}
