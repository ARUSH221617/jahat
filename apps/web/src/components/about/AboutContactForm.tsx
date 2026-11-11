"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Card } from "@/components/ui/card";
import { Send, Loader2, CheckCircle2 } from "lucide-react";
import { useToast } from "@/hooks/use-toast";

export function AboutContactForm() {
  const [formData, setFormData] = useState({
    name: "",
    email: "",
    phone: "",
    subject: "",
    message: "",
  });
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isSuccess, setIsSuccess] = useState(false);
  const { toast } = useToast();

  const handleInputChange = (
    e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>
  ) => {
    const { name, value } = e.target;
    setFormData((prev) => ({
      ...prev,
      [name]: value,
    }));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!formData.name.trim() || !formData.message.trim()) {
      toast({
        title: "خطا در فرم",
        description: "لطفاً فیلدهای الزامی (نام و متن پیام) را تکمیل نمایید.",
        variant: "destructive",
      });
      return;
    }

    setIsSubmitting(true);

    try {
      const response = await fetch("/api/contact", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify(formData),
      });

      if (response.ok) {
        setIsSuccess(true);
        toast({
          title: "پیام شما با موفقیت ثبت شد",
          description: "مشاوران مؤسسه جهت در سریع‌ترین زمان با شما تماس خواهند گرفت.",
        });
        setFormData({
          name: "",
          email: "",
          phone: "",
          subject: "",
          message: "",
        });
      } else {
        throw new Error("Failed to send message");
      }
    } catch (error) {
      toast({
        title: "خطا در ارسال پیام",
        description: "ارسال پیام با خطا مواجه شد. لطفاً مجدداً تلاش نمایید یا از طریق تلفن با ما تماس بگیرید.",
        variant: "destructive",
      });
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <Card className="shadow-xl border-slate-100 bg-white rounded-3xl overflow-hidden p-6 sm:p-8">
      <div className="mb-6">
        <h3 className="text-xl font-extrabold text-[#004e75]">
          درخواست مشاوره و پیام به مؤسسه
        </h3>
        <p className="text-xs text-slate-500 mt-1 font-medium">
          برای راهنمایی تحصیلی فرزندتان یا پرسش درباره دوره‌ها برای ما پیام بگذارید.
        </p>
      </div>

      {isSuccess ? (
        <div className="py-12 px-4 text-center space-y-4 bg-emerald-50/50 rounded-2xl border border-emerald-100">
          <div className="w-16 h-16 bg-emerald-100 text-emerald-600 rounded-full flex items-center justify-center mx-auto">
            <CheckCircle2 className="w-8 h-8" />
          </div>
          <h4 className="text-lg font-extrabold text-emerald-800">
            پیام شما با موفقیت ارسال شد!
          </h4>
          <p className="text-sm text-emerald-700 max-w-md mx-auto leading-relaxed">
            از اعتماد شما به مؤسسه آموزشی جهت سپاسگزاریم. کارشناسان آموزشی ما به زودی با شما تماس خواهند گرفت.
          </p>
          <Button
            type="button"
            variant="outline"
            onClick={() => setIsSuccess(false)}
            className="mt-4 rounded-xl border-emerald-300 text-emerald-700 hover:bg-emerald-100"
          >
            ارسال پیام جدید
          </Button>
        </div>
      ) : (
        <form onSubmit={handleSubmit} className="space-y-6">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
            <div className="space-y-2">
              <Label htmlFor="name" className="text-slate-750 font-bold text-xs">
                نام و نام خانوادگی <span className="text-rose-500">*</span>
              </Label>
              <Input
                id="name"
                name="name"
                type="text"
                value={formData.name}
                onChange={handleInputChange}
                required
                placeholder="مثال: رضا محمدی"
                className="border-slate-200 bg-white focus:border-primary focus:ring-primary rounded-xl text-sm"
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="phone" className="text-slate-750 font-bold text-xs">
                شماره همراه <span className="text-rose-500">*</span>
              </Label>
              <Input
                id="phone"
                name="phone"
                type="tel"
                value={formData.phone}
                onChange={handleInputChange}
                required
                placeholder="مثال: ۰۹۱۲۳۴۵۶۷۸۹"
                className="border-slate-200 bg-white focus:border-primary focus:ring-primary rounded-xl text-sm"
                dir="ltr"
              />
            </div>

            <div className="space-y-2 sm:col-span-2 lg:col-span-1">
              <Label htmlFor="email" className="text-slate-750 font-bold text-xs">
                آدرس ایمیل (اختیاری)
              </Label>
              <Input
                id="email"
                name="email"
                type="email"
                value={formData.email}
                onChange={handleInputChange}
                placeholder="name@example.com"
                className="border-slate-200 bg-white focus:border-primary focus:ring-primary rounded-xl text-sm"
                dir="ltr"
              />
            </div>
          </div>

          <div className="space-y-2">
            <Label htmlFor="subject" className="text-slate-750 font-bold text-xs">
              موضوع پیام <span className="text-rose-500">*</span>
            </Label>
            <Input
              id="subject"
              name="subject"
              type="text"
              value={formData.subject}
              onChange={handleInputChange}
              required
              placeholder="مثال: مشاوره دوره ریاضی هفتم / سیستم مطالعه"
              className="border-slate-200 bg-white focus:border-primary focus:ring-primary rounded-xl text-sm"
            />
          </div>

          <div className="space-y-2">
            <Label htmlFor="message" className="text-slate-750 font-bold text-xs">
              متن پیام یا پرسش شما <span className="text-rose-500">*</span>
            </Label>
            <Textarea
              id="message"
              name="message"
              value={formData.message}
              onChange={handleInputChange}
              required
              placeholder="توضیح دهید دانش‌آموز در چه مقطعی است یا به چه راهنمایی تحصیلی نیاز دارید..."
              rows={5}
              className="border-slate-200 bg-white focus:border-primary focus:ring-primary rounded-xl text-sm resize-none"
            />
          </div>

          <Button
            type="submit"
            disabled={isSubmitting}
            className="w-full bg-primary hover:bg-primary/90 text-white py-6 rounded-2xl text-base font-extrabold shadow-lg shadow-primary/20 transition-all hover:scale-[1.01] cursor-pointer"
          >
            {isSubmitting ? (
              <div className="flex items-center gap-2 justify-center">
                <Loader2 className="h-5 w-5 animate-spin" />
                <span>در حال ارسال پیام...</span>
              </div>
            ) : (
              <div className="flex items-center justify-center gap-2">
                <Send className="h-5 w-5 rtl:-scale-x-100" />
                <span>ارسال پیام و دریافت مشاوره</span>
              </div>
            )}
          </Button>
        </form>
      )}
    </Card>
  );
}
