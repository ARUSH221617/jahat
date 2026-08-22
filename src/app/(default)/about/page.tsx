import { Metadata } from "next";
import Link from "next/link";
import Image from "next/image";
import { Card, CardContent } from "@/components/ui/card";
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
  GraduationCap,
  Lightbulb,
  Repeat,
  Compass,
  Layers,
  HelpCircle,
  Phone,
  Mail,
  MapPin,
  Clock,
  Send,
  ShieldCheck,
  Zap,
} from "lucide-react";
import { AboutContactForm } from "@/components/about/AboutContactForm";

export const metadata: Metadata = {
  title: "درباره ما | مؤسسه آموزشی جهت - شتاب‌دهنده یادگیری و آموزش مفهومی",
  description:
    "مؤسسه آموزشی جهت، شتاب‌دهنده قدرتمند یادگیری بهتر و رشد دانش‌آموز است. تمرکز بر آموزش مفهومی و ریشه‌ای ریاضی متوسطه اول، سیستم مطالعه مفهومی و همراهی با والدین.",
  keywords: [
    "درباره مؤسسه جهت",
    "شتاب‌دهنده آموزشی جهت",
    "آموزش مفهومی ریاضی",
    "ریاضی متوسطه اول",
    "ریاضی هفتم",
    "ریاضی هشتم",
    "ریاضی نهم",
    "سیستم مطالعه مفهومی",
    "روش درست درس خواندن",
    "آموزش انیمیشنی ریاضی",
    "همراهی والدین تحصیلی",
    "مؤسسه جهت",
  ],
  alternates: {
    canonical: "/about",
  },
  openGraph: {
    title: "درباره مؤسسه آموزشی جهت | مسیر درست یادگیری",
    description:
      "ما در جهت باور داریم که موفقیت در درس، فقط به بیشتر درس خواندن وابسته نیست؛ مهم‌تر از آن، درست یاد گرفتن است.",
    type: "website",
    locale: "fa_IR",
  },
  twitter: {
    card: "summary_large_image",
    title: "درباره مؤسسه آموزشی جهت | شتاب‌دهنده یادگیری",
    description:
      "یادگیری مفهومی و ریشه‌ای ریاضی متوسطه اول و سیستم مطالعه هدفمند در مؤسسه جهت.",
  },
};

const learningCycleSteps = [
  {
    step: "۰۱",
    title: "یادگیری مفهومی",
    description:
      "فهمیدن عمیق و ریشه‌ای مباحث به جای حفظ کردن طوطی‌وار فرمول‌ها، با کمک آموزش‌های انیمیشنی و جذاب.",
    icon: Lightbulb,
    color: "from-blue-500/10 to-indigo-500/10 text-blue-700",
  },
  {
    step: "۰۲",
    title: "تمرین هدفمند",
    description:
      "حل گام‌به‌گام تمرین‌ها، سؤالات استاندارد و کتاب کار برای درگیر شدن فعالانه دانش‌آموز در حل مسئله.",
    icon: Brain,
    color: "from-amber-500/10 to-orange-500/10 text-amber-700",
  },
  {
    step: "۰۳",
    title: "تثبیت و درک عمیق",
    description:
      "جا افتادن ساختار و منطق مطالب در ذهن تا دانش‌آموز بداند هر فرمول و روش از کجا آمده و چگونه کار می‌کند.",
    icon: Layers,
    color: "from-emerald-500/10 to-teal-500/10 text-emerald-700",
  },
  {
    step: "۰۴",
    title: "مرور هوشمند",
    description:
      "به‌کارگیری تکنیک‌های سیستم مطالعه مفهومی جهت جلوگیری از فراموشی زودهنگام و بازیابی سریع آموخته‌ها.",
    icon: Repeat,
    color: "from-purple-500/10 to-pink-500/10 text-purple-700",
  },
  {
    step: "۰۵",
    title: "تسلط کامل",
    description:
      "توانایی تحلیل مسائل ترکیبی جدید، حل مسئله با اعتمادبه‌نفس بالا و آمادگی کامل برای سال‌های تحصیلی بعدی.",
    icon: Zap,
    color: "from-cyan-500/10 to-blue-500/10 text-cyan-700",
  },
];

const studentJourneyStages = [
  { stage: "مشکل در یادگیری", desc: "ترس از ریاضی یا احساس سردرگمی در شروع حل مسائل" },
  { stage: "شناخت مسئله", desc: "تشخیص دقیق نقاط ضعف و ریشه چالش‌های مطالعه" },
  { stage: "یادگیری مفهومی", desc: "دیدن آموزش‌های ساده، انیمیشنی و فهم ریشه‌ای" },
  { stage: "تمرین و تثبیت", desc: "حل فعال تمرینات کتاب کار و درک الگوی سؤالات" },
  { stage: "پیشرفت و تسلط", desc: "افزایش انگیزه، نمرات درخشان و تسلط واقعی بر مفاهیم" },
];

const featuresList = [
  {
    title: "آموزش‌های انیمیشنی و پویا",
    desc: "تبدیل مفاهیم پیچیده و خشک ریاضی به محتوای بصری، جذاب و لذت‌بخش.",
    icon: Video,
  },
  {
    title: "ویدیوهای کوتاه و کاربردی",
    desc: "آموزش‌های خلاصه، دقیق و بدون حاشیه برای استفاده حداکثری از زمان مطالعه.",
    icon: Clock,
  },
  {
    title: "کتاب کار و تمرینات طبقه‌بندی‌شده",
    desc: "تمرین‌های گام‌به‌گام برای تبدیل دانش‌آموز از شنونده به یک حلال مسئله فعال.",
    icon: FileCheck2,
  },
  {
    title: "سیستم مطالعه مفهومی",
    desc: "آموزش اینکه «چطور درست درس بخونی» تا از هر ساعت مطالعه بیشترین بازدهی به دست آید.",
    icon: Compass,
  },
  {
    title: "مشاوره و پشتیبانی تحصیلی",
    desc: "پاسخگویی به اشکالات درسی و همراهی انگیزشی و علمی در سراسر طول دوره.",
    icon: ShieldCheck,
  },
  {
    title: "راهنمایی و آگاهی والدین",
    desc: "کمک به اولیا برای همراهی صحیح و بدون استرس با فرزند در فرآیند یادگیری.",
    icon: Users2,
  },
];

const faqs = [
  {
    q: "مؤسسه آموزشی «جهت» چیست و چه تفاوتی با سایر آموزش‌ها دارد؟",
    a: "جهت یک شتاب‌دهنده آموزشی است که به جای اصرار بر «بیشتر درس خواندن»، بر «درست و مفهومی یاد گرفتن» تمرکز دارد. در جهت فرمول‌ها حفظ نمی‌شوند، بلکه با انیمیشن و بیان ریشه‌ای، مفاهیم عمیقاً فهمیده شده و در ۵ مرحله تثبیت می‌شوند.",
  },
  {
    q: "دوره‌های مؤسسه جهت برای چه پایه‌هایی مناسب است؟",
    a: "محور اصلی فعالیت جهت، آموزش ریاضی متوسطه اول شامل پایه‌های هفتم، هشتم و نهم است. علاوه بر این، سیستم مطالعه مفهومی برای کلیه دانش‌آموزانی که می‌خواهند شیوه صحیح و پربازده درس خواندن را بیاموزند طراحی شده است.",
  },
  {
    q: "آموزش‌های انیمیشنی جهت چگونه به دانش‌آموز کمک می‌کنند؟",
    a: "آموزش‌های انیمیشنی، انتزاعی‌ترین مفاهیم ریاضی را به تصاویر ملموس و قابل‌درک تبدیل می‌کنند. این رویکرد باعث رفع ترس از ریاضی، افزایش علاقه و ماندگاری طولانی‌مدت مباحث در ذهن می‌شود.",
  },
  {
    q: "سیستم مطالعه مفهومی چه مهارتی را به دانش‌آموز آموزش می‌دهد؟",
    a: "دانش‌آموز یاد می‌گیرد چگونه مطالب را مرور کند، چطور خلاصه‌نویسی ریشه‌ای انجام دهد، چگونه با فراموشی مقابله کند و هنگام مواجهه با یک سؤال جدید از کجا شروع به حل نماید.",
  },
  {
    q: "نقش والدین در دوره‌های مؤسسه جهت چیست؟",
    a: "ما والدین را همراهان کلیدی آموزش می‌دانیم. جهت با تولید محتواهای آموزشی و مشاوره‌ای ویژه اولیا، به آنها کمک می‌کند بدون ایجاد فشار یا اضطراب اضافی، پیشرفت تحصیلی فرزند خود را هدایت و رصد کنند.",
  },
  {
    q: "چگونه می‌توان در دوره‌ها ثبت‌نام کرد یا مشاوره دریافت نمود؟",
    a: "شما می‌توانید از طریق بخش دوره‌ها در سایت دوره مورد نظر را انتخاب و ثبت‌نام نمایید، یا با پر کردن فرم تماس در انتهای همین صفحه، از مشاوره کارشناسان آموزشی جهت بهره‌مند شوید.",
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
        name: "درباره مؤسسه آموزشی جهت | مسیر درست یادگیری",
        description:
          "شتاب‌دهنده قدرتمند آموزشی برای یادگیری مفهومی و ریشه‌ای ریاضی متوسطه اول و سیستم مطالعه مفهومی.",
        mainEntity: {
          "@type": "EducationalOrganization",
          "@id": "https://jahatedu.ir/#organization",
          name: "مؤسسه آموزشی جهت",
          url: "https://jahatedu.ir",
          logo: "https://jahatedu.ir/images/logo-icon-jahat.png",
          description:
            "شتاب‌دهنده قدرتمند آموزشی برای یادگیری بهتر و رشد دانش‌آموز",
          slogan: "با جهت، برای موفقیت جهت بگیر",
          knowsAbout: [
            "آموزش ریاضی متوسطه اول",
            "آموزش ریاضی هفتم",
            "آموزش ریاضی هشتم",
            "آموزش ریاضی نهم",
            "سیستم مطالعه مفهومی",
            "آموزش انیمیشنی",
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

      {/* Hero Section */}
      <section className="relative bg-linear-to-br from-blue-50 via-white to-indigo-50/60 pt-28 pb-16 lg:pt-36 lg:pb-24 overflow-hidden border-b border-slate-100">
        <div className="absolute top-0 right-1/4 w-96 h-96 bg-blue-400/10 rounded-full blur-3xl pointer-events-none" />
        <div className="absolute bottom-10 left-10 w-72 h-72 bg-indigo-500/10 rounded-full blur-3xl pointer-events-none" />

        <div className="container mx-auto px-4 sm:px-6 lg:px-8 relative z-10">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 items-center">
            {/* Text column */}
            <div className="lg:col-span-7 space-y-7">
              <Badge className="bg-primary/10 text-primary hover:bg-primary/20 px-3.5 py-1.5 rounded-full text-xs font-bold tracking-wide border-primary/20">
                <Sparkles className="h-3.5 w-3.5 me-1.5 inline-block text-amber-500" />
                شتاب‌دهنده قدرتمند آموزشی «جهت»
              </Badge>

              <h1 className="text-3xl sm:text-4xl lg:text-5xl font-black text-[#004e75] leading-tight tracking-tight">
                مسیر درست یادگیری،
                <span className="text-primary block mt-2">
                  فهمیدن است، نه حفظ کردن!
                </span>
              </h1>

              <p className="text-base sm:text-lg text-slate-600 leading-relaxed max-w-2xl font-medium">
                ما در جهت باور داریم که موفقیت در درس، فقط به بیشتر درس خواندن وابسته نیست؛
                مهم‌تر از آن، <strong className="text-[#004e75] font-extrabold">درست یاد گرفتن</strong> است.
                جهت مسیر یادگیری را برای دانش‌آموز ساده‌تر، مفهومی‌تر و هدفمندتر می‌کند.
              </p>

              <div className="flex flex-wrap gap-4 pt-2">
                <Link href="#journey">
                  <Button
                    size="lg"
                    className="bg-primary hover:bg-primary/90 text-white font-bold px-7 py-6 rounded-2xl shadow-lg shadow-primary/20 transition-all hover:scale-105 cursor-pointer"
                  >
                    مسیر یادگیری در جهت
                    <ArrowLeft className="h-4 w-4 ms-2" />
                  </Button>
                </Link>
                <Link href="/courses">
                  <Button
                    size="lg"
                    variant="outline"
                    className="border-2 border-primary text-primary hover:bg-primary/10 hover:text-primary font-bold px-7 py-6 rounded-2xl transition-all hover:scale-105 cursor-pointer"
                  >
                    مشاهده دوره‌های آموزشی
                  </Button>
                </Link>
              </div>

              {/* Highlights */}
              <div className="grid grid-cols-3 gap-4 pt-4 border-t border-slate-200/80">
                <div>
                  <p className="text-2xl font-black text-primary">۱۰۰٪</p>
                  <p className="text-xs text-slate-500 font-bold mt-0.5">آموزش مفهومی</p>
                </div>
                <div>
                  <p className="text-2xl font-black text-[#004e75]">متوسطه اول</p>
                  <p className="text-xs text-slate-500 font-bold mt-0.5">هفتم، هشتم و نهم</p>
                </div>
                <div>
                  <p className="text-2xl font-black text-emerald-600">۵ مرحله</p>
                  <p className="text-xs text-slate-500 font-bold mt-0.5">تا تسلط کامل</p>
                </div>
              </div>
            </div>

            {/* Image Column */}
            <div className="lg:col-span-5 flex justify-center">
              <div className="relative w-full max-w-md aspect-4/3 rounded-3xl overflow-hidden shadow-2xl bg-white border border-slate-100 p-3.5">
                <Image
                  src="/images/about_hero.jpg"
                  fill
                  priority
                  sizes="(max-width: 768px) 100vw, 450px"
                  alt="دانش‌آموز در حال یادگیری مفهومی در مؤسسه جهت"
                  className="object-cover rounded-2xl"
                />
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Story & Philosophy Section */}
      <section className="py-20 bg-white">
        <div className="container mx-auto px-4 sm:px-6 lg:px-8">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 items-center">
            {/* Story Image */}
            <div className="lg:col-span-5 order-last lg:order-first">
              <div className="relative w-full aspect-4/3 rounded-3xl overflow-hidden shadow-xl bg-white border border-slate-100 p-3">
                <Image
                  src="/images/about_campus.jpg"
                  fill
                  sizes="(max-width: 1024px) 100vw, 500px"
                  alt="محیط یادگیری و آموزش مؤسسه جهت"
                  className="object-cover rounded-2xl"
                />
              </div>
            </div>

            {/* Story Content */}
            <div className="lg:col-span-7 space-y-6">
              <div className="space-y-3">
                <Badge className="bg-primary/10 text-primary hover:bg-primary/20 px-3 py-1 rounded-full text-xs font-semibold">
                  چرایی شکل‌گیری جهت
                </Badge>
                <h2 className="text-2xl sm:text-3xl font-black text-[#004e75]">
                  خیلی از دانش‌آموزان ساعت‌ها درس می‌خوانند، اما...
                </h2>
                <div className="h-1.5 w-20 bg-accent rounded-full" />
              </div>

              <p className="text-base text-slate-600 leading-relaxed font-normal">
                خیلی از دانش‌آموزان تلاش زیادی می‌کنند و ساعت‌ها پای کتاب می‌نشینند؛ اما چون روش مطالعه درستی ندارند، مفاهیم را عمیق یاد نمی‌گیرند، مطالب را زود فراموش می‌کنند یا در حل مسائل نمی‌دانند از کجا شروع کنند.
              </p>

              <p className="text-base text-slate-600 leading-relaxed font-normal">
                <strong className="text-primary font-bold">جهت برای حل همین مسئله شکل گرفته است؛</strong> تا آموزش را از حالت خشک و فرمول‌محور سنتی خارج کرده و مسیر یادگیری را شفاف، کاربردی و لذت‌بخش کند.
              </p>

              <div className="p-5 rounded-2xl bg-slate-50 border border-slate-100 space-y-2">
                <h3 className="text-sm font-extrabold text-[#004e75] flex items-center gap-2">
                  <Compass className="w-4 h-4 text-primary shrink-0" />
                  شعار ما در جهت:
                </h3>
                <p className="text-sm text-slate-600 font-medium italic">
                  «در جهت قرار نیست فقط به دانش‌آموز بگوییم بیشتر درس بخون؛ می‌خواهیم به او یاد بدهیم چطور درست درس بخونی.»
                </p>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* The 5-Step Learning Cycle (Hero Feature) */}
      <section id="journey" className="py-20 bg-slate-50 border-y border-slate-100 scroll-mt-20">
        <div className="container mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center max-w-3xl mx-auto space-y-4 mb-16">
            <Badge className="bg-primary/10 text-primary px-3 py-1 rounded-full text-xs font-bold">
              متدولوژی یادگیری جهت
            </Badge>
            <h2 className="text-3xl font-black text-[#004e75]">
              چرخه ۵ مرحله‌ای رسیدن به تسلط
            </h2>
            <div className="h-1.5 w-24 bg-accent mx-auto rounded-full" />
            <p className="text-slate-500 text-sm sm:text-base font-medium">
              آموزش‌های جهت فقط یک مجموعه ویدئو نیستند؛ بلکه بخشی از یک چرخه یادگیری هدفمند و ماندگارند:
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 lg:grid-cols-5 gap-6">
            {learningCycleSteps.map((step, idx) => {
              const Icon = step.icon;
              return (
                <Card
                  key={idx}
                  className="rounded-3xl border-slate-200/80 bg-white hover:shadow-xl hover:-translate-y-1.5 transition-all duration-300 p-6 flex flex-col justify-between"
                >
                  <div className="space-y-4">
                    <div className="flex items-center justify-between">
                      <div className={`p-3 rounded-2xl bg-linear-to-br ${step.color} shrink-0`}>
                        <Icon className="h-6 w-6" />
                      </div>
                      <span className="text-xs font-black text-slate-400">
                        مرحله {step.step}
                      </span>
                    </div>
                    <h3 className="text-base font-extrabold text-[#004e75]">
                      {step.title}
                    </h3>
                    <p className="text-xs text-slate-500 leading-relaxed font-medium">
                      {step.description}
                    </p>
                  </div>

                  <div className="pt-4 mt-4 border-t border-slate-100 flex items-center gap-2 text-xs font-bold text-primary">
                    <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500" />
                    <span>تضمین درک ریشه‌ای</span>
                  </div>
                </Card>
              );
            })}
          </div>
        </div>
      </section>

      {/* Mission & Vision Section */}
      <section className="py-20 bg-white">
        <div className="container mx-auto px-4 sm:px-6 lg:px-8">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-10">
            {/* Mission Card */}
            <Card className="p-8 rounded-3xl border-slate-100 bg-white hover:shadow-xl transition-all duration-300 flex flex-col gap-6">
              <div className="flex items-center gap-4">
                <div className="p-4 rounded-2xl bg-blue-50 text-blue-700 shrink-0">
                  <Target className="h-8 w-8" />
                </div>
                <div>
                  <h3 className="text-2xl font-black text-[#004e75]">ماموریت ما</h3>
                  <div className="h-1 w-12 bg-blue-600 rounded-full mt-1" />
                </div>
              </div>
              <p className="text-sm sm:text-base text-slate-600 leading-relaxed font-normal">
                تبدیل یادگیری به یک مهارت همیشگی برای دانش‌آموزان. ما تلاش می‌کنیم مسیر فهم مباحث دشوار ریاضی و روش‌های مطالعه را به گونه‌ای هموار کنیم که دانش‌آموز به جای حفظ کردن برای امتحان، مهارت حل مسئله را در زندگی و تحصیل خود کسب کند.
              </p>
              <div className="space-y-3 pt-2 mt-auto">
                {[
                  "آموزش ریشه‌ای و مفهومی به جای حفظ فرمول‌ها",
                  "تقویت پایه علمی دانش‌آموزان متوسطه اول (هفتم، هشتم، نهم)",
                  "توسعه مهارت‌های خودآموزی و مدیریت مطالعه",
                ].map((item, idx) => (
                  <div key={idx} className="flex items-center gap-3">
                    <div className="w-2.5 h-2.5 bg-primary rounded-full shrink-0" />
                    <span className="text-sm text-slate-700 font-bold">{item}</span>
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
                  <h3 className="text-2xl font-black text-[#004e75]">چشم‌انداز ما</h3>
                  <div className="h-1 w-12 bg-cyan-600 rounded-full mt-1" />
                </div>
              </div>
              <p className="text-sm sm:text-base text-slate-600 leading-relaxed font-normal">
                تبدیل شدن به مرجع اصلی یادگیری مفهومی و شتاب‌دهنده تحصیلی در کشور؛ جایی که هیچ دانش‌آموزی از ریاضی نترسد و هر دانش‌آموز با داشتن شیوه مطالعه درست، پتانسیل واقعی خود را به ثمر برساند.
              </p>
              <div className="space-y-3 pt-2 mt-auto">
                {[
                  "ارائه استانداردترین محتواهای انیمیشنی و تعاملی درسی",
                  "توانمندسازی خانواده‌ها در همراهی تحصیلی فرزندان",
                  "ایجاد پایه‌ای محکم برای موفقیت در مقاطع تحصیلی بعدی و کنکور",
                ].map((item, idx) => (
                  <div key={idx} className="flex items-center gap-3">
                    <div className="w-2.5 h-2.5 bg-[#004e75] rounded-full shrink-0" />
                    <span className="text-sm text-slate-700 font-bold">{item}</span>
                  </div>
                ))}
              </div>
            </Card>
          </div>
        </div>
      </section>

      {/* Student Journey Pathway Section */}
      <section className="py-20 bg-slate-50 border-t border-slate-100">
        <div className="container mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center max-w-3xl mx-auto space-y-4 mb-16">
            <Badge className="bg-primary/10 text-primary px-3 py-1 rounded-full text-xs font-bold">
              سفر دانش‌آموز در جهت
            </Badge>
            <h2 className="text-3xl font-black text-[#004e75]">
              از سردرگمی تا تسلط و اعتمادبه‌نفس
            </h2>
            <div className="h-1.5 w-24 bg-accent mx-auto rounded-full" />
            <p className="text-slate-500 text-sm sm:text-base font-medium">
              ما می‌خواهیم دانش‌آموز در مسیر جهت از یک نقطه مشخص شروع کند و قدم‌به‌قدم جلو برود:
            </p>
          </div>

          <div className="max-w-5xl mx-auto grid grid-cols-1 md:grid-cols-5 gap-4 relative">
            {studentJourneyStages.map((stage, idx) => (
              <div
                key={idx}
                className="bg-white rounded-3xl p-5 border border-slate-200/80 shadow-xs hover:shadow-md transition-all flex flex-col justify-between text-center relative"
              >
                <div className="space-y-3">
                  <div className="w-10 h-10 rounded-full bg-primary/10 text-primary font-black text-sm flex items-center justify-center mx-auto">
                    {idx + 1}
                  </div>
                  <h3 className="font-extrabold text-sm text-[#004e75]">
                    {stage.stage}
                  </h3>
                  <p className="text-xs text-slate-500 font-medium leading-relaxed">
                    {stage.desc}
                  </p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Offerings & Features Grid */}
      <section className="py-20 bg-white border-t border-slate-100">
        <div className="container mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center max-w-3xl mx-auto space-y-4 mb-16">
            <Badge className="bg-primary/10 text-primary px-3 py-1 rounded-full text-xs font-bold">
              تجربه یادگیری در جهت
            </Badge>
            <h2 className="text-3xl font-black text-[#004e75]">
              خدمات و محصولات آموزشی جهت
            </h2>
            <div className="h-1.5 w-24 bg-accent mx-auto rounded-full" />
            <p className="text-slate-500 text-sm sm:text-base font-medium">
              ترکیب ابزارهای نوین آموزشی برای اینکه دانش‌آموز صرفاً مصرف‌کننده محتوا نباشد، بلکه فعالانه بیاموزد:
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8">
            {featuresList.map((feat, idx) => {
              const Icon = feat.icon;
              return (
                <Card
                  key={idx}
                  className="rounded-3xl border-slate-100 bg-white p-7 hover:shadow-xl hover:border-primary/30 transition-all duration-300 flex flex-col gap-4"
                >
                  <div className="p-3.5 rounded-2xl bg-primary/10 text-primary w-fit">
                    <Icon className="h-6 w-6" />
                  </div>
                  <h3 className="text-lg font-extrabold text-[#004e75]">
                    {feat.title}
                  </h3>
                  <p className="text-xs sm:text-sm text-slate-500 leading-relaxed font-medium">
                    {feat.desc}
                  </p>
                </Card>
              );
            })}
          </div>
        </div>
      </section>

      {/* Parents Section */}
      <section className="py-20 bg-linear-to-r from-blue-900 to-indigo-950 text-white relative overflow-hidden">
        <div className="absolute top-0 right-0 w-80 h-80 bg-blue-500/10 rounded-full blur-3xl pointer-events-none" />
        <div className="container mx-auto px-4 sm:px-6 lg:px-8 relative z-10">
          <div className="max-w-3xl mx-auto text-center space-y-6">
            <Badge className="bg-white/10 text-blue-200 border-white/20 px-3.5 py-1.5 rounded-full text-xs font-bold">
              جهت برای دانش‌آموز و والدین
            </Badge>
            <h2 className="text-2xl sm:text-4xl font-black leading-tight">
              همراهی والدین، بدون ایجاد فشار اضافی بر فرزند
            </h2>
            <p className="text-sm sm:text-base text-blue-100 leading-relaxed font-normal">
              جهت فقط به خود دانش‌آموز نگاه نمی‌کند. والدین هم بخش مهمی از مسیر یادگیری هستند و باید بدانند مشکل فرزندشان کجاست، چطور می‌توانند به او کمک کنند و چگونه بدون استرس، مسیر رشد تحصیلی او را همراهی کنند. بخشی از محتوای جهت به آگاهی و راهنمایی والدین درباره یادگیری و مطالعه اختصاص دارد.
            </p>
            <div className="pt-2">
              <Link href="#contact">
                <Button
                  size="lg"
                  className="bg-yellow-400 hover:bg-yellow-300 text-slate-900 font-extrabold px-8 py-6 rounded-2xl transition-all hover:scale-105 shadow-xl cursor-pointer"
                >
                  دریافت راهنمای ویژه والدین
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
              پاسخ به سوالات پرتکرار دانش‌آموزان و اولیا درباره دوره‌ها و شیوه آموزشی جهت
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
      <section id="contact" className="py-20 bg-white border-t border-slate-100 scroll-mt-24">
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
              برای دریافت راهنمایی درباره دوره‌های ریاضی متوسطه اول یا سیستم مطالعه، با ما در ارتباط باشید.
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
                      <p className="font-extrabold text-sm text-[#004e75]">دفتر مرکزی</p>
                      <p className="text-slate-500 text-xs mt-1 leading-relaxed font-medium">
                        خرمشهر، استان خوزستان، مؤسسه آموزشی و شتاب‌دهنده جهت
                      </p>
                    </div>
                  </div>

                  <div className="flex items-start gap-4">
                    <div className="p-2.5 rounded-xl bg-primary/10 text-primary shrink-0">
                      <Phone className="h-5 w-5" />
                    </div>
                    <div>
                      <p className="font-extrabold text-sm text-[#004e75]">شماره‌های تماس و پشتیبانی</p>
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
                      <p className="font-extrabold text-sm text-[#004e75]">پست الکترونیک</p>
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
                <h4 className="text-sm font-black text-[#004e75] flex items-center gap-2">
                  <Sparkles className="w-4 h-4 text-amber-500" />
                  با جهت، برای موفقیت جهت بگیر
                </h4>
                <p className="text-xs text-slate-600 leading-relaxed font-medium">
                  آموزش مفهومی، تمرین هدفمند و همراهی مستمر؛ برای اینکه دانش‌آموز فقط درس نخواند، بلکه واقعاً یاد بگیرد.
                </p>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Bottom CTA Banner */}
      <section className="py-12 bg-white">
        <div className="container mx-auto px-4 sm:px-6 lg:px-8">
          <div className="max-w-4xl mx-auto rounded-3xl bg-linear-to-r from-blue-700 to-indigo-800 text-white p-8 sm:p-12 text-center space-y-6 shadow-2xl relative overflow-hidden">
            <div className="absolute top-0 right-0 w-64 h-64 bg-cyan-400/10 rounded-full blur-3xl pointer-events-none" />
            <h2 className="text-2xl sm:text-3xl font-black leading-tight">
              آماده‌اید مسیر یادگیری را متحول کنید؟
            </h2>
            <p className="text-sm sm:text-base text-blue-100 max-w-xl mx-auto leading-relaxed">
              با دوره‌های آموزش مفهومی ریاضی و سیستم مطالعه مؤسسه جهت، یادگیری را به یک مهارت ماندگار تبدیل کنید.
            </p>
            <div className="flex flex-col sm:flex-row gap-4 justify-center pt-2">
              <Link href="/courses">
                <Button
                  size="lg"
                  className="bg-yellow-400 hover:bg-yellow-300 text-slate-900 font-extrabold px-8 py-6 rounded-2xl transition-transform hover:scale-105 shadow-xl cursor-pointer"
                >
                  مشاهده دوره‌های ریاضی و مطالعه
                </Button>
              </Link>
              <Link href="#contact">
                <Button
                  size="lg"
                  variant="outline"
                  className="border-2 border-white text-white hover:bg-white hover:text-slate-900 font-extrabold px-8 py-6 rounded-2xl transition-transform hover:scale-105 cursor-pointer bg-transparent"
                >
                  مشاوره رایگان تحصیلی
                </Button>
              </Link>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
