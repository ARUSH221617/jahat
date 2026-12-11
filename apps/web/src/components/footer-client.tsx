"use client";

import { useState } from "react";
import Link from "next/link";
import { Mail, Phone, MapPin, Loader2, ArrowRight } from "lucide-react";
import Image from "next/image";
import { Input } from "./ui/input";
import { Label } from "./ui/label";
import { useToast } from "@/hooks/use-toast";
import { Button } from "./ui/button";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "./ui/tooltip";
interface FooterCourseItem {
  id: string;
  title: string;
  slug?: string | null;
}

interface FooterClientProps {
  initialCourses?: FooterCourseItem[];
}

export function FooterClient({ initialCourses = [] }: FooterClientProps) {
  const [formData, setFormData] = useState({
    name: "",
    phone: "",
    message: "",
    subject: "ارتباط سریع از پاورقی",
  });
  const [isSubmitting, setIsSubmitting] = useState(false);
  const { toast } = useToast();

  const handleInputChange = (
    e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>,
  ) => {
    const { name, value } = e.target;
    setFormData((prev) => ({
      ...prev,
      [name]: value,
    }));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (
      !formData.name.trim() ||
      !formData.phone.trim() ||
      !formData.message.trim()
    ) {
      toast({
        title: "خطا در ارسال",
        description: "لطفاً تمامی فیلدها را به درستی پر کنید.",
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
        body: JSON.stringify({
          name: formData.name,
          email: "",
          phone: formData.phone,
          message: formData.message,
          subject: formData.subject,
        }),
      });

      if (response.ok) {
        toast({
          title: "پیام با موفقیت ارسال شد!",
          description: "کارشناسان ما به زودی با شما تماس خواهند گرفت.",
        });
        setFormData({
          name: "",
          phone: "",
          message: "",
          subject: "ارتباط سریع از پاورقی",
        });
      } else {
        throw new Error("Failed to send message");
      }
    } catch (error) {
      toast({
        title: "خطا در برقراری ارتباط",
        description: "ارسال پیام با خطا مواجه شد. لطفاً دوباره تلاش کنید.",
        variant: "destructive",
      });
    } finally {
      setIsSubmitting(false);
    }
  };

  const displayedCourses = initialCourses.slice(0, 4);

  return (
    <footer className="relative mt-16 md:mt-40" dir="rtl">
      {/* Quick Contact Form */}
      <div className="w-[calc(100%-2rem)] max-w-6xl mx-auto rounded-3xl p-6 md:p-8 bg-white shadow-2xl z-10 relative -mb-16 md:-mb-24 md:absolute md:-top-24 md:left-1/2 md:-translate-x-1/2 border border-gray-100">
        <h2 className="font-bold text-2xl text-primary mb-4 text-center md:text-start">
          ارتباط سریع
        </h2>
        <form
          onSubmit={handleSubmit}
          className="grid grid-cols-1 md:grid-cols-12 gap-4 items-end"
        >
          <div className="md:col-span-3">
            <Label
              htmlFor="footer-name"
              className="text-primary font-bold mb-1.5 block text-sm"
            >
              نام و نام خانوادگی
            </Label>
            <Input
              id="footer-name"
              name="name"
              type="text"
              value={formData.name}
              onChange={handleInputChange}
              placeholder="مثال: علی رضایی"
              dir="rtl"
              required
              className="w-full bg-primary/5 placeholder:text-primary/40 placeholder:text-center text-shadow-primary-foreground border-0 focus:bg-primary/10 focus:border-primary/20 focus:ring-2 focus:ring-primary/30 focus:outline-none transition-colors rounded-4xl py-6 px-12"
            />
          </div>
          <div className="md:col-span-3">
            <Label
              htmlFor="footer-phone"
              className="text-primary font-bold mb-1.5 block text-sm"
            >
              شماره تلفن
            </Label>
            <Input
              id="footer-phone"
              name="phone"
              type="tel"
              value={formData.phone}
              onChange={handleInputChange}
              placeholder="مثال: ۰۹۱۲۳۴۵۶۷۸۹"
              required
              className="w-full bg-primary/5 placeholder:text-primary/40 placeholder:text-center text-shadow-primary-foreground border-0 focus:bg-primary/10 focus:border-primary/20 focus:ring-2 focus:ring-primary/30 focus:outline-none transition-colors rounded-4xl py-6 px-12"
            />
          </div>
          <div className="md:col-span-6">
            <Label
              htmlFor="footer-message"
              className="text-primary font-bold mb-1.5 block text-sm"
            >
              پیام شما
            </Label>
            <div className="relative flex items-center">
              <textarea
                id="footer-message"
                name="message"
                value={formData.message}
                rows={1}
                onChange={handleInputChange}
                placeholder="من مى خواستم در مورد شيوه مطالعه ومسير..."
                required
                dir="rtl"
                suppressHydrationWarning
                className="w-full overflow-hidden bg-primary/5 placeholder:text-primary/40 placeholder:text-center placeholder:text-sm text-shadow-primary-foreground border-0 focus:bg-primary/10 focus:border-primary/20 focus:ring-2 focus:ring-primary/30 focus:outline-none transition-colors rounded-4xl py-3 ps-12 pe-28 resize-none min-h-12 h-12"
              />
              <Button
                type="submit"
                disabled={isSubmitting}
                size={"sm"}
                className="absolute left-3 top-1/2 -translate-y-1/2 bg-primary text-white hover:bg-primary/90 transition-all active:scale-[0.98] flex items-center justify-center gap-1.5 px-3 font-semibold shadow-lg shadow-primary/20 rounded-2xl"
              >
                {isSubmitting ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <>
                    <ArrowRight className="h-3.5 w-3.5 rtl:rotate-180" />
                    <span>بفرست</span>
                  </>
                )}
              </Button>
            </div>
          </div>
        </form>
      </div>

      {/* Main Footer Container */}
      <div
        className="px-4 sm:px-6 lg:px-8 pb-12 pt-24 md:pt-36 text-white"
        style={{
          background:
            "linear-gradient(135deg, rgb(45, 56, 200) 0%, rgb(0, 4, 106) 100%)",
        }}
      >
        <div className="container mx-auto grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-8">
          {/* Logo and Description */}
          <div className="flex flex-col gap-4">
            <div className="flex items-center gap-2">
              <Image
                src="/images/logo-second-white.png"
                alt="لوگوی مؤسسه آموزشی جهت"
                width={125}
                height={125}
                unoptimized
                className="w-32 h-auto"
              />
            </div>
            <p className="text-gray-300 text-sm leading-relaxed">
              موسسه آموزشی جهت؛ شتاب‌دهنده قدرتمند آموزشی برای یادگیری بهتر و رشد دانش‌آموز، آموزش مفهومی ریاضی متوسطه اول و سیستم مطالعه مفهومی.
            </p>
          </div>

          {/* Quick Links */}
          <div>
            <h3 className="text-lg font-semibold mb-4 text-white">
              دسترسی سریع
            </h3>
            <ul className="space-y-2.5">
              <li>
                <Link
                  href="/"
                  className="text-gray-300 hover:text-yellow-400 transition-colors text-sm"
                >
                  صفحه اصلی
                </Link>
              </li>
              <li>
                <Link
                  href="/about"
                  className="text-gray-300 hover:text-yellow-400 transition-colors text-sm"
                >
                  درباره ما
                </Link>
              </li>
              <li>
                <Link
                  href="/courses"
                  className="text-gray-300 hover:text-yellow-400 transition-colors text-sm"
                >
                  دوره‌های آموزشی
                </Link>
              </li>
              <li>
                <Link
                  href="/blog"
                  className="text-gray-300 hover:text-yellow-400 transition-colors text-sm"
                >
                  وبلاگ
                </Link>
              </li>
              <li>
                <Link
                  href="/about#contact"
                  className="text-gray-300 hover:text-yellow-400 transition-colors text-sm"
                >
                  تماس با ما
                </Link>
              </li>
            </ul>
          </div>

          {/* Popular Courses / Categories */}
          <div>
            <h3 className="text-lg font-semibold mb-4 text-white">
              دوره‌های آموزشی
            </h3>
            <ul className="space-y-2.5">
              {displayedCourses.length > 0 ? (
                displayedCourses.map((course) => (
                  <li key={course.id}>
                    <Link
                      href={`/courses/${(course as any).slug || course.id}`}
                      className="text-gray-300 hover:text-yellow-400 transition-colors text-sm line-clamp-1"
                    >
                      {course.title}
                    </Link>
                  </li>
                ))
              ) : (
                <>
                  <li>
                    <Link
                      href="/courses"
                      className="text-gray-300 hover:text-yellow-400 transition-colors text-sm"
                    >
                      آموزش ریاضی هفتم
                    </Link>
                  </li>
                  <li>
                    <Link
                      href="/courses"
                      className="text-gray-300 hover:text-yellow-400 transition-colors text-sm"
                    >
                      آموزش ریاضی هشتم
                    </Link>
                  </li>
                  <li>
                    <Link
                      href="/courses"
                      className="text-gray-300 hover:text-yellow-400 transition-colors text-sm"
                    >
                      آموزش ریاضی نهم
                    </Link>
                  </li>
                  <li>
                    <Link
                      href="/courses"
                      className="text-gray-300 hover:text-yellow-400 transition-colors text-sm"
                    >
                      سیستم مطالعه مفهومی
                    </Link>
                  </li>
                </>
              )}
            </ul>
          </div>

          {/* Contact Info */}
          <div>
            <h3 className="text-lg font-semibold mb-4 text-white">
              اطلاعات تماس
            </h3>
            <address className="space-y-3.5 not-italic text-sm">
              <div className="flex items-start gap-2.5">
                <MapPin className="h-5 w-5 text-white shrink-0 mt-0.5" />
                <span className="text-gray-300 leading-relaxed">
                  ایران، خوزستان، خرمشهر
                </span>
              </div>
              <div className="flex items-center gap-2.5">
                <Phone className="h-5 w-5 text-white shrink-0" />
                <a
                  href="tel:+989033864332"
                  dir="ltr"
                  className="text-gray-300 hover:text-yellow-400 transition-colors text-right"
                >
                  +98 90 3386 4332
                </a>
              </div>
              <div className="flex items-center gap-2.5">
                <Mail className="h-5 w-5 text-white shrink-0" />
                <a
                  href="mailto:yosefzadeali@gmail.com"
                  className="text-gray-300 hover:text-yellow-400 transition-colors"
                  dir="ltr"
                >
                  yosefzadeali@gmail.com
                </a>
              </div>
            </address>
            <div className="flex gap-2.5 mt-2.5">
              <Tooltip>
                <TooltipTrigger asChild>
                  <a
                    href="https://trustseal.enamad.ir/?id=656019&code=UUSU3faBse6rU7keosnMguPDLQ3v6RYh"
                    target="_blank"
                    rel="noopener noreferrer"
                    referrerPolicy="origin"
                    aria-label="نماد اعتماد الکترونیکی"
                  >
                    <Image
                      src="/images/enamad-jahat.png"
                      alt="نماد اعتماد الکترونیکی"
                      width={75}
                      height={75}
                      unoptimized
                      referrerPolicy="origin"
                      className="h-auto w-20 object-contain"
                    />
                  </a>
                </TooltipTrigger>

                <TooltipContent side="top">
                  <p>نماد اعتماد الکترونیکی (اینماد)</p>
                </TooltipContent>
              </Tooltip>
              <Tooltip>
                <TooltipTrigger asChild>
                  <a
                    href="#"
                    onClick={(e) => {
                      e.preventDefault();

                      window.open(
                        `https://www.zarinpal.com/trustPage/${window.location.hostname}`,
                        "_blank",
                        "width=450,height=600,scrollbars=no,resizable=no",
                      );
                    }}
                    aria-label="دروازه پرداخت معتبر"
                  >
                    <Image
                      src="https://cdn.zarinpal.com/badges/trustLogo/1.png"
                      alt="دروازه پرداخت معتبر"
                      width={60}
                      height={85}
                      unoptimized
                      className="h-auto w-20 object-contain"
                    />
                  </a>
                </TooltipTrigger>

                <TooltipContent side="top">
                  <p>دروازه پرداخت معتبر زرین‌پال</p>
                </TooltipContent>
              </Tooltip>
            </div>{" "}
          </div>
        </div>
      </div>

      {/* Copyright */}
      <div className="border-t border-white/10 bg-white py-4 text-center">
        <div className="container mx-auto px-4 sm:px-6 lg:px-8 text-sm font-semibold text-primary">
          <p>
            © {new Date().getFullYear()} کلیه حقوق این سایت متعلق به موسسه
            آموزشی جهت می‌باشد.
          </p>
        </div>
      </div>
    </footer>
  );
}
