import { Metadata } from "next";
import Link from "next/link";
import Image from "next/image";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Sparkles,
  Target,
  Eye,
  BookOpen,
  Brain,
  Video,
  FileCheck2,
  Users2,
  CheckCircle2,
  ArrowLeft,
  ArrowRight,
  GraduationCap,
  Lightbulb,
  Repeat,
  Compass,
  Layers,
  Phone,
  Mail,
  MapPin,
  Clock,
  ShieldCheck,
  Zap,
  TrendingUp,
  Award,
  HeartHandshake,
  CalendarCheck,
  Check,
  Flame,
  ShieldAlert,
} from "lucide-react";
import { AboutContactForm } from "@/components/about/AboutContactForm";

export const metadata: Metadata = {
  title: "درباره ما - یادگیری عمیق، سریع و انیمیشنی",
  description:
    "آشنایی با داستان مؤسسه آموزشی جهت، فلسفه النجاح فی الصدق، آموزش مفهومی و انیمیشنی ریاضی، پشتیبانی فعال و ضمانت بازگشت وجه.",
  keywords: [
    "درباره مؤسسه جهت",
    "شتاب‌دهنده آموزشی جهت",
    "آموزش انیمیشنی ریاضی",
    "النجاح فی الصدق",
    "بسته آموزشی ریاضی",
    "آموزش مفهومی ریاضی",
    "ضمانت بازگشت وجه",
    "میکرولرنینگ ریاضی",
    "پشتیبانی فعال تحصیلی",
    "وبینار شب امتحان",
  ],
  alternates: {
    canonical: "/about",
  },
  openGraph: {
    title: "درباره مؤسسه آموزشی جهت | یادگیری عمیق، سریع و جذاب",
    description:
      "ما مسیر یادگیری ریاضی و مفاهیم پایه را به یک تجربه بصری و لذت‌بخش بدون استرس امتحانات تبدیل کرده‌ایم.",
    type: "website",
    locale: "fa_IR",
  },
  twitter: {
    card: "summary_large_image",
    title: "درباره مؤسسه آموزشی جهت | شتاب‌دهنده یادگیری ریاضی",
    description:
      "یادگیری عمیق و مفهومی ریاضی با انیمیشن، کتاب کار، پشتیبانی فعال و وبینارهای شب امتحان.",
  },
};

const timelineMilestones = [
  {
    year: "۱۳۹۸",
    tag: "نقطه آغاز",
    title: "شکل‌گیری ایده اولیه",
    description:
      "شکل‌گیری ایده اولیه استفاده از تکنولوژی‌های آموزشی برای بهبود، تحول و شتاب‌دهی به روند یادگیری دانش‌آموزان.",
    icon: Lightbulb,
    color: "from-blue-500/10 to-indigo-500/10 text-blue-600 border-blue-200",
  },
  {
    year: "۱۳۹۹ - ۱۴۰۰",
    tag: "نقطه عطف (دوران کرونا)",
    title: "میکرولرنینگ و تدریس بصری",
    description:
      "الزام به سمت تولید محتوای سریع، کوتاه و میکرولرنینگ؛ فراهم شدن زمینه برای توسعه عمیق‌تر روش‌های تدریس بصری و انیمیشنی.",
    icon: Zap,
    color: "from-amber-500/10 to-orange-500/10 text-amber-600 border-amber-200",
  },
  {
    year: "۱۴۰۱ - ۱۴۰۲",
    tag: "ارزیابی و تست میدانی",
    title: "اثبات اثربخشی در انواع مدارس",
    description:
      "اجرای آزمایشی تدریس گرافیکی در مدارس برتر، غیرانتفاعی و مدارس مناطق محروم؛ اثبات کاهش زمان آموزش، افزایش درک مطلب و جهش تمرکز.",
    icon: TrendingUp,
    color:
      "from-emerald-500/10 to-teal-500/10 text-emerald-600 border-emerald-200",
  },
  {
    year: "۱۴۰۳",
    tag: "شتاب‌دهی و توسعه",
    title: "تبدیل به شتاب‌دهنده آموزشی",
    description:
      "انسجام تیم تخصصی، اضافه شدن شیوه‌های مطالعه و سیستم یادگیری عمیق ریاضی و تکامل ساختار شتاب‌دهنده جهت.",
    icon: Flame,
    color:
      "from-purple-500/10 to-pink-500/10 text-purple-600 border-purple-200",
  },
  {
    year: "امروز",
    tag: "رونمایی از محصول جامع",
    title: "بسته کامل انیمیشن و پشتیبانی",
    description:
      "عرضه اولین بسته جامع آموزشی مبتنی بر انیمیشن، کتاب کار متناظر، پشتیبانی فعال و وبینارهای اختصاصی شب امتحان.",
    icon: Award,
    color: "from-cyan-500/10 to-blue-500/10 text-primary border-cyan-200",
  },
];

const featuresVsBenefits = [
  {
    featureTitle: "محتوای تماماً گرافیکی و انیمیشنی",
    featureDesc:
      "تولید ویدیوهای بصری سه‌بعدی و دوبعدی با کیفیت بالا برای تمامی مباحث.",
    benefitBadge: "صرفه‌جویی ۷۵٪ در زمان آموزش",
    benefitTitle: "۱۰ دقیقه به جای ۴۰ دقیقه",
    benefitDesc:
      "کاهش زمان آموزش به یک‌چهارم (مشاهده آموزش ۱۰ دقیقه‌ای به جای ۴۰ دقیقه سردرگمی) و فعال‌سازی هم‌زمان بخش‌های دیداری و تحلیلی مغز.",
    icon: Video,
    color: "blue",
  },
  {
    featureTitle: "آموزش از صفر مطلق (پایهٔ پایه)",
    featureDesc:
      "شروع بدون پیش‌فرض از ساده‌ترین اصول و جبران تمام افت‌های قبلی.",
    benefitBadge: "بدون نیاز به پیش‌زمینه",
    benefitTitle: "رفع ریشه‌ای خلأهای یادگیری",
    benefitDesc:
      "عدم نیاز به پیش‌زمینه قوی؛ پوشش کامل ضرب، تقسیم و جبر پایه در مقدمه برای دانش‌آموزانی که پایه‌شان ضعیف بوده است.",
    icon: Brain,
    color: "emerald",
  },
  {
    featureTitle: "تقویت تجسم سه‌بعدی و فضایی",
    featureDesc: "نمایش متحرک شکل‌های هندسی، احجام و معادلات در فضا.",
    benefitBadge: "آمادگی تیزهوشان و مهندسی",
    benefitTitle: "درک آسان مفاهیم پیچیده",
    benefitDesc:
      "آماده‌سازی ذهن برای سوالات مفهومی آزمون‌های تیزهوشان، تفکر مهندسی و تجسم ذهنی آسان‌تر مسائل پیچیده ریاضی.",
    icon: Layers,
    color: "purple",
  },
  {
    featureTitle: "کتاب کار متناظر + پوشش امتحانات",
    featureDesc: "جزوه و کتاب کار گام‌به‌گام تطبیق‌یافته با تک‌تک ویدیوها.",
    benefitBadge: "صفر شدن استرس امتحانات",
    benefitTitle: "حل کامل نمونه سوالات استاندارد",
    benefitDesc:
      "صفر شدن استرس امتحانات پایان‌ترم و نهایی با حل تشریحی و خط‌به‌خط تمامی نمونه سوالات پرتکرار و امتحانی استاندارد.",
    icon: FileCheck2,
    color: "amber",
  },
  {
    featureTitle: "بهینه‌سازی زمان مطالعه",
    featureDesc: "ساختار میکرولرنینگ هدفمند با بخش‌بندی فشرده و دقیق سرفصل‌ها.",
    benefitBadge: "مرور فوق‌سریع",
    benefitTitle: "امکان ۱۲ بار مرور کامل",
    benefitDesc:
      "امکان مرور بیش از ۱۲ باره کتاب و مباحث در طول سال تحصیلی با صرف تنها روزی ۱۰ دقیقه وقت باکیفیت و مفید.",
    icon: Repeat,
    color: "cyan",
  },
];

const faqs = [
  {
    q: "مؤسسه آموزشی «جهت» چیست و چه تفاوتی با سایر آموزش‌ها دارد؟",
    a: "جهت یک شتاب‌دهنده آموزشی است که به جای ویدیوهای طولانی ۴۰ دقیقه‌ای و حفظ فرمول، مفاهیم را از پایه با پویانمایی و میکرولرنینگ ۱۰ دقیقه‌ای آموزش می‌دهد تا یادگیری بدون استرس، عمیق و سریع رخ دهد.",
  },
  {
    q: "ضمانت بازگشت وجه مؤسسه جهت چگونه کار می‌کند؟",
    a: "ما به اثربخشی و کیفیت آموزشی خود اطمینان ۱۰۰٪ داریم. در صورتی که پس از استفاده منظم از بسته و تمرینات، نتیجه لازم حاصل نشود، وجه پرداختی بدون قید و شرط عودت داده می‌شود.",
  },
  {
    q: "پشتیبانی فعال (Proactive Mentorship) دقیقاً شامل چه مواردی است؟",
    a: "پشتیبانان تحصیلی جهت صرفاً منتظر طرح پرسش نمی‌مانند؛ بلکه طبق جدول زمانی منظم، وضعیت پیشرفت دانش‌آموز را پیگیری، رفع اشکال کرده و مشاوره‌های انگیزشی لازم را ارائه می‌دهند.",
  },
  {
    q: "وبینارهای شب امتحان چگونه برگزار می‌شوند؟",
    a: "پیش از امتحانات نوبت اول و دوم، جلسات زنده جمع‌بندی سریع و رفع اشکال ویژه سوالات پرتکرار و محتمل امتحانی برای دانش‌آموزان بسته برگزار می‌شود تا با نهایت آمادگی سر جلسه حاضر شوند.",
  },
  {
    q: "آیا برای استفاده از بسته، نیاز به پایه قوی در ریاضی هست؟",
    a: "خیر، آموزش از صفر مطلق شروع می‌شود و حتی پیش‌نیازهای پایه مثل جدول ضرب، تقسیم و پایه‌های قبلی به صورت تصویری یادآوری می‌شوند تا هر دانش‌آموزی با هر سطحی بتواند مسلط شود.",
  },
  {
    q: "چگونه می‌توان در دوره‌ها ثبت‌نام کرد یا مشاوره دریافت نمود؟",
    a: "شما می‌توانید از طریق بخش دوره‌ها در سایت دوره مورد نظر را انتخاب و ثبت‌نام نمایید، یا با پر کردن فرم تماس در انتهای همین صفحه، از مشاوره رایگان کارشناسان آموزشی جهت بهره‌مند شوید.",
  },
];

export default function AboutPage() {
  const jsonLd = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "AboutPage",
        "@id": "https://jahatedu.ir/about#webpage",
        url: "https://jahatedu.ir/about",
        name: "درباره مؤسسه آموزشی جهت | یادگیری عمیق، سریع و جذاب",
        description:
          "شتاب‌دهنده آموزشی جهت، آموزش انیمیشنی ریاضی بدون استرس، پشتیبانی فعال و ضمانت بازگشت وجه.",
        mainEntity: {
          "@type": "EducationalOrganization",
          "@id": "https://jahatedu.ir/#organization",
          name: "مؤسسه آموزشی جهت",
          url: "https://jahatedu.ir",
          logo: "https://jahatedu.ir/images/logo-icon-jahat.png",
          description:
            "شتاب‌دهنده قدرتمند آموزشی برای یادگیری بصری، سریع و ماندگار ریاضی",
          slogan: "النجاح فی الصدق - با جهت، برای موفقیت جهت بگیر",
          knowsAbout: [
            "آموزش انیمیشنی ریاضی",
            "آموزش مفهومی ریاضی متوسطه اول",
            "میکرولرنینگ تحصیلی",
            "وبینارهای شب امتحان",
            "سیستم مطالعه مفهومی",
          ],
        },
      },
      {
        "@type": "FAQPage",
        "@id": "https://jahatedu.ir/about#faq",
        mainEntity: faqs.map((faq) => ({
          "@type": "Question",
          name: faq.q,
          acceptedAnswer: {
            "@type": "Answer",
            text: faq.a,
          },
        })),
      },
    ],
  };

  return (
    <div className="min-h-screen font-sans bg-white">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
      />

      {/* SECTION 1: Hero Section & Brand Slogan */}
      <section className="relative bg-linear-to-br from-blue-50 via-white to-indigo-50/70 pt-28 pb-16 lg:pt-36 lg:pb-24 overflow-hidden border-b border-slate-100">
        <div className="absolute top-0 right-1/4 w-96 h-96 bg-blue-400/10 rounded-full blur-3xl pointer-events-none" />
        <div className="absolute bottom-10 left-10 w-72 h-72 bg-indigo-500/10 rounded-full blur-3xl pointer-events-none" />

        <div className="container mx-auto px-4 sm:px-6 lg:px-8 relative z-10">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 items-center">
            {/* Text column */}
            <div className="lg:col-span-7 space-y-7">
              <Badge className="bg-primary/10 text-primary hover:bg-primary/20 px-3.5 py-1.5 rounded-full text-xs font-bold tracking-wide border-primary/20 flex items-center w-fit">
                <Sparkles className="h-3.5 w-3.5 me-1.5 text-amber-500 shrink-0" />
                شتاب‌دهنده آموزشی جهت
              </Badge>

              <div className="space-y-3">
                <h1 className="text-3xl sm:text-4xl lg:text-5xl font-black text-[#004e75] leading-tight tracking-tight">
                  یادگیری عمیق، سریع و جذاب؛
                  <span className="text-primary block mt-2">
                    بدون استرس امتحانات
                  </span>
                </h1>
                <p className="text-base sm:text-lg text-slate-600 leading-relaxed max-w-2xl font-medium pt-1">
                  ما مسیر یادگیری ریاضی و مفاهیم پایه را به یک تجربه بصری،
                  پرانرژی و لذت‌بخش تبدیل کرده‌ایم؛ تا دانش‌آموز به جای حفظ کردن
                  طوطی‌وار، واقعاً بفهمد و با آرامش خاطر بدرخشد.
                </p>
              </div>

              <div className="flex flex-wrap gap-4 pt-2">
                <Link href="/courses">
                  <Button
                    size="lg"
                    className="bg-primary hover:bg-primary/90 text-white font-bold px-7 py-6 rounded-2xl shadow-lg shadow-primary/25 transition-all hover:scale-105 cursor-pointer"
                  >
                    مشاهده و سفارش بسته آموزشی
                    <ArrowLeft className="h-4 w-4 ms-2 rtl:-scale-x-100" />
                  </Button>
                </Link>
                <Link href="#contact">
                  <Button
                    size="lg"
                    variant="outline"
                    className="border-2 border-primary text-primary hover:bg-primary/10 hover:text-primary font-bold px-7 py-6 rounded-2xl transition-all hover:scale-105 cursor-pointer"
                  >
                    ارتباط با مشاوران
                  </Button>
                </Link>
              </div>

              {/* Stat Highlights */}
              <div className="grid grid-cols-3 gap-4 pt-4 border-t border-slate-200/80">
                <div>
                  <p className="text-2xl sm:text-3xl font-black text-primary">
                    ۱۰ دقیقه
                  </p>
                  <p className="text-xs text-slate-500 font-bold mt-1">
                    به جای ۴۰ دقیقه خستگی
                  </p>
                </div>
                <div>
                  <p className="text-2xl sm:text-3xl font-black text-[#004e75]">
                    ۱۰۰٪ انیمیشنی
                  </p>
                  <p className="text-xs text-slate-500 font-bold mt-1">
                    بصری و فعال‌کننده ذهن
                  </p>
                </div>
                <div>
                  <p className="text-2xl sm:text-3xl font-black text-emerald-600">
                    ضمانت بازگشت
                  </p>
                  <p className="text-xs text-slate-500 font-bold mt-1">
                    با خیال کاملاً راحت
                  </p>
                </div>
              </div>
            </div>

            {/* Visual Teaser Column */}
            <div className="lg:col-span-5 flex justify-center">
              <div className="relative w-full max-w-md aspect-4/3 rounded-3xl overflow-hidden shadow-2xl bg-white border border-slate-100 p-3.5">
                <Image
                  src="/images/about_hero.jpg"
                  fill
                  priority
                  unoptimized
                  sizes="(max-width: 768px) 100vw, 450px"
                  alt="دانش‌آموز در حال یادگیری مفهومی در مؤسسه جهت"
                  className="object-cover rounded-2xl"
                />
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* SECTION 2: Our Journey Timeline */}
      <section
        id="journey"
        className="py-20 bg-slate-50/70 border-b border-slate-100 scroll-mt-20"
      >
        <div className="container mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center max-w-3xl mx-auto space-y-4 mb-16">
            <Badge className="bg-primary/10 text-primary px-3 py-1 rounded-full text-xs font-bold">
              داستان رشد جهت از سال ۱۳۹۸ تا کنون
            </Badge>
            <h2 className="text-3xl sm:text-4xl font-black text-[#004e75]">
              داستان ما؛ چگونه آموزش را دگرگون کردیم؟
            </h2>
            <div className="h-1.5 w-24 bg-accent mx-auto rounded-full" />
            <p className="text-slate-500 text-sm sm:text-base font-medium">
              از یک ایده نوآورانه تا تولید جامع‌ترین بسته آموزشی انیمیشنی کشور:
            </p>
          </div>

          <div className="relative max-w-4xl mx-auto">
            {/* Timeline center line for desktop */}
            <div className="hidden md:block absolute top-6 bottom-6 right-1/2 w-0.5 bg-linear-to-b from-primary/30 via-primary/50 to-primary/10 -translate-x-1/2" />

            <div className="space-y-8 md:space-y-12">
              {timelineMilestones.map((item, idx) => {
                const Icon = item.icon;
                const isEven = idx % 2 === 0;

                return (
                  <div
                    key={idx}
                    className={`relative flex flex-col md:flex-row items-center ${isEven ? "md:flex-row-reverse" : ""
                      } gap-6 md:gap-10`}
                  >
                    {/* Content Card */}
                    <div className="w-full md:w-1/2">
                      <Card className="rounded-3xl border-slate-200/80 bg-white p-6 sm:p-7 shadow-sm hover:shadow-xl transition-all duration-300 hover:-translate-y-1">
                        <div className="flex items-center justify-between gap-3 mb-3">
                          <span className="text-xs font-extrabold px-3 py-1 rounded-full bg-slate-100 text-slate-700">
                            {item.tag}
                          </span>
                          <span className="text-sm font-black text-primary tracking-wide">
                            {item.year}
                          </span>
                        </div>
                        <h3 className="text-lg font-extrabold text-[#004e75] mb-2">
                          {item.title}
                        </h3>
                        <p className="text-xs sm:text-sm text-slate-600 leading-relaxed font-normal">
                          {item.description}
                        </p>
                      </Card>
                    </div>

                    {/* Milestone Node */}
                    <div className="relative z-10 shrink-0 flex items-center justify-center">
                      <div className="w-14 h-14 rounded-2xl bg-white border-2 border-primary/30 shadow-md flex items-center justify-center p-3">
                        <div
                          className={`w-full h-full rounded-xl bg-linear-to-br ${item.color} flex items-center justify-center`}
                        >
                          <Icon className="w-5 h-5" />
                        </div>
                      </div>
                    </div>

                    {/* Empty space for opposite side on desktop */}
                    <div className="hidden md:block w-1/2" />
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </section>

      {/* SECTION 3: Core Philosophy (Al-Najah fi al-Sidq) */}
      <section className="py-20 bg-linear-to-br from-[#003853] via-[#004e75] to-[#002b40] text-white relative overflow-hidden">
        <div className="absolute top-0 right-0 w-96 h-96 bg-cyan-400/10 rounded-full blur-3xl pointer-events-none" />
        <div className="absolute bottom-0 left-0 w-96 h-96 bg-blue-500/10 rounded-full blur-3xl pointer-events-none" />

        <div className="container mx-auto px-4 sm:px-6 lg:px-8 relative z-10">
          <div className="max-w-4xl mx-auto text-center space-y-8">
            <div className="inline-flex items-center gap-2 bg-white/10 text-cyan-200 border border-white/20 px-4 py-1.5 rounded-full text-xs sm:text-sm font-bold backdrop-blur-xs">
              <HeartHandshake className="w-4 h-4 text-yellow-400" />
              ارزش و فلسفه محوری مؤسسه جهت
            </div>

              <div className="space-y-4">
                <p className="text-sm sm:text-base font-semibold text-cyan-200 tracking-wider">
                  شعار جاودانه ما:
                </p>
                <h2
                  className="text-3xl sm:text-5xl font-normal text-yellow-300 tracking-tight leading-snug font-quran"
                  style={{ fontFamily: '"Amiri Quran", "Quran", serif' }}
                >
                  « النَّجاحُ فِي الصِّدْق »
                </h2>
                <p className="text-lg sm:text-xl font-bold text-white/90">
                  (موفقیت در صداقت و راستی است)
                </p>
              </div>

            <div className="h-1 w-20 bg-yellow-400 mx-auto rounded-full" />

            <p className="text-base sm:text-lg text-blue-100 leading-relaxed font-normal max-w-2xl mx-auto">
              ما در جهت عمیقاً معتقدیم راست‌گویی و صداقت با مخاطب، اعتمادبه‌نفس
              و عزت‌نفس تیم ما را بالا می‌برد و ارتباطی محکم و ماندگار با
              دانش‌آموزان و والدین می‌سازد. وقتی با صداقت تمام از اثربخشی
              روش‌هایمان، زمان واقعی بازدهی و تلاش لازم می‌گوییم، مخاطب حقیقت را
              با قلبش حس می‌کند و با خیال آسوده همراه ما می‌شود.
            </p>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-6 pt-6 text-start">
              <div className="bg-white/5 border border-white/10 rounded-2xl p-5 backdrop-blur-xs">
                <p className="font-extrabold text-yellow-300 text-sm mb-1">
                  صداقت در مشاوره
                </p>
                <p className="text-xs text-blue-100 leading-relaxed">
                  راهنمایی متناسب با سطح واقعی دانش‌آموز، بدون بزرگ‌نمایی یا
                  وعده‌های توخالی.
                </p>
              </div>
              <div className="bg-white/5 border border-white/10 rounded-2xl p-5 backdrop-blur-xs">
                <p className="font-extrabold text-yellow-300 text-sm mb-1">
                  شفافیت کامل محتوا
                </p>
                <p className="text-xs text-blue-100 leading-relaxed">
                  ارائه نمونه تدریس‌های واقعی تا دانش‌آموز قبل از تهیه کیفیت و
                  سبک را ببیند.
                </p>
              </div>
              <div className="bg-white/5 border border-white/10 rounded-2xl p-5 backdrop-blur-xs">
                <p className="font-extrabold text-yellow-300 text-sm mb-1">
                  تعهد اخلاقی به نتیجه
                </p>
                <p className="text-xs text-blue-100 leading-relaxed">
                  پایبندی ۱۰۰٪ به ضمانت بازگشت وجه و همراهی مستمر تا تسلط کامل
                  دانش‌آموز.
                </p>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* SECTION 4: Features vs Benefits */}
      <section className="py-20 bg-white">
        <div className="container mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center max-w-3xl mx-auto space-y-4 mb-16">
            <Badge className="bg-primary/10 text-primary px-3 py-1 rounded-full text-xs font-bold">
              تفاوت عملکردی بسته جهت
            </Badge>
            <h2 className="text-3xl sm:text-4xl font-black text-[#004e75]">
              ویژگی‌ها در برابر مزایای ملموس برای دانش‌آموز
            </h2>
            <div className="h-1.5 w-24 bg-accent mx-auto rounded-full" />
            <p className="text-slate-500 text-sm sm:text-base font-medium">
              هر ویژگی فنی در بسته آموزشی جهت، دقیقاً چه سودی برای دانش‌آموز خلق
              می‌کند؟
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 max-w-6xl mx-auto">
            {featuresVsBenefits.map((item, idx) => {
              const Icon = item.icon;
              return (
                <Card
                  key={idx}
                  className="rounded-3xl border-slate-200/90 bg-slate-50/50 p-6 hover:shadow-xl hover:bg-white hover:border-primary/40 transition-all duration-300 flex flex-col justify-between group"
                >
                  <div className="space-y-4">
                    {/* Top: Feature */}
                    <div className="flex items-center gap-3">
                      <div className="p-3 rounded-2xl bg-primary/10 text-primary group-hover:bg-primary group-hover:text-white transition-colors duration-300 shrink-0">
                        <Icon className="h-6 w-6" />
                      </div>
                      <div>
                        <span className="text-[11px] font-bold text-slate-400 block">
                          ویژگی بسته
                        </span>
                        <h3 className="text-sm font-extrabold text-[#004e75]">
                          {item.featureTitle}
                        </h3>
                      </div>
                    </div>

                    <p className="text-xs text-slate-500 leading-relaxed font-normal">
                      {item.featureDesc}
                    </p>

                    {/* Benefit Divider & Highlight */}
                    <div className="pt-4 border-t border-slate-200 space-y-2.5">
                      <span className="inline-flex items-center gap-1 text-[11px] font-extrabold px-2.5 py-1 rounded-full bg-emerald-100 text-emerald-800">
                        <Check className="w-3 h-3" />
                        {item.benefitBadge}
                      </span>
                      <h4 className="text-sm font-extrabold text-slate-800">
                        {item.benefitTitle}
                      </h4>
                      <p className="text-xs text-slate-600 leading-relaxed font-medium">
                        {item.benefitDesc}
                      </p>
                    </div>
                  </div>
                </Card>
              );
            })}

            {/* Quick summary box */}
            <div className="rounded-3xl bg-linear-to-br from-primary to-[#004e75] text-white p-7 flex flex-col justify-between shadow-lg">
              <div className="space-y-3">
                <div className="p-3 rounded-2xl bg-white/10 w-fit text-yellow-300">
                  <Sparkles className="w-6 h-6" />
                </div>
                <h3 className="text-lg font-black leading-snug">
                  نتیجه نهایی: یادگیری لذت‌بخش با صرف کمترین زمان
                </h3>
                <p className="text-xs text-blue-100 leading-relaxed">
                  ترکیب انیمیشن، کتاب کار و پشتیبانی فعال، ترس از ریاضی را برای
                  همیشه به اعتمادبه‌نفس در حل مسئله تبدیل می‌کند.
                </p>
              </div>
              <Link href="/courses" className="mt-6">
                <Button className="w-full bg-yellow-400 hover:bg-yellow-300 text-slate-900 font-extrabold rounded-xl py-5 cursor-pointer">
                  مشاهده دوره‌ها
                  <ArrowLeft className="w-4 h-4 ms-1 rtl:-scale-x-100" />
                </Button>
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* SECTION 5: Support & Quality Guarantee */}
      <section className="py-20 bg-slate-50 border-y border-slate-100">
        <div className="container mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center max-w-3xl mx-auto space-y-4 mb-16">
            <Badge className="bg-emerald-100 text-emerald-800 px-3 py-1 rounded-full text-xs font-bold">
              تعهد ما به همراهی و کیفیت
            </Badge>
            <h2 className="text-3xl sm:text-4xl font-black text-[#004e75]">
              پشتیبانی فعال و ضمانت کیفیت ۱۰۰٪
            </h2>
            <div className="h-1.5 w-24 bg-accent mx-auto rounded-full" />
            <p className="text-slate-500 text-sm sm:text-base font-medium">
              شما تنها یک بسته آموزشی تهیه نمی‌کنید؛ بلکه یک تیم همراه را در
              کنار فرزندتان خواهید داشت:
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-8 max-w-6xl mx-auto">
            {/* Pillar 1 */}
            <Card className="rounded-3xl border-slate-200/90 bg-white p-7 hover:shadow-xl hover:-translate-y-1 transition-all duration-300 flex flex-col justify-between">
              <div className="space-y-4">
                <div className="p-4 rounded-2xl bg-blue-50 text-blue-600 w-fit">
                  <Users2 className="h-7 w-7" />
                </div>
                <div className="space-y-1">
                  <span className="text-xs font-bold text-blue-600">
                    Proactive Mentorship
                  </span>
                  <h3 className="text-xl font-extrabold text-[#004e75]">
                    پشتیبانی فعال تحصیلی
                  </h3>
                </div>
                <p className="text-xs sm:text-sm text-slate-600 leading-relaxed font-normal">
                  پشتیبانان ما منتظر پرسش دانش‌آموز نمی‌مانند؛ بلکه به صورت منظم
                  و فعالانه، روند مطالعه، تکالیف و عملکرد دانش‌آموز را پیگیری و
                  مشاوره می‌دهند.
                </p>
              </div>
              <div className="pt-4 mt-6 border-t border-slate-100 flex items-center gap-2 text-xs font-bold text-blue-700">
                <CheckCircle2 className="w-4 h-4 text-blue-600 shrink-0" />
                <span>پیگیری هفتگی و برنامه‌ریزی اختصاصی</span>
              </div>
            </Card>

            {/* Pillar 2 */}
            <Card className="rounded-3xl border-slate-200/90 bg-white p-7 hover:shadow-xl hover:-translate-y-1 transition-all duration-300 flex flex-col justify-between">
              <div className="space-y-4">
                <div className="p-4 rounded-2xl bg-amber-50 text-amber-600 w-fit">
                  <CalendarCheck className="h-7 w-7" />
                </div>
                <div className="space-y-1">
                  <span className="text-xs font-bold text-amber-600">
                    شب امتحان بدون استرس
                  </span>
                  <h3 className="text-xl font-extrabold text-[#004e75]">
                    وبینارهای شب امتحان
                  </h3>
                </div>
                <p className="text-xs sm:text-sm text-slate-600 leading-relaxed font-normal">
                  برگزاری جلسات زنده رفع اشکال و مرور نکات کلیدی شب‌های امتحان
                  رسمی مدارس، جهت جمع‌بندی مطمئن و آمادگی کامل برای نمره ۲۰.
                </p>
              </div>
              <div className="pt-4 mt-6 border-t border-slate-100 flex items-center gap-2 text-xs font-bold text-amber-700">
                <CheckCircle2 className="w-4 h-4 text-amber-600 shrink-0" />
                <span>حل نمونه سوالات امتحانی مهم</span>
              </div>
            </Card>

            {/* Pillar 3 */}
            <Card className="rounded-3xl border-slate-200/90 bg-white p-7 hover:shadow-xl hover:-translate-y-1 transition-all duration-300 flex flex-col justify-between border-emerald-200">
              <div className="space-y-4">
                <div className="p-4 rounded-2xl bg-emerald-50 text-emerald-600 w-fit">
                  <ShieldCheck className="h-7 w-7" />
                </div>
                <div className="space-y-1">
                  <span className="text-xs font-bold text-emerald-600">
                    خرید ۱۰۰٪ امن و تضمینی
                  </span>
                  <h3 className="text-xl font-extrabold text-[#004e75]">
                    ضمانت کامل بازگشت وجه
                  </h3>
                </div>
                <p className="text-xs sm:text-sm text-slate-600 leading-relaxed font-normal">
                  بازتاب اطمینان صددرصدی ما به کیفیت و اثرگذاری بسته آموزشی. اگر
                  به هر دلیلی نتیجه مدنظر حاصل نشد، وجه پرداختی بازگردانده
                  می‌شود.
                </p>
              </div>
              <div className="pt-4 mt-6 border-t border-slate-100 flex items-center gap-2 text-xs font-bold text-emerald-700">
                <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                <span>گارانتی رضایت و اثربخشی بدون قیدوشرط</span>
              </div>
            </Card>
          </div>
        </div>
      </section>

      {/* SECTION 6: Call to Action (CTA) */}
      <section className="py-16 bg-white">
        <div className="container mx-auto px-4 sm:px-6 lg:px-8">
          <div className="max-w-4xl mx-auto rounded-3xl bg-linear-to-r from-[#004e75] to-[#002b40] text-white p-8 sm:p-12 text-center space-y-6 shadow-2xl relative overflow-hidden">
            <div className="absolute top-0 right-0 w-64 h-64 bg-cyan-400/10 rounded-full blur-3xl pointer-events-none" />
            <Badge className="bg-yellow-400/20 text-yellow-300 border-yellow-400/30 px-3.5 py-1.5 rounded-full text-xs font-bold">
              شروع یک تحول بزرگ در یادگیری
            </Badge>
            <h2 className="text-2xl sm:text-3xl lg:text-4xl font-black leading-tight">
              آماده‌اید تجربه یادگیری ریاضی را برای همیشه تغییر دهید؟
            </h2>
            <p className="text-sm sm:text-base text-blue-100 max-w-xl mx-auto leading-relaxed font-normal">
              با دوره‌های آموزش انیمیشنی ریاضی و شتاب‌دهنده جهت، استرس درس
              خواندن را به شوق یادگیری و نمرات عالی تبدیل کنید.
            </p>
            <div className="flex flex-col sm:flex-row gap-4 justify-center pt-2">
              <Link href="/courses">
                <Button
                  size="lg"
                  className="bg-yellow-400 hover:bg-yellow-300 text-slate-900 font-extrabold px-8 py-6 rounded-2xl transition-transform hover:scale-105 shadow-xl cursor-pointer"
                >
                  مشاهده و سفارش بسته آموزشی
                  <ArrowLeft className="h-4 w-4 ms-2 rtl:-scale-x-100" />
                </Button>
              </Link>
              <Link href="#contact">
                <Button
                  size="lg"
                  variant="outline"
                  className="border-2 border-white text-white hover:bg-white hover:text-slate-900 font-extrabold px-8 py-6 rounded-2xl transition-transform hover:scale-105 cursor-pointer bg-transparent"
                >
                  ارتباط با مشاوران
                </Button>
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* FAQ Section */}
      <section className="py-20 bg-slate-50 border-t border-slate-100">
        <div className="container mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center max-w-3xl mx-auto space-y-4 mb-16">
            <Badge className="bg-primary/10 text-primary px-3 py-1 rounded-full text-xs font-bold">
              پاسخ به ابهامات
            </Badge>
            <h2 className="text-3xl font-black text-[#004e75]">
              پرسش‌های متداول
            </h2>
            <div className="h-1.5 w-24 bg-accent mx-auto rounded-full" />
            <p className="text-slate-500 font-medium text-sm">
              پاسخ به ابهامات پرتکرار اولیا و دانش‌آموزان درباره ضمانت، پشتیبانی
              و شیوه یادگیری جهت
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6 max-w-5xl mx-auto">
            {faqs.map((faq, index) => (
              <div
                key={index}
                className="border border-slate-200/80 bg-white hover:border-primary/40 hover:shadow-md transition-all duration-300 rounded-3xl p-6 space-y-2"
              >
                <h3 className="text-base font-extrabold text-[#004e75] flex items-start gap-2">
                  <span className="w-2 h-2 bg-primary rounded-full shrink-0 mt-2" />
                  <span>{faq.q}</span>
                </h3>
                <p className="text-xs sm:text-sm text-slate-500 leading-relaxed font-medium ps-4">
                  {faq.a}
                </p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Contact Section */}
      <section
        id="contact"
        className="py-20 bg-white border-t border-slate-100 scroll-mt-24"
      >
        <div className="container mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center max-w-3xl mx-auto space-y-4 mb-16">
            <Badge className="bg-primary text-white px-3 py-1 rounded-full text-xs font-semibold">
              ارتباط و مشاوره
            </Badge>
            <h2 className="text-3xl font-black text-[#004e75]">
              همراه شما در مسیر درست یادگیری هستیم
            </h2>
            <div className="h-1.5 w-24 bg-accent mx-auto rounded-full" />
            <p className="text-slate-500 font-medium text-sm sm:text-base">
              برای دریافت راهنمایی درباره بسته‌های آموزشی انیمیشنی یا دریافت
              مشاوره تحصیلی، با ما در ارتباط باشید.
            </p>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 max-w-6xl mx-auto">
            {/* Form */}
            <div className="lg:col-span-7">
              <AboutContactForm />
            </div>

            {/* Info Cards */}
            <div className="lg:col-span-5 space-y-6">
              <Card className="shadow-xl border-slate-100 bg-white rounded-3xl p-6 sm:p-7 space-y-6">
                <h3 className="text-lg font-extrabold text-[#004e75] border-b border-slate-100 pb-3">
                  اطلاعات مؤسسه آموزشی جهت
                </h3>
                <div className="space-y-5">
                  <div className="flex items-start gap-4">
                    <div className="p-2.5 rounded-xl bg-primary/10 text-primary shrink-0">
                      <MapPin className="h-5 w-5" />
                    </div>
                    <div>
                      <p className="font-extrabold text-sm text-[#004e75]">
                        دفتر مرکزی
                      </p>
                      <p className="text-slate-500 text-xs mt-1 leading-relaxed font-medium">
                        خرمشهر، مؤسسه آموزشی جهت
                      </p>
                    </div>
                  </div>

                  <div className="flex items-start gap-4">
                    <div className="p-2.5 rounded-xl bg-primary/10 text-primary shrink-0">
                      <Phone className="h-5 w-5" />
                    </div>
                    <div>
                      <p className="font-extrabold text-sm text-[#004e75]">
                        شماره‌های تماس و پشتیبانی
                      </p>
                      <a
                        href="tel:+989033864332"
                        className="text-slate-600 text-xs mt-1 font-bold hover:text-primary transition-colors block"
                        dir="ltr"
                      >
                        +۹۸ ۹۰۳ ۳۸۶ ۴۳۳۲
                      </a>
                      <p className="text-slate-500 text-xs mt-0.5 font-medium">
                        شنبه تا چهارشنبه: ۹:۰۰ الی ۱۸:۰۰
                      </p>
                    </div>
                  </div>

                  <div className="flex items-start gap-4">
                    <div className="p-2.5 rounded-xl bg-primary/10 text-primary shrink-0">
                      <Mail className="h-5 w-5" />
                    </div>
                    <div>
                      <p className="font-extrabold text-sm text-[#004e75]">
                        پست الکترونیک
                      </p>
                      <a
                        href="mailto:yosefzadeali@gmail.com"
                        className="text-slate-600 text-xs mt-1 font-medium hover:text-primary transition-colors block"
                        dir="ltr"
                      >
                        yosefzadeali@gmail.com
                      </a>
                    </div>
                  </div>
                </div>
              </Card>

              {/* Call to action mini box */}
              <div className="p-6 rounded-3xl bg-linear-to-br from-blue-50 to-indigo-50 border border-blue-100 space-y-3">
                <h4 className="text-sm font-bold text-[#004e75] flex items-center gap-2">
                  <Sparkles className="w-4 h-4 text-amber-500" />
                  <span className="font-quran text-base">« النَّجاحُ فِي الصِّدْق »</span>
                </h4>
                <p className="text-xs text-slate-600 leading-relaxed font-medium">
                  صداقت با دانش‌آموز و والدین اصل نخست ماست. با آموزش انیمیشنی و
                  پشتیبانی پیگیرانه در کنار شما هستیم.
                </p>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Terms of Use & Privacy Policy */}
      <section className="py-16 bg-slate-50 border-t border-slate-100">
        <div className="container mx-auto px-4 sm:px-6 lg:px-8">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6 max-w-6xl mx-auto">
            <div
              id="terms"
              className="rounded-3xl border border-slate-200/80 bg-white p-6 sm:p-7 space-y-3 scroll-mt-24 shadow-xs"
            >
              <div className="flex items-center gap-2 text-[#004e75]">
                <ShieldCheck className="w-5 h-5 text-primary shrink-0" />
                <h2 className="text-lg font-extrabold">شرایط استفاده از سامانه جهت</h2>
              </div>
              <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">
                کلیه محتوای آموزشی، ویدیوهای انیمیشنی، جزوات و آزمون‌های ارائه شده در پلتفرم جهت متعلق به مؤسسه آموزشی جهت است و دسترسی هر حساب کاربری صرفاً برای استفاده شخصی دانش‌آموز مجاز می‌باشد.
              </p>
            </div>

            <div
              id="privacy"
              className="rounded-3xl border border-slate-200/80 bg-white p-6 sm:p-7 space-y-3 scroll-mt-24 shadow-xs"
            >
              <div className="flex items-center gap-2 text-[#004e75]">
                <ShieldAlert className="w-5 h-5 text-primary shrink-0" />
                <h2 className="text-lg font-extrabold">حریم خصوصی کاربران</h2>
              </div>
              <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">
                اطلاعات تماس، شماره موبایل و سوابق یادگیری دانش‌آموزان نزد مؤسسه آموزشی جهت محرمانه تلقی شده و تنها برای ارائه خدمات آموزشی، احراز هویت پیامکی و پشتیبانی تحصیلی استفاده می‌شود.
              </p>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
