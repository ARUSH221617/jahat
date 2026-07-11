"use client";

import { useState, useEffect } from "react";
import Link from "next/link";
import Image from "next/image";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import {
  Calendar,
  Users,
  Target,
  Eye,
  Award,
  BookOpen,
  Globe,
  Lightbulb,
  Mail,
  Phone,
  MapPin,
  Clock,
  Send,
  Facebook,
  Twitter,
  Instagram,
  MessageCircle,
  Sparkles
} from "lucide-react";
import { useToast } from "@/hooks/use-toast";

const timelineEvents = [
  {
    year: "۱۳۸۰",
    title: "تاسیس جهت",
    description: "مؤسسه آموزشی جهت با چشم‌انداز ساخت یک سیستم آموزشی جامع، خودکفا و نخبه‌پرور تاسیس شد.",
    icon: Calendar,
  },
  {
    year: "۱۳۸۵",
    title: "اولین برنامه آموزش مدرسان",
    description: "راه‌اندازی برنامه شاخص آموزش مدرسان با ۵۰ معلم پیشگام.",
    icon: Users,
  },
  {
    year: "۱۳۹۴",
    title: "توسعه برنامه درسی",
    description: "معرفی دوره‌های پیشرفته در روانشناسی تربیتی و مدیریت کلاس درس.",
    icon: BookOpen,
  },
  {
    year: "۱۴۰۰",
    title: "تحول دیجیتال",
    description: "انتقال به مدل‌های یادگیری ترکیبی، با ادغام آموزش آنلاین و حضوری.",
    icon: Globe,
  },
  {
    year: "۱۴۰۳",
    title: "سامانه مدیریت یادگیری جدید",
    description: "راه‌اندازی سامانه مدیریت یادگیری (LMS) پیشرفته با مسیرهای یادگیری شخصی‌سازی‌شده مبتنی بر هوش مصنوعی.",
    icon: Lightbulb,
  }
];

const teamMembers = [
  {
    name: "دکتر محمدرضا علوی",
    role: "مؤسس و مدیر عامل",
    description: "صاحب‌نظر آموزشی با بیش از ۲۵ سال تجربه در آموزش مدرسان.",
  },
  {
    name: "پروفسور فاطمه محمدی",
    role: "مدیر آموزش",
    description: "متخصص روانشناسی تربیتی و توسعه برنامه درسی.",
  },
  {
    name: "دکتر علی کاظمی",
    role: "رئیس برنامه‌های آموزشی",
    description: "متخصص روش‌های نوین تدریس و فناوری‌های آموزشی.",
  },
  {
    name: "سرکار خانم مریم حسینی",
    role: "مدیر امور دانشجویان",
    description: "متعهد به موفقیت دانشجویان و پشتیبانی از توسعه مسیر شغلی.",
  }
];

export default function AboutPage() {
  const [isLoaded, setIsLoaded] = useState(false);
  const [formData, setFormData] = useState({
    name: "",
    email: "",
    phone: "",
    subject: "",
    message: ""
  });
  const [isSubmitting, setIsSubmitting] = useState(false);
  const { toast } = useToast();

  useEffect(() => {
    setIsLoaded(true);
  }, []);

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => {
    const { name, value } = e.target;
    setFormData(prev => ({
      ...prev,
      [name]: value
    }));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSubmitting(true);

    try {
      const response = await fetch('/api/contact', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(formData),
      });

      if (response.ok) {
        toast({
          title: "پیام با موفقیت ارسال شد!",
          description: "ما ظرف ۲۴ ساعت آینده با شما تماس خواهیم گرفت.",
        });
        setFormData({ name: "", email: "", phone: "", subject: "", message: "" });
      } else {
        throw new Error('Failed to send message');
      }
    } catch (error) {
      toast({
        title: "خطا",
        description: "ارسال پیام با خطا مواجه شد. لطفا دوباره تلاش کنید.",
        variant: "destructive",
      });
    } finally {
      setIsSubmitting(false);
    }
  };

  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "AboutPage",
    "mainEntity": {
      "@type": "EducationalOrganization",
      "name": "Jahat Educational Institute",
      "foundingDate": "2001",
      "employees": teamMembers.map(member => ({
        "@type": "Person",
        "name": member.name,
        "jobTitle": member.role,
        "description": member.description
      }))
    }
  };

  return (
    <div className="min-h-screen font-sans">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
      />

      {/* Hero Section */}
      <section className="relative bg-linear-to-br from-blue-50 via-white to-indigo-50 pt-32 pb-16 lg:pt-40 lg:pb-24 overflow-hidden">
        {/* Abstract decorative elements */}
        <div className="absolute top-0 right-1/4 w-96 h-96 bg-blue-400/5 rounded-full blur-3xl" />
        <div className="absolute bottom-10 left-10 w-72 h-72 bg-indigo-500/5 rounded-full blur-3xl" />

        <div className="container mx-auto px-4 sm:px-6 lg:px-8 relative z-10">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-12 items-center">
            {/* Right Column: Text & Badges (First in RTL flow) */}
            <div
              className={`space-y-8 order-last lg:order-first transition-all duration-1000 ${
                isLoaded
                  ? "opacity-100 translate-y-0"
                  : "opacity-0 translate-y-10"
              }`}
            >
              <div className="space-y-4">
                <Badge className="bg-primary text-white hover:bg-primary/90 px-3 py-1 rounded-full text-xs font-semibold tracking-wide">
                  <Sparkles className="h-3.5 w-3.5 me-1.5 inline-block text-yellow-300" />
                  شناخت بیشتر آکادمی جهت
                </Badge>
                <h1 className="text-4xl sm:text-5xl lg:text-6xl font-extrabold text-[#004e75] leading-tight">
                  درباره مؤسسه آموزشی
                  <span className="text-primary block mt-2">
                    و پژوهشی جهت
                  </span>
                </h1>
                <p className="text-lg text-slate-600 leading-relaxed max-w-xl">
                  جهت نمادی از سرآمدی آموزشی است که به توانمندسازی دانش‌آموزان و متحول کردن زندگی آن‌ها از طریق آموزش‌های باکیفیت اختصاص یافته است.
                </p>
              </div>

              <div className="flex flex-wrap gap-4">
                <Link href="#contact">
                  <Button
                    size="lg"
                    className="bg-primary hover:bg-primary/90 text-white font-bold px-8 py-6 rounded-2xl shadow-lg shadow-primary/20 transition-all hover:scale-105 cursor-pointer"
                  >
                    ارتباط با ما و مشاوره
                  </Button>
                </Link>
                <Link href="/courses">
                  <Button
                    size="lg"
                    variant="outline"
                    className="border-2 border-primary text-primary hover:bg-primary/10 hover:text-primary font-bold px-8 py-6 rounded-2xl transition-all hover:scale-105 cursor-pointer"
                  >
                    مشاهده دوره‌های آموزشی
                  </Button>
                </Link>
              </div>
            </div>

            {/* Left Column: Image wrapper */}
            <div
              className={`relative flex justify-center order-first lg:order-last transition-all duration-1000 delay-200 ${
                isLoaded ? "opacity-100 scale-100" : "opacity-0 scale-95"
              }`}
            >
              <div className="relative w-full max-w-120 aspect-4/3 rounded-3xl overflow-hidden shadow-2xl bg-white border border-slate-100 p-4">
                <Image
                  src="/images/about_hero.jpg"
                  fill
                  priority
                  sizes="(max-width: 768px) 100vw, 480px"
                  alt="دانش‌آموزان در حال یادگیری در موسسه جهت"
                  className="object-cover rounded-2xl"
                />
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Introduction / Story Section */}
      <section className="py-20 bg-white">
        <div className="container mx-auto px-4 sm:px-6 lg:px-8">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-12 items-center">
            {/* Story Text (Right Column in RTL) */}
            <div className="space-y-6">
              <div className="space-y-4">
                <Badge className="bg-primary/10 text-primary hover:bg-primary/20 px-3 py-1 rounded-full text-xs font-semibold tracking-wide">
                  پیشینه ما
                </Badge>
                <h2 className="text-3xl font-extrabold text-primary">
                  داستان ما
                </h2>
                <div className="h-1.5 w-24 bg-accent rounded-full" />
              </div>
              <p className="text-base text-slate-600 leading-relaxed">
                مؤسسه آموزشی جهت با چشم‌اندازی روشن برای ساخت یک محیط یادگیری نخبه‌پرور شکل گرفت: ایجاد مؤسسه‌ای در سطح جهانی که دانشجویان را توانمند ساخته و آینده جوانان بااستعداد را رقم می‌زند. آنچه با گروه کوچکی از دانش‌آموزان آغاز شد، اکنون به یک مرکز آموزشی پیشرو تبدیل شده است که سالانه به بیش از ۱,۲۰۰ شرکت‌کننده خدمت‌رسانی می‌کند.
              </p>
              <p className="text-base text-slate-600 leading-relaxed">
                در طول دو دهه گذشته، ما متعهد به اصول بنیادی خود یعنی سرآمدی، نوآوری و همه‌گیری باقی مانده‌ایم. برنامه‌های ما برای پاسخگویی به نیازهای در حال تغییر آموزش قرن بیست و یکم تکامل یافته و روش‌های نوین تدریس و فناوری‌های آموزشی روز را در بر گرفته‌اند.
              </p>
              
              <div className="grid grid-cols-2 gap-6 pt-6">
                <div className="flex items-center gap-4">
                  <div className="p-4 rounded-2xl bg-amber-50 text-amber-700 shrink-0">
                    <Award className="h-8 w-8" />
                  </div>
                  <div>
                    <p className="font-extrabold text-2xl text-[#004e75]">۲۰+</p>
                    <p className="text-xs text-slate-500 font-bold">سال سابقه درخشان</p>
                  </div>
                </div>
                <div className="flex items-center gap-4">
                  <div className="p-4 rounded-2xl bg-blue-50 text-blue-700 shrink-0">
                    <Users className="h-8 w-8" />
                  </div>
                  <div>
                    <p className="font-extrabold text-2xl text-[#004e75]">۱,۲۰۰+</p>
                    <p className="text-xs text-slate-500 font-bold">دانش‌آموخته موفق</p>
                  </div>
                </div>
              </div>
            </div>
            
            {/* Story Image (Left Column in RTL) */}
            <div className="relative w-full aspect-video rounded-3xl overflow-hidden shadow-2xl bg-white border border-slate-100 p-2.5">
              <Image
                src="/images/about_campus.jpg"
                fill
                sizes="(max-width: 1024px) 100vw, 600px"
                alt="پردیس موسسه آموزشی جهت"
                className="object-cover rounded-2xl"
              />
            </div>
          </div>
        </div>
      </section>

      {/* Mission & Vision Section */}
      <section className="py-20 bg-slate-50">
        <div className="container mx-auto px-4 sm:px-6 lg:px-8">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-12">
            {/* Mission Card */}
            <Card className="p-8 rounded-3xl border-slate-100 bg-white hover:shadow-xl transition-all duration-300 flex flex-col gap-6">
              <div className="flex items-center gap-4">
                <div className="p-4 rounded-2xl bg-blue-50 text-blue-700 shrink-0">
                  <Target className="h-8 w-8" />
                </div>
                <div>
                  <h3 className="text-2xl font-extrabold text-[#004e75]">ماموریت ما</h3>
                  <div className="h-1 w-12 bg-blue-600 rounded-full mt-1" />
                </div>
              </div>
              <p className="text-base text-slate-600 leading-relaxed">
                توانمندسازی فراگیران با استفاده از روش‌های نوین تدریس، روانشناسی تربیتی و مهارت‌های رهبری برای خلق تجربه‌های یادگیری متحول‌کننده. ما متعهد به ارتقای سرآمدی در آموزش از طریق برنامه‌های جامع توسعه حرفه‌ای هستیم که تئوری را با کاربردهای عملی ترکیب می‌کند.
              </p>
              <div className="space-y-3 pt-2 mt-auto">
                {[
                  "آموزش و تربیت باکیفیت فراگیران و مدرسان",
                  "روش‌های تدریس مبتنی بر پژوهش و تجربه",
                  "توسعه مداوم مهارت‌های حرفه‌ای فراگیران"
                ].map((item, idx) => (
                  <div key={idx} className="flex items-center gap-3">
                    <div className="w-2.5 h-2.5 bg-primary rounded-full shrink-0" />
                    <span className="text-sm text-slate-750 font-bold">{item}</span>
                  </div>
                ))}
              </div>
            </Card>

            {/* Vision Card */}
            <Card className="p-8 rounded-3xl border-slate-100 bg-white hover:shadow-xl transition-all duration-300 flex flex-col gap-6">
              <div className="flex items-center gap-4">
                <div className="p-4 rounded-2xl bg-cyan-50 text-cyan-700 shrink-0">
                  <Eye className="h-8 w-8" />
                </div>
                <div>
                  <h3 className="text-2xl font-extrabold text-[#004e75]">چشم‌انداز ما</h3>
                  <div className="h-1 w-12 bg-cyan-600 rounded-full mt-1" />
                </div>
              </div>
              <p className="text-base text-slate-600 leading-relaxed">
                تبدیل شدن به موسسه آموزشی پیشرو در منطقه، شناخته‌شده برای سرآمدی در آموزش، نوآوری در تدریس و سهم موثر ما در پیشرفت علمی جامعه. ما در تلاشیم تا جامعه‌ای از متخصصان خلاق و اثرگذار ایجاد کنیم.
              </p>
              <div className="space-y-3 pt-2 mt-auto">
                {[
                  "رهبری منطقه‌ای در آموزش مهارت‌های تخصصی",
                  "نوآوری در به‌کارگیری فناوری‌های آموزشی نوین",
                  "شناخت و اعتبار ملی و منطقه‌ای برای کیفیت آموزش"
                ].map((item, idx) => (
                  <div key={idx} className="flex items-center gap-3">
                    <div className="w-2.5 h-2.5 bg-[#004e75] rounded-full shrink-0" />
                    <span className="text-sm text-slate-750 font-bold">{item}</span>
                  </div>
                ))}
              </div>
            </Card>
          </div>
        </div>
      </section>

      {/* Timeline Section */}
      <section className="py-20 bg-white">
        <div className="container mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center max-w-3xl mx-auto space-y-4 mb-16">
            <h2 className="text-3xl font-extrabold text-primary">
              مسیر توسعه ما در گذر زمان
            </h2>
            <div className="h-1.5 w-24 bg-accent mx-auto rounded-full" />
            <p className="text-slate-500 font-medium">
              نقاط عطف کلیدی که موسسه ما را شکل داده و دستاوردهای ما را تعریف کرده‌اند
            </p>
          </div>
          
          <div className="relative max-w-5xl mx-auto">
            {/* Vertical line */}
            <div className="absolute left-1/2 transform -translate-x-1/2 w-1 h-full bg-slate-100 hidden lg:block" />
            
            <div className="space-y-12 relative z-10">
              {timelineEvents.map((event, index) => {
                const IconComponent = event.icon;
                return (
                  <div key={index} className={`relative flex flex-col lg:flex-row items-center ${index % 2 === 0 ? 'lg:flex-row' : 'lg:flex-row-reverse'}`}>
                    {/* Timeline dot */}
                    <div className="absolute left-1/2 transform -translate-x-1/2 w-8 h-8 rounded-full bg-white border-4 border-primary z-20 hidden lg:block shadow-sm" />
                    
                    {/* Content card */}
                    <div className={`w-full lg:w-5/12 ${index % 2 === 0 ? 'lg:pe-12 lg:text-start' : 'lg:ps-12 lg:text-start'}`}>
                      <Card className="hover:shadow-xl transition-all duration-300 border-slate-100 bg-white rounded-3xl p-6 hover:-translate-y-1">
                        <div className="flex items-center gap-4 mb-4">
                          <div className="p-3 rounded-2xl bg-[#004e75]/5 text-[#004e75] shrink-0">
                            <IconComponent className="h-6 w-6" />
                          </div>
                          <div>
                            <span className="text-xs font-extrabold text-primary tracking-wider bg-primary/5 px-2.5 py-1 rounded-md">
                              سال {event.year}
                            </span>
                            <h3 className="text-lg font-extrabold text-[#004e75] mt-1">{event.title}</h3>
                          </div>
                        </div>
                        <p className="text-sm text-slate-500 leading-relaxed font-medium">{event.description}</p>
                      </Card>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </section>

      {/* Team Section */}
      <section className="py-20 bg-slate-50">
        <div className="container mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center max-w-3xl mx-auto space-y-4 mb-16">
            <h2 className="text-3xl font-extrabold text-primary">
              با تیم رهبری ما آشنا شوید
            </h2>
            <div className="h-1.5 w-24 bg-accent mx-auto rounded-full" />
            <p className="text-slate-500 font-medium">
              متخصصان متعهدی که به سرآمدی و نوآوری آموزشی پایبند هستند
            </p>
          </div>
          
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-8">
            {teamMembers.map((member, index) => (
              <Card key={index} className="text-center hover:shadow-xl transition-all duration-300 bg-white border-slate-100 rounded-3xl p-6 hover:-translate-y-1.5 flex flex-col justify-between h-full">
                <div className="space-y-4">
                  <div className="w-24 h-24 rounded-full mx-auto bg-linear-to-br from-blue-500/10 to-indigo-500/10 text-[#004e75] font-extrabold flex items-center justify-center border-4 border-white text-3xl shadow-md">
                    {member.name[0]}
                  </div>
                  <div>
                    <h3 className="text-lg font-extrabold text-[#004e75]">{member.name}</h3>
                    <Badge className="mt-2 bg-slate-100 hover:bg-slate-150 text-slate-600 font-bold border-0">
                      {member.role}
                    </Badge>
                  </div>
                  <p className="text-xs text-slate-500 font-medium leading-relaxed">{member.description}</p>
                </div>
              </Card>
            ))}
          </div>
        </div>
      </section>

      {/* FAQ Section */}
      <section className="py-20 bg-white border-t border-slate-100">
        <div className="container mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center max-w-3xl mx-auto space-y-4 mb-16">
            <h2 className="text-3xl font-extrabold text-primary">
              پرسش‌های متداول
            </h2>
            <div className="h-1.5 w-24 bg-accent mx-auto rounded-full" />
            <p className="text-slate-500 font-medium">
              پاسخ‌های سریع به سوالات متداول درباره دوره‌ها، گواهینامه‌ها و موسسه جهت
            </p>
          </div>
          
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6 max-w-5xl mx-auto">
            {[
              { q: "چگونه در یک دوره ثبت‌نام کنم؟", a: "شما می‌توانید به صورت آنلاین با مراجعه به صفحه دوره‌ها، دوره مورد نظر خود را انتخاب کرده و ثبت‌نام کنید. همچنین می‌توانید برای ثبت‌نام حضوری به پردیس ما مراجعه کنید." },
              { q: "شرایط پذیرش چیست؟", a: "شرایط ثبت‌نام بسته به هر دوره متفاوت است. به طور کلی، علاقه به یادگیری و پیش‌نیازهای مهارتی مربوط به هر کلاس الزامی است." },
              { q: "آیا دوره‌های آنلاین هم ارائه می‌دهید؟", a: "بله، ما هم گزینه‌های یادگیری آنلاین و هم ترکیبی (حضوری و آنلاین) را ارائه می‌دهیم. بسیاری از دوره‌ها از طریق سامانه مدیریت یادگیری پیشرفته در دسترس هستند." },
              { q: "آیا مدارک جهت معتبر هستند؟", a: "بله، جهت یک موسسه آموزشی کاملاً معتبر است و مدارک آن مورد تایید سازمان‌های مربوطه می‌باشد." },
              { q: "مدت زمان دوره‌ها چقدر است؟", a: "مدت زمان برنامه‌ها از کارگاه‌های کوتاه مهارتی (۱ تا ۴ هفته) تا دوره‌های جامع پیشرفته (بیش از ۹ هفته) متغیر است. جزئیات دقیق در صفحه هر دوره مشخص شده است." },
              { q: "چگونه گواهینامه دوره را دریافت کنم؟", a: "پس از تکمیل موفقیت‌آمیز تمام مباحث دوره و قبولی در ارزیابی نهایی، گواهینامه معتبر دیجیتال و فیزیکی شما صادر خواهد شد." }
            ].map((faq, index) => (
              <div key={index} className="border border-slate-100 bg-white hover:border-primary hover:shadow-md transition-all duration-300 rounded-3xl p-6">
                <h3 className="text-base font-extrabold text-[#004e75] mb-2 flex items-center gap-2">
                  <span className="w-1.5 h-1.5 bg-primary rounded-full shrink-0" />
                  {faq.q}
                </h3>
                <p className="text-sm text-slate-500 leading-relaxed font-medium ps-3.5">{faq.a}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Contact Content Section */}
      <section id="contact" className="py-20 bg-slate-50 border-t border-slate-100 scroll-mt-24">
        <div className="container mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center max-w-3xl mx-auto space-y-4 mb-16">
            <Badge className="bg-primary text-white hover:bg-primary/90 px-3 py-1 rounded-full text-xs font-semibold tracking-wide">
              ارتباط با ما
            </Badge>
            <h2 className="text-3xl font-extrabold text-primary">
              با ما در تماس باشید
            </h2>
            <div className="h-1.5 w-24 bg-accent mx-auto rounded-full" />
            <p className="text-slate-500 font-medium">
              ما اینجا هستیم تا به شما در طول مسیر آموزشی‌تان کمک کنیم. برای هرگونه سوال، پشتیبانی یا اطلاعات با ما تماس بگیرید.
            </p>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-8 max-w-6xl mx-auto">
            {/* Contact Form */}
            <div className="lg:col-span-2">
              <Card className="shadow-xl border-slate-100 bg-white rounded-3xl overflow-hidden p-8">
                <h3 className="text-xl font-extrabold text-[#004e75] mb-6">ارسال پیام به ما</h3>
                <form onSubmit={handleSubmit} className="space-y-6">
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                    <div className="space-y-2">
                      <Label htmlFor="name" className="text-slate-700 font-bold text-xs">
                        نام و نام خانوادگی *
                      </Label>
                      <Input
                        id="name"
                        name="name"
                        type="text"
                        value={formData.name}
                        onChange={handleInputChange}
                        required
                        placeholder="مثال: علی رضایی"
                        className="border-slate-200 bg-white focus:border-primary focus:ring-primary rounded-xl text-sm"
                      />
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="email" className="text-slate-700 font-bold text-xs">
                        آدرس ایمیل *
                      </Label>
                      <Input
                        id="email"
                        name="email"
                        type="email"
                        value={formData.email}
                        onChange={handleInputChange}
                        required
                        placeholder="example@gmail.com"
                        className="border-slate-200 bg-white focus:border-primary focus:ring-primary rounded-xl text-sm"
                      />
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="phone" className="text-slate-700 font-bold text-xs">
                        شماره تلفن
                      </Label>
                      <Input
                        id="phone"
                        name="phone"
                        type="tel"
                        value={formData.phone}
                        onChange={handleInputChange}
                        placeholder="مثال: ۰۹۱۲۳۴۵۶۷۸۹"
                        className="border-slate-200 bg-white focus:border-primary focus:ring-primary rounded-xl text-sm"
                      />
                    </div>
                  </div>
                  
                  <div className="space-y-2">
                    <Label htmlFor="subject" className="text-slate-700 font-bold text-xs">
                      موضوع پیام *
                    </Label>
                    <Input
                      id="subject"
                      name="subject"
                      type="text"
                      value={formData.subject}
                      onChange={handleInputChange}
                      required
                      placeholder="چگونه می‌توانیم به شما کمک کنیم؟"
                      className="border-slate-200 bg-white focus:border-primary focus:ring-primary rounded-xl text-sm"
                    />
                  </div>
                  
                  <div className="space-y-2">
                    <Label htmlFor="message" className="text-slate-700 font-bold text-xs">
                      متن پیام *
                    </Label>
                    <Textarea
                      id="message"
                      name="message"
                      value={formData.message}
                      onChange={handleInputChange}
                      required
                      placeholder="جزئیات پیام خود را اینجا بنویسید..."
                      rows={6}
                      className="border-slate-200 bg-white focus:border-primary focus:ring-primary rounded-xl text-sm resize-none"
                    />
                  </div>
                  
                  <Button
                    type="submit"
                    disabled={isSubmitting}
                    className="w-full bg-primary hover:bg-primary/90 text-white py-6 rounded-2xl text-base font-extrabold shadow-lg shadow-primary/20 transition-all hover:scale-[1.02] cursor-pointer"
                  >
                    {isSubmitting ? (
                      <div className="flex items-center gap-2 justify-center">
                        <div className="animate-spin rounded-full h-5 w-5 border-b-2 border-white"></div>
                        <span>در حال ارسال...</span>
                      </div>
                    ) : (
                      <div className="flex items-center justify-center gap-2">
                        <Send className="h-5 w-5 rtl:-scale-x-100" />
                        <span>ارسال پیام</span>
                      </div>
                    )}
                  </Button>
                </form>
              </Card>
            </div>

            {/* Contact Information */}
            <div className="space-y-6">
              {/* Contact Details */}
              <Card className="shadow-xl border-slate-100 bg-white rounded-3xl overflow-hidden p-6 space-y-6">
                <h3 className="text-lg font-extrabold text-[#004e75] border-b border-slate-100 pb-3">اطلاعات تماس</h3>
                <div className="space-y-5">
                  <div className="flex items-start gap-4">
                    <div className="p-2.5 rounded-xl bg-primary/10 text-primary shrink-0">
                      <MapPin className="h-5 w-5" />
                    </div>
                    <div>
                      <p className="font-extrabold text-sm text-[#004e75]">آدرس</p>
                      <p className="text-slate-500 text-xs mt-1 leading-relaxed font-medium">
                        خرمشهر، خوزستان، خیابان امام خمینی، مؤسسه آموزشی جهت
                      </p>
                    </div>
                  </div>
                  
                  <div className="flex items-start gap-4">
                    <div className="p-2.5 rounded-xl bg-primary/10 text-primary shrink-0">
                      <Phone className="h-5 w-5" />
                    </div>
                    <div>
                      <p className="font-extrabold text-sm text-[#004e75]">تلفن تماس</p>
                      <p className="text-slate-500 text-xs mt-1 font-medium" dir="ltr">+۹۸ ۶۱ ۲۳۴۵ ۶۷۸۹</p>
                      <p className="text-slate-500 text-xs mt-0.5 font-medium" dir="ltr">+۹۸ ۶۱ ۲۳۴۵ ۶۷۹۰</p>
                    </div>
                  </div>
                  
                  <div className="flex items-start gap-4">
                    <div className="p-2.5 rounded-xl bg-primary/10 text-primary shrink-0">
                      <Mail className="h-5 w-5" />
                    </div>
                    <div>
                      <p className="font-extrabold text-sm text-[#004e75]">ایمیل</p>
                      <p className="text-slate-500 text-xs mt-1 font-medium">info@jahatintl.com</p>
                      <p className="text-slate-500 text-xs mt-0.5 font-medium">support@jahatintl.com</p>
                    </div>
                  </div>
                  
                  <div className="flex items-start gap-4">
                    <div className="p-2.5 rounded-xl bg-primary/10 text-primary shrink-0">
                      <Clock className="h-5 w-5" />
                    </div>
                    <div>
                      <p className="font-extrabold text-sm text-[#004e75]">ساعات کاری</p>
                      <p className="text-slate-500 text-xs mt-1 leading-relaxed font-medium">
                        شنبه تا چهارشنبه: ۸:۰۰ صبح تا ۴:۰۰ بعد از ظهر<br />
                        پنج‌شنبه: ۸:۰۰ صبح تا ۲:۰۰ بعد از ظهر<br />
                        جمعه: تعطیل
                      </p>
                    </div>
                  </div>
                </div>
              </Card>

              {/* Social Media */}
              <Card className="shadow-xl border-slate-100 bg-white rounded-3xl overflow-hidden p-6 space-y-4">
                <h3 className="text-lg font-extrabold text-[#004e75] border-b border-slate-100 pb-3">ما را دنبال کنید</h3>
                <p className="text-xs text-slate-500 leading-relaxed font-medium">
                  برای مطلع شدن از آخرین اخبار و به‌روزرسانی‌ها، ما را در شبکه‌های اجتماعی دنبال کنید.
                </p>
                <div className="flex gap-3 pt-2">
                  {[
                    { icon: Facebook, label: "Facebook", bg: "bg-blue-600" },
                    { icon: Twitter, label: "Twitter", bg: "bg-sky-500" },
                    { icon: Instagram, label: "Instagram", bg: "bg-pink-600" },
                    { icon: MessageCircle, label: "Telegram/WhatsApp", bg: "bg-emerald-600" }
                  ].map((soc, idx) => {
                    const SocIcon = soc.icon;
                    return (
                      <a 
                        key={idx}
                        href="#" 
                        className={`${soc.bg} text-white p-3 rounded-2xl hover:scale-110 transition-transform shadow-md`}
                        aria-label={soc.label}
                      >
                        <SocIcon className="h-5 w-5" />
                      </a>
                    );
                  })}
                </div>
              </Card>
            </div>
          </div>
        </div>
      </section>

      {/* Map Section */}
      <section className="py-20 bg-white border-t border-slate-100">
        <div className="container mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center max-w-3xl mx-auto space-y-4 mb-12">
            <h2 className="text-3xl font-extrabold text-primary">
              موقعیت ما روی نقشه
            </h2>
            <div className="h-1.5 w-24 bg-accent mx-auto rounded-full" />
            <p className="text-slate-500 font-medium">
              از پردیس ما در خرمشهر، خوزستان بازدید کنید
            </p>
          </div>
          
          <div className="rounded-3xl overflow-hidden shadow-2xl max-w-5xl mx-auto border border-slate-100 p-2.5 bg-white">
            <iframe
              src="https://www.google.com/maps/embed?pb=!1m18!1m12!1m3!1d3477.5!2d48.1!3d30.4!2m3!1f0!2f0!3f0!3m2!1i1024!2i768!4f13.1!3m3!1m2!1s0x0%3A0x0!2zMzDCsDI0JzAwLjAiTiA0OMKwMDYnMDAuMCJF!5e0!3m2!1sen!2sir!4v1600000000000!5m2!1sen!2sir"
              width="100%"
              height="450"
              style={{ border: 0 }}
              allowFullScreen
              loading="lazy"
              referrerPolicy="no-referrer-when-downgrade"
              className="w-full rounded-2xl"
            />
          </div>
        </div>
      </section>

      {/* Call to Action */}
      <section className="py-12">
        <div className="container mx-auto px-4 sm:px-6 lg:px-8">
          <div className="relative mx-auto max-w-4xl">
            {/* SVG clip-path definition for rounded inverted corner */}
            <svg className="absolute w-0 h-0">
              <defs>
                <clipPath
                  id="inverted-corner-top-right-clip"
                  clipPathUnits="objectBoundingBox"
                >
                  <path d="M 0.05,0 L 0.67,0 Q 0.70,0 0.72,0.024 L 0.735,0.042 Q 0.75,0.06 0.78,0.06 L 0.95,0.06 Q 1,0.06 1,0.14 L 1,0.92 Q 1,1 0.95,1 L 0.05,1 Q 0,1 0,0.92 L 0,0.08 Q 0,0 0.05,0 Z" />
                </clipPath>
              </defs>
            </svg>

            {/* Main card with inverted corner */}
            <div
              className="relative py-20 px-8 sm:px-12 text-center space-y-8 bg-linear-to-r from-blue-700 to-indigo-800 text-white overflow-hidden border border-cyan-400/30"
              style={{
                clipPath: "url(#inverted-corner-top-right-clip)",
              }}
            >
              {/* Decorative elements */}
              <div className="absolute top-0 right-0 w-64 h-64 bg-cyan-500/10 rounded-full blur-3xl" />
              <div className="absolute bottom-0 left-0 w-48 h-48 bg-teal-500/10 rounded-full blur-3xl" />

              {/* Content */}
              <div className="relative z-10 space-y-8">
                <h2 className="text-3xl sm:text-4xl font-extrabold max-w-2xl mx-auto leading-tight">
                  آماده‌اید مهارت‌های کاربردی خود را تقویت کنید؟
                </h2>
                <p className="text-lg text-blue-100 max-w-xl mx-auto">
                  به جمع هزاران دانش‌آموز موفقی بپیوندید که مهارت‌های لازم برای
                  بازار کار را با متدهای نوین آکادمی جهت آموخته‌اند.
                </p>
                <div className="flex flex-col sm:flex-row gap-4 justify-center pt-4">
                  <Link href="/courses">
                    <Button
                      size="lg"
                      className="bg-yellow-400 hover:bg-yellow-300 text-primary font-extrabold px-8 py-6 rounded-2xl transition-transform hover:scale-105 shadow-xl cursor-pointer"
                    >
                      همین حالا ثبت‌نام کنید
                    </Button>
                  </Link>
                  <Link href="#contact">
                    <Button
                      size="lg"
                      className="bg-transparent border-2 border-white text-white hover:bg-white hover:text-primary font-extrabold px-8 py-6 rounded-2xl transition-transform hover:scale-105 cursor-pointer"
                    >
                      مشاوره و ارزیابی رایگان
                    </Button>
                  </Link>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
