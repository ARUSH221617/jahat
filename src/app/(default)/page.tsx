"use client";

import { useState, useEffect, useRef } from "react";
import Link from "next/link";
import Image from "next/image";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import {
  BookOpen,
  Compass,
  Ruler,
  Calculator,
  Brain,
  GraduationCap,
  CalendarRange,
  Activity,
  Headphones,
  Star,
  Users,
  Play,
  ArrowLeft,
  ArrowUp,
  Sparkles,
  FileText,
  Clock,
  ArrowUpRight,
} from "lucide-react";
import { gsap } from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";;

// Local static data matching the exact required math tutoring details
const grades = [
  {
    id: "grade-7",
    title: "پایه هفتم",
    icon: BookOpen,
    color: "from-blue-500/10 to-indigo-500/10",
    border: "hover:border-blue-500",
    text: "text-blue-600",
    accentBg: "bg-blue-50",
  },
  {
    id: "grade-8",
    title: "پایه هشتم",
    icon: Compass,
    color: "from-cyan-500/10 to-blue-500/10",
    border: "hover:border-cyan-500",
    text: "text-cyan-700",
    accentBg: "bg-cyan-50",
  },
  {
    id: "grade-9",
    title: "پایه نهم",
    icon: Ruler,
    color: "from-indigo-500/10 to-purple-500/10",
    border: "hover:border-indigo-500",
    text: "text-indigo-600",
    accentBg: "bg-indigo-50",
  },
  {
    id: "grade-10",
    title: "پایه دهم",
    icon: Calculator,
    color: "from-purple-500/10 to-pink-500/10",
    border: "hover:border-purple-500",
    text: "text-purple-600",
    accentBg: "bg-purple-50",
  },
  {
    id: "grade-11",
    title: "پایه یازدهم",
    icon: Brain,
    color: "from-rose-500/10 to-orange-500/10",
    border: "hover:border-rose-500",
    text: "text-rose-600",
    accentBg: "bg-rose-50",
  },
  {
    id: "grade-12",
    title: "پایه دوازدهم",
    icon: GraduationCap,
    color: "from-amber-500/10 to-yellow-500/10",
    border: "hover:border-amber-500",
    text: "text-amber-700",
    accentBg: "bg-amber-50",
  },
];

const mathCourses = [
  {
    id: "office-skills",
    title: "آموزش جامع مهارت‌های اداری (آفیس)",
    instructor: "استاد مرتضی احمدی",
    price: "۱,۵۰۰,۰۰۰ ریال",
    originalPrice: "۲,۰۰۰,۰۰۰ ریال",
    duration: "۶ هفته آموزش",
    level: "Beginner",
    badge: "ویژه بازار کار",
    thumbnail: "/api/placeholder/300/200",
  },
  {
    id: "practical-skills",
    title: "دوره تخصصی تایپ ده‌انگشتی سریع",
    instructor: "استاد امین علوی",
    price: "۸۰۰,۰۰۰ ریال",
    originalPrice: "۱,۲۰۰,۰۰۰ ریال",
    duration: "۴ هفته آموزش",
    level: "Beginner",
    badge: "پرفروش‌ترین",
    thumbnail: "/api/placeholder/300/200",
  },
  {
    id: "media-art",
    title: "ویرایش عکس و ویدیو با فتوشاپ و ابزارهای مرتبط",
    instructor: "استاد سمیرا حسینی",
    price: "۲,۸۰۰,۰۰۰ ریال",
    originalPrice: "۳,۵۰۰,۰۰۰ ریال",
    duration: "۸ هفته آموزش",
    level: "Intermediate",
    badge: "تولید محتوا",
    thumbnail: "/api/placeholder/300/200",
  },
];

const whyChooseUs = [
  {
    title: "Elite Mentors (اساتید برگزیده)",
    description:
      "تدریس توسط اساتید با‌تجربه و فعال در بازار کار واقعی جهت هدایت صحیح استعدادها.",
    icon: GraduationCap,
    bgColor: "bg-blue-50 text-blue-700",
  },
  {
    title: "Practical Projects (پروژه‌های واقعی)",
    description:
      "مشارکت در فعالیت‌های تیمی و انجام پروژه‌های عملی واقعی برای کسب تجربه کاری.",
    icon: CalendarRange,
    bgColor: "bg-cyan-50 text-cyan-700",
  },
  {
    title: "Step-by-Step Growth (رشد گام‌به‌گام)",
    description:
      "آموزش از سطح مقدماتی مهارتی تا رسیدن به مراحل نخبه‌گزینی تخصصی و تجربه‌افزایی.",
    icon: Activity,
    bgColor: "bg-indigo-50 text-indigo-700",
  },
  {
    title: "Direct Support (پشتیبانی و مربیگری)",
    description:
      "پشتیبانی مستمر آنلاین توسط مربیان باسابقه جهت رفع اشکال و هدایت تحصیلی و شغلی.",
    icon: Headphones,
    bgColor: "bg-purple-50 text-purple-700",
  },
];

const mathTestimonials = [
  {
    id: "test-1",
    name: "محمد مهدی علیزاده",
    role: "دانش‌آموز دوره طراحی وب",
    content:
      "مؤسسه جهت فرآیند یادگیری رو برای من کاملاً دگرگون کرد. بعد از دوره طراحی وب، وارد تیم فنی شدم و الان دارم روی پروژه‌های واقعی کار می‌کنم.",
    rating: 5,
  },
  {
    id: "test-2",
    name: "سارا حسینی",
    role: "کارآموز بخش تولید محتوا",
    content:
      "توی دوره فتوشاپ و تدوین ویدیو شرکت کردم و بعدش با گزینش به عنوان نخبه وارد کارآموزی جهت شدم. رزومه کاری من رو همینجا شکل دادم.",
    rating: 5,
  },
  {
    id: "test-3",
    name: "امیرحسین عباسی",
    role: "دانش‌آموز دوره تایپ ده‌انگشتی",
    content:
      "همیشه دوست داشتم سریع تایپ کنم. با دوره تایپ ده‌انگشتی جهت، سرعت تایپم خیلی بالا رفت و توی کارهای اداری مدرسه کمک زیادی بهم کرد.",
    rating: 5,
  },
];

const mathArticles = [
  {
    id: "art-1",
    title: "چرا یادگیری مهارت‌های اداری (آفیس) برای هر دانش‌آموزی ضروری است؟",
    description:
      "بررسی اهمیت تسلط بر ورد، اکسل و پاورپوینت در دوران تحصیل و آمادگی برای ورود به بازار کار.",
    date: "۱۰ خرداد ۱۴۰۵",
    readTime: "مطالعه ۵ دقیقه‌ای",
  },
  {
    id: "art-2",
    title: "راهنمای کامل شروع یادگیری طراحی وب‌سایت از صفر",
    description:
      "چگونه بدون نیاز به پیش‌زمینه قبلی، یادگیری طراحی سایت را با HTML و CSS شروع کنیم.",
    date: "۵ خرداد ۱۴۰۵",
    readTime: "مطالعه ۷ دقیقه‌ای",
  },
  {
    id: "art-3",
    title: "مراحل و اصول اساسی ویرایش تصاویر با فتوشاپ",
    description:
      "نگاهی جامع به ترفندها و روش‌های ویرایش سریع و اصولی تصاویر در فتوشاپ برای تولید محتوا.",
    date: "۲ خرداد ۱۴۰۵",
    readTime: "مطالعه ۴ دقیقه‌ای",
  },
];

function CourseCard({ course }: { course: any }) {
  const cardRef = useRef<HTMLDivElement>(null);
  const badgeRef = useRef<HTMLDivElement>(null);
  const [cardDims, setCardDims] = useState({ width: 300, height: 400 });
  const [badgeWidth, setBadgeWidth] = useState(120);

  useEffect(() => {
    const card = cardRef.current;
    if (!card) return;

    const updateDimensions = () => {
      setCardDims({
        width: card.offsetWidth,
        height: card.offsetHeight,
      });
      if (badgeRef.current) {
        setBadgeWidth(badgeRef.current.offsetWidth);
      }
    };

    updateDimensions();

    const observer = new ResizeObserver(updateDimensions);
    observer.observe(card);

    return () => {
      observer.disconnect();
    };
  }, [course.badge]);

  const W = cardDims.width;
  const H = cardDims.height;
  const cutoutWidth = course.badge ? Math.min(badgeWidth + 24, W - 40) : 0;
  const cutoutHeight = 38;
  const r = 12; // corner radius

  const pathD = course.badge
    ? `M ${r},0
       L ${W - cutoutWidth - r},0
       Q ${W - cutoutWidth},0 ${W - cutoutWidth},${r}
       L ${W - cutoutWidth},${cutoutHeight - r}
       Q ${W - cutoutWidth},${cutoutHeight} ${W - cutoutWidth + r},${cutoutHeight}
       L ${W - r},${cutoutHeight}
       Q ${W},${cutoutHeight} ${W},${cutoutHeight + r}
       L ${W},${H - r}
       Q ${W},${H} ${W - r},${H}
       L ${r},${H}
       Q 0,${H} 0,${H - r}
       L 0,${r}
       Q 0,0 ${r},0
       Z`
    : `M ${r},0
       L ${W - r},0
       Q ${W},0 ${W},${r}
       L ${W},${H - r}
       Q ${W},${H} ${W - r},${H}
       L ${r},${H}
       Q 0,${H} 0,${H - r}
       L 0,${r}
       Q 0,0 ${r},0
       Z`;

  const clipPathId = `clip-path-${course.id}`;

  return (
    <div ref={cardRef} className="relative group flex flex-col h-full">
      <svg className="absolute w-0 h-0">
        <defs>
          <clipPath id={clipPathId} clipPathUnits="userSpaceOnUse">
            <path d={pathD} />
          </clipPath>
        </defs>
      </svg>
      <Card
        className="overflow-hidden hover:shadow-2xl transition-all duration-300 border-slate-100 bg-white flex flex-col grow py-0"
        style={{
          clipPath: `url(#${clipPathId})`,
        }}
      >
        <div className="relative aspect-video w-full overflow-hidden bg-slate-100">
          <Image
            src={course.thumbnail}
            alt={course.title}
            fill
            sizes="(max-width: 768px) 100vw, (max-width: 1200px) 50vw, 33vw"
            className="object-cover transition-transform duration-500 group-hover:scale-105"
          />
        </div>

        <CardContent className="p-6 flex flex-col grow justify-between">
          <div className="space-y-3">
            <div className="flex items-center justify-between text-xs text-slate-400 font-semibold">
              <span className="bg-slate-100 text-slate-600 px-2.5 py-1 rounded-md">
                {course.level}
              </span>
              <span>{course.duration}</span>
            </div>

            <CardTitle className="text-lg font-extrabold text-[#004e75] leading-snug group-hover:text-primary transition-colors">
              {course.title}
            </CardTitle>

            <div className="flex items-center gap-2 text-sm text-slate-500 pt-1">
              <GraduationCap className="h-4.5 w-4.5 text-primary" />
              <span className="font-bold">مدرس: {course.instructor}</span>
            </div>
          </div>

          <div className="mt-6 pt-4 border-t border-slate-100 flex items-center justify-between">
            <div className="text-right">
              {course.originalPrice && (
                <p className="text-xs text-slate-400 line-through font-medium">
                  {course.originalPrice}
                </p>
              )}
              <p className="text-base font-extrabold text-[#004e75]">
                {course.price}
              </p>
            </div>

            <Link href={`/courses/${course.slug || course.id}`}>
              <Button className="bg-primary hover:bg-primary/90 text-white font-bold rounded-xl px-4 py-2 text-xs transition-colors">
                ثبت‌نام دوره
              </Button>
            </Link>
          </div>
        </CardContent>
      </Card>
      {course.badge && (
        <div ref={badgeRef} className="absolute top-1.5 right-3 z-10">
          <Badge
            variant={"default"}
            className="px-3 py-1 text-xs font-bold rounded-lg"
          >
            {course.badge}
          </Badge>
        </div>
      )}
    </div>
  );
}

export default function HomePage() {
  const containerRef = useRef<HTMLDivElement>(null);
  const [isLoaded, setIsLoaded] = useState(false);
  const [articles, setArticles] = useState<any[]>(mathArticles);
  const [courses, setCourses] = useState<any[]>(mathCourses);
  const [showScrollTop, setShowScrollTop] = useState(false);

  useEffect(() => {
    setIsLoaded(true);

    const handleScroll = () => {
      if (window.scrollY > 400) {
        setShowScrollTop(true);
      } else {
        setShowScrollTop(false);
      }
    };

    window.addEventListener("scroll", handleScroll);

    // Fetch latest blog posts from public API
    fetch("/api/blog?limit=3")
      .then((res) => {
        if (res.ok) return res.json();
        throw new Error("Failed to fetch");
      })
      .then((data) => {
        if (data && data.length > 0) {
          const mappedArticles = data.map((post: any) => ({
            id: post.id || post.slug,
            title: post.title,
            description:
              post.excerpt ||
              (post.content
                ? post.content.replace(/<[^>]*>/g, "").slice(0, 120) + "..."
                : ""),
            date: post.publishedAt
              ? new Date(post.publishedAt).toLocaleDateString("fa-IR")
              : "۱۰ خرداد ۱۴۰۵",
            readTime: post.readTime || "مطالعه ۱ دقیقه‌ای",
            slug: post.slug,
            image: post.featuredImage || "/images/math_course_card.jpg",
          }));
          setArticles(mappedArticles);
        }
      })
      .catch((err) => {
        console.error("Error loading articles from API:", err);
      });

    // Fetch latest courses from public API
    fetch("/api/courses")
      .then((res) => {
        if (res.ok) return res.json();
        throw new Error("Failed to fetch courses");
      })
      .then((data) => {
        if (data && data.length > 0) {
          const mappedCourses = data
            .slice(0, 3)
            .map((c: any, index: number) => {
              const isIrt = c.currency === "IRT";
              const priceVal = isIrt ? Math.floor(c.price / 10) : c.price;
              const unit = isIrt ? "تومان" : "ریال";
              const priceStr =
                c.price === 0
                  ? "رایگان"
                  : `${priceVal.toLocaleString("fa-IR")} ${unit}`;
              const originalPriceStr =
                c.price === 0
                  ? ""
                  : `${Math.floor(priceVal * 1.3).toLocaleString("fa-IR")} ${unit}`;
              const badges = [
                "ویژه امتحانات نهایی",
                "پرفروش‌ترین",
                "دوره جدید",
              ];
              const thumbnail =
                c.thumbnail &&
                !c.thumbnail.startsWith("//") &&
                !/^(https?:)?\/\//.test(c.thumbnail) &&
                !c.thumbnail.startsWith("/")
                  ? "/images/math_course_card.jpg"
                  : c.thumbnail || "/images/math_course_card.jpg";
              return {
                id: c.id,
                slug: c.slug,
                title: c.title,
                instructor: c.instructor?.name || "مدرس جهت",
                price: priceStr,
                originalPrice: originalPriceStr,
                duration: c.duration || "آموزش جامع",
                level: c.level || "متوسطه",
                badge: badges[index % badges.length],
                thumbnail,
              };
            });
          setCourses(mappedCourses);
        }
      })
      .catch((err) => {
        console.error("Error loading courses from API:", err);
      });

    return () => {
      window.removeEventListener("scroll", handleScroll);
    };
  }, []);

  useEffect(() => {
    gsap.registerPlugin(ScrollTrigger);

    const ctx = gsap.context(() => {
      // 1. Stats Banner
      gsap.from(".stats-banner", {
        scrollTrigger: {
          trigger: ".stats-banner",
          start: "top 90%",
          toggleActions: "play none none none"
        },
        scale: 0.95,
        opacity: 0,
        duration: 0.8,
        ease: "power2.out"
      });

      // 2. Grade-Level Section
      gsap.from(".grade-header", {
        scrollTrigger: {
          trigger: ".grade-header",
          start: "top 90%",
          toggleActions: "play none none none"
        },
        y: 30,
        opacity: 0,
        duration: 0.8,
        ease: "power2.out"
      });

      gsap.from(".grade-card", {
        scrollTrigger: {
          trigger: ".grade-card-grid",
          start: "top 90%",
          toggleActions: "play none none none"
        },
        y: 30,
        opacity: 0,
        duration: 0.6,
        stagger: 0.1,
        ease: "power2.out"
      });

      // 3. Best-Selling Courses Section
      gsap.from(".courses-header", {
        scrollTrigger: {
          trigger: ".courses-header",
          start: "top 90%",
          toggleActions: "play none none none"
        },
        y: 30,
        opacity: 0,
        duration: 0.8,
        ease: "power2.out"
      });

      if (courses.length > 0) {
        gsap.from(".course-card-wrapper", {
          scrollTrigger: {
            trigger: ".course-card-grid",
            start: "top 90%",
            toggleActions: "play none none none"
          },
          y: 30,
          opacity: 0,
          duration: 0.6,
          stagger: 0.1,
          ease: "power2.out"
        });
      }

      // 4. Why Choose Us Section
      gsap.from(".why-header", {
        scrollTrigger: {
          trigger: ".why-header",
          start: "top 90%",
          toggleActions: "play none none none"
        },
        y: 30,
        opacity: 0,
        duration: 0.8,
        ease: "power2.out"
      });

      gsap.from(".why-card", {
        scrollTrigger: {
          trigger: ".why-card-grid",
          start: "top 90%",
          toggleActions: "play none none none"
        },
        y: 30,
        opacity: 0,
        duration: 0.6,
        stagger: 0.1,
        ease: "power2.out"
      });

      // 5. Video & Samples Section
      gsap.from(".video-player-wrapper", {
        scrollTrigger: {
          trigger: ".video-player-wrapper",
          start: "top 90%",
          toggleActions: "play none none none"
        },
        x: -50,
        opacity: 0,
        duration: 0.8,
        ease: "power2.out"
      });

      gsap.from(".video-details-wrapper", {
        scrollTrigger: {
          trigger: ".video-details-wrapper",
          start: "top 90%",
          toggleActions: "play none none none"
        },
        x: 50,
        opacity: 0,
        duration: 0.8,
        ease: "power2.out"
      });

      // 6. Testimonials Section
      gsap.from(".testimonials-header", {
        scrollTrigger: {
          trigger: ".testimonials-header",
          start: "top 90%",
          toggleActions: "play none none none"
        },
        y: 30,
        opacity: 0,
        duration: 0.8,
        ease: "power2.out"
      });

      gsap.from(".testimonial-card-wrapper", {
        scrollTrigger: {
          trigger: ".testimonial-card-grid",
          start: "top 90%",
          toggleActions: "play none none none"
        },
        y: 30,
        opacity: 0,
        duration: 0.6,
        stagger: 0.1,
        ease: "power2.out"
      });

      // 7. Latest Articles Section
      gsap.from(".articles-header", {
        scrollTrigger: {
          trigger: ".articles-header",
          start: "top 90%",
          toggleActions: "play none none none"
        },
        y: 30,
        opacity: 0,
        duration: 0.8,
        ease: "power2.out"
      });

      if (articles.length > 0) {
        gsap.from(".article-card-wrapper", {
          scrollTrigger: {
            trigger: ".article-card-grid",
            start: "top 90%",
            toggleActions: "play none none none"
          },
          y: 30,
          opacity: 0,
          duration: 0.6,
          stagger: 0.1,
          ease: "power2.out"
        });
      }

      // 8. CTA Section
      gsap.from(".cta-banner", {
        scrollTrigger: {
          trigger: ".cta-banner",
          start: "top 90%",
          toggleActions: "play none none none"
        },
        scale: 0.95,
        opacity: 0,
        duration: 0.8,
        ease: "power2.out"
      });

    }, containerRef);

    return () => {
      ctx.revert();
    };
  }, [courses, articles]);

  const scrollToTop = () => {
    window.scrollTo({
      top: 0,
      behavior: "smooth",
    });
  };

  const schemaData = {
    "@context": "https://schema.org",
    "@graph": mathTestimonials.map((testimonial) => ({
      "@type": "Review",
      itemReviewed: {
        "@type": "Organization",
        name: "مؤسسه آموزشی جهت",
      },
      reviewRating: {
        "@type": "Rating",
        ratingValue: "5",
      },
      author: {
        "@type": "Person",
        name: testimonial.name,
      },
      reviewBody: testimonial.content,
    })),
  };

  return (
    <div ref={containerRef} className="min-h-screen font-sans">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(schemaData) }}
      />

      {/* Hero Section */}
      <section
        className="relative min-h-dvh lg:h-dvh bg-linear-to-br from-blue-200 via-white to-indigo-200 pt-24 pb-28 lg:pt-40 lg:pb-24 overflow-hidden"
        style={{
          clipPath: "url(#inverted-corner-bottom-clip)",
        }}
      >
        {/* SVG clip-path definition for rounded inverted corner */}
        <svg className="absolute w-0 h-0">
          <defs>
            <clipPath
              id="inverted-corner-bottom-clip"
              clipPathUnits="objectBoundingBox"
            >
              <path d="M 0,0 L 1,0 L 1,0.86 Q 1,0.94 0.98,0.94 L 0.605,0.94 Q 0.585,0.94 0.57,0.958 L 0.555,0.976 Q 0.54,1 0.53,1 L 0.47,1 Q 0.46,1 0.445,0.976 L 0.43,0.958 Q 0.415,0.94 0.395,0.94 L 0.02,0.94 Q 0,0.94 0,0.86 L 0,0 Z" />
            </clipPath>
          </defs>
        </svg>
        {/* Abstract decorative elements */}
        <div className="absolute top-0 right-1/4 w-96 h-96 bg-blue-400/5 rounded-full blur-3xl" />
        <div className="absolute bottom-10 left-10 w-72 h-72 bg-indigo-500/5 rounded-full blur-3xl" />

        {/* Mouse cursor indicator for scroll encouragement */}
        <button
          onClick={() => {
            const nextSection = document.getElementById("stats-section");
            nextSection?.scrollIntoView({ behavior: "smooth" });
          }}
          className="absolute bottom-6 left-1/2 transform -translate-x-1/2 flex flex-col items-center z-20 cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-primary rounded-full p-1"
          aria-label="اسکرول به بخش بعدی"
        >
          <div className="w-6 h-10 border-2 border-primary rounded-full flex justify-center pt-2">
            <div className="w-1.5 h-3 bg-primary rounded-full animate-bounce" />
          </div>
        </button>

        <div className="container mx-auto px-4 sm:px-6 lg:px-8 relative z-10">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-12 items-center">
            {/* Geometry Illustration Image Container */}
            <div
              className={`relative flex justify-center transition-all duration-1000 delay-200 ${
                isLoaded ? "opacity-100 scale-100" : "opacity-0 scale-95"
              }`}
            >
              <div className="relative w-full max-w-60 sm:max-w-80 lg:max-w-120 aspect-square">
                <Image
                  src="/images/jahat-character.png"
                  fill
                  priority
                  sizes="(max-width: 768px) 100vw, 480px"
                  alt="دانش‌آموز در حال یادگیری مهارت‌های کامپیوتری و برنامه‌نویسی"
                  className="object-cover mix-blend-multiply"
                />
              </div>
            </div>
            {/* Right-to-Left Layout: Text on the right/first, Image on the left (but in RTL, flow order starts right) */}
            <div
              className={`space-y-8 transition-all duration-1000 ${
                isLoaded
                  ? "opacity-100 translate-y-0"
                  : "opacity-0 translate-y-10"
              }`}
            >
              <div className="space-y-4">
                {/* <Badge className="bg-primary text-white hover:bg-primary/90 px-3 py-1 rounded-full text-xs font-semibold tracking-wide">
                  <Sparkles className="h-3.5 w-3.5 me-1.5 inline-block text-yellow-300" />
                  آکادمی رشد و پرورش استعدادهای جهت
                </Badge> */}
                <h1 className="text-2xl sm:text-3xl lg:text-4xl font-extrabold text-[#004e75] leading-tight font-sans">
                  یادگیری مهارت‌های کاربردی
                  <span className="text-primary block mt-2">
                    و ورود به بازار کار با جهت
                  </span>
                </h1>
                <p className="text-sm text-slate-600 leading-relaxed max-w-xl">
                  آموزش تخصصی مهارت‌های اداری (آفیس)، تایپ ده‌انگشتی، ویرایش عکس
                  و ویدیو، طراحی وب‌سایت و برنامه‌نویسی با رویکرد نخبگان‌پرور و
                  تجربه‌افزایی در پروژه‌های واقعی.
                </p>
              </div>

              <div className="flex flex-wrap gap-2 lg:gap-4 justify-center lg:justify-start">
                <Link href="/courses">
                  <Button
                    size="lg"
                    className="text-white font-bold px-4 py-3 lg:px-8 lg:py-6 rounded-2xl shadow-lg shadow-primary/20 transition-all hover:scale-105"
                  >
                    <BookOpen className="me-2 h-5 w-5" />
                    مشاهده دوره‌های آموزشی
                  </Button>
                </Link>
                <Link href="/about#contact">
                  <Button
                    size="lg"
                    variant="outline"
                    className="border-2 border-primary text-primary hover:bg-primary/10 hover:text-primary font-bold px-4 py-3 lg:px-8 lg:py-6 rounded-2xl transition-all hover:scale-105"
                  >
                    درخواست مشاوره رایگان
                    <ArrowLeft className="ms-2 h-5 w-5 animate-pulse" />
                  </Button>
                </Link>
              </div>

              {/* Trust Badge / Proof */}
              <div className="pt-2 lg:pt-4 flex items-center gap-2 lg:gap-6 border-t border-slate-100">
                <div className="flex -space-x-3 rtl:space-x-reverse">
                  {[1, 2, 3, 4].map((i) => (
                    <div
                      key={i}
                      className="w-10 h-10 rounded-full border-2 border-white bg-slate-200 overflow-hidden shadow-sm"
                    >
                      <Image
                        src={`/images/logo-icon-jahat.png`}
                        width={45}
                        height={45}
                        alt="دانش‌آموز موفق"
                        className="object-cover"
                      />
                    </div>
                  ))}
                </div>
                <div>
                  <p className="text-sm font-bold text-slate-800">
                    بیش از ۱۰,۰۰۰ دانش‌آموز راضی
                  </p>
                  <p className="text-xs text-slate-500">
                    کسب مهارت‌های کاربردی و آمادگی برای ورود به بازار کار واقعی
                  </p>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Stats Banner: Horizontal Bar */}
      <section id="stats-section" className="px-4 sm:px-6 lg:px-8 py-20">
        <div className="stats-banner container rounded-2xl mx-auto max-w-4xl relative py-10 bg-linear-to-r from-blue-700 to-indigo-800 border border-cyan-400/30">
          {/* Decorative elements */}
          <div className="absolute top-0 right-0 w-64 h-64 bg-cyan-500/10 rounded-full blur-3xl" />
          <div className="absolute bottom-0 left-0 w-48 h-48 bg-teal-500/10 rounded-full blur-3xl" />

          {/* Main card with inverted corner */}
          <div className="grid grid-cols-2 md:grid-cols-4 gap-6 md:gap-4 text-center">
            <div>
              <div className="flex justify-center mb-1 text-yellow-500">
                <Users className="h-6 w-6" />
              </div>
              <p className="text-2xl md:text-3xl font-extrabold text-white">
                ۱۰,۰۰۰+
              </p>
              <p className="text-xs md:text-sm text-gray-300">
                دانش‌آموزان موفق
              </p>
            </div>

            <div>
              <div className="flex justify-center mb-1 text-yellow-500">
                <BookOpen className="h-6 w-6" />
              </div>
              <p className="text-2xl md:text-3xl font-extrabold text-white">
                ۵+
              </p>
              <p className="text-xs md:text-sm text-gray-300">
                دوره‌های مهارتی و کاربردی
              </p>
            </div>

            <div>
              <div className="flex justify-center mb-1 text-yellow-500">
                <Clock className="h-6 w-6" />
              </div>
              <p className="text-2xl md:text-3xl font-extrabold text-white">
                ۲۰۰+
              </p>
              <p className="text-xs md:text-sm text-gray-300">
                ساعت آموزش ویدیویی
              </p>
            </div>

            <div>
              <div className="flex justify-center mb-1 text-yellow-500">
                <Star className="h-6 w-6" />
              </div>
              <p className="text-2xl md:text-3xl font-extrabold text-white">
                ۹۹٪
              </p>
              <p className="text-xs md:text-sm text-gray-300">
                رضایت دانش‌آموزان
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* Grade-Level Selection Section */}
      <section className="py-20 bg-white overflow-hidden">
        <div className="container mx-auto px-4 sm:px-6 lg:px-8">
          <div className="grade-header text-center max-w-3xl mx-auto space-y-4 mb-16">
            <h2 className="text-3xl font-extrabold text-primary">
              انتخاب پایه تحصیلی
            </h2>
            <div className="h-1.5 w-24 bg-accent mx-auto rounded-full" />
            <p className="text-slate-500 font-medium">
              پایه تحصیلی خود را انتخاب کنید تا به دوره‌های مهارتی و هدایت
              تحصیلی مرتبط دسترسی پیدا کنید
            </p>
          </div>

          <div className="grade-card-grid grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-6">
            {grades.map((grade) => {
              const IconComponent = grade.icon;
              return (
                <div key={grade.id} className="grade-card h-full">
                  <Link
                    href={`/courses?grade=${grade.id}`}
                    className="group"
                  >
                    <div
                      className={`h-full p-6 rounded-3xl border border-slate-100 bg-white text-center flex flex-col items-center justify-center gap-4 transition-all duration-300 hover:shadow-xl hover:-translate-y-1.5 ${grade.border}`}
                    >
                      <div
                        className={`p-4 rounded-2xl bg-linear-to-br ${grade.color} ${grade.text} transition-transform duration-300 group-hover:scale-110`}
                      >
                        <IconComponent className="h-7 w-7" />
                      </div>
                      <span className="font-extrabold text-[#004e75] text-base group-hover:text-primary transition-colors duration-200">
                        {grade.title}
                      </span>
                      <span className="text-[11px] text-slate-500 font-medium">
                        آموزش جامع + هدایت
                      </span>
                    </div>
                  </Link>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* Best-Selling Courses Section */}
      <section className="py-20 bg-slate-50 overflow-hidden">
        <div className="container mx-auto px-4 sm:px-6 lg:px-8">
          <div className="courses-header flex flex-col md:flex-row md:items-end justify-between mb-12">
            <div className="space-y-4 text-center md:text-start">
              <h2 className="text-3xl font-extrabold text-primary">
                پرفروش‌ترین دوره‌های مهارتی
              </h2>
              <div className="h-1.5 w-24 bg-accent mx-auto md:mx-0 rounded-full" />
              <p className="text-slate-500 font-medium max-w-xl">
                محبوب‌ترین و موثرترین دوره‌های آموزشی ما با تدریس کاربردی اساتید
                مطرح کشور
              </p>
            </div>

            <Link href="/courses" className="mt-6 md:mt-0 self-center">
              <Button
                variant="outline"
                className="border-2 border-primary text-primary hover:bg-primary/10 hover:text-primary font-bold px-6 py-5 rounded-xl"
              >
                مشاهده همه دوره‌ها
                <ArrowLeft className="ms-2 h-4 w-4 rtl:rotate-180" />
              </Button>
            </Link>
          </div>

          <div className="course-card-grid grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8">
            {courses.map((course) => (
              <div key={course.id} className="course-card-wrapper">
                <CourseCard course={course} />
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Why Choose Us Section */}
      <section className="py-20 bg-white overflow-hidden">
        <div className="container mx-auto px-4 sm:px-6 lg:px-8">
          <div className="why-header text-center max-w-3xl mx-auto space-y-4 mb-16">
            <h2 className="text-3xl font-extrabold text-primary">
              چرا آکادمی ریاضی جهت؟
            </h2>
            <div className="h-1.5 w-24 bg-accent mx-auto rounded-full" />
            <p className="text-slate-500 font-medium">
              ما بهترین بستر را برای یادگیری اصولی و عمیق ریاضیات و کسب موفقیت
              تحصیلی شما آماده کرده‌ایم
            </p>
          </div>

          <div className="why-card-grid grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-8">
            {whyChooseUs.map((item, index) => {
              const IconComponent = item.icon;
              return (
                <div
                  key={index}
                  className="why-card p-6 rounded-3xl border border-slate-100 bg-white flex flex-col gap-4 transition-shadow duration-300 hover:shadow-lg"
                >
                  <div
                    className={`w-12 h-12 rounded-2xl flex items-center justify-center ${item.bgColor}`}
                  >
                    <IconComponent className="h-6 w-6" />
                  </div>
                  <h3 className="font-extrabold text-base text-[#004e75] pt-2">
                    {item.title}
                  </h3>
                  <p className="text-sm text-slate-500 leading-relaxed">
                    {item.description}
                  </p>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* Video & Samples Section */}
      <section className="py-20 bg-slate-50 overflow-hidden">
        <div className="container mx-auto px-4 sm:px-6 lg:px-8">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 items-center">
            {/* Left Column: Aparat Video Player */}
            <div className="video-player-wrapper lg:col-span-6 order-last lg:order-first">
              <div className="relative w-full aspect-video rounded-3xl overflow-hidden shadow-2xl border border-slate-200 bg-slate-900">
                <iframe
                  src="https://www.aparat.com/video/video/embed/videohash/aaxo7z2/vt/frame?titleShow=true&recom=self"
                  allowFullScreen
                  className="absolute top-0 left-0 w-full h-full border-0"
                />
              </div>
            </div>

            {/* Right Column: Detailed List */}
            <div className="video-details-wrapper lg:col-span-6 space-y-6">
              <div className="space-y-4">
                <Badge className="bg-primary text-white font-bold rounded-lg px-2.5 py-1 text-xs">
                  نمونه تدریس رایگان
                </Badge>
                <h2 className="text-3xl font-extrabold text-primary">
                  کیفیت آموزش را بسنجید
                </h2>
                <div className="h-1.5 w-24 bg-accent rounded-full" />
                <p className="text-slate-500 font-medium leading-relaxed">
                  ما به کیفیت آموزش خود ایمان داریم. پیش از تهیه هر دوره،
                  می‌توانید ویدیوها و نمونه تدریس مباحث مهارتی را به صورت رایگان
                  تماشا کنید تا با لحن و شیوه تدریس اساتید ما آشنا شوید:
                </p>
              </div>

              <div className="space-y-4 pt-2">
                <div className="flex items-start gap-4">
                  <div className="w-8 h-8 rounded-full bg-primary/10 text-primary font-bold flex items-center justify-center shrink-0 text-sm">
                    ۱
                  </div>
                  <div>
                    <h4 className="font-extrabold text-[#004e75] text-base mb-1">
                      معرفی ابزارها و محیط کار فتوشاپ
                    </h4>
                    <p className="text-xs text-slate-500">
                      آشنایی با لایه‌ها، ابزارهای سلکشن و اصول اولیه روتوش و
                      ویرایش تصاویر.
                    </p>
                  </div>
                </div>

                <div className="flex items-start gap-4">
                  <div className="w-8 h-8 rounded-full bg-primary/10 text-primary font-bold flex items-center justify-center shrink-0 text-sm">
                    ۲
                  </div>
                  <div>
                    <h4 className="font-extrabold text-[#004e75] text-base mb-1">
                      فرمول‌نویسی و توابع کاربردی در اکسل
                    </h4>
                    <p className="text-xs text-slate-500">
                      آموزش ترفندها و توابع پرکاربرد اکسل برای مدیریت و
                      گزارش‌گیری داده‌ها.
                    </p>
                  </div>
                </div>

                <div className="flex items-start gap-4">
                  <div className="w-8 h-8 rounded-full bg-primary/10 text-primary font-bold flex items-center justify-center shrink-0 text-sm">
                    ۳
                  </div>
                  <div>
                    <h4 className="font-extrabold text-[#004e75] text-base mb-1">
                      اصول طراحی صفحات وب با HTML و CSS
                    </h4>
                    <p className="text-xs text-slate-500">
                      ساخت اولین صفحه وب استاتیک و یادگیری اصول استایل‌دهی و
                      راست‌چین کردن متون.
                    </p>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>


      {/* Testimonials Section */}
      <section className="py-20 bg-white overflow-hidden">
        <div className="container mx-auto px-4 sm:px-6 lg:px-8">
          <div className="testimonials-header text-center max-w-3xl mx-auto space-y-4 mb-16">
            <h2 className="text-3xl font-extrabold text-primary">
              نظرات دانش‌آموزان و والدین
            </h2>
            <div className="h-1.5 w-24 bg-accent mx-auto rounded-full" />
            <p className="text-slate-500 font-medium">
              داستان موفقیت دانش‌آموزان آکادمی جهت را از زبان خودشان بشنوید
            </p>
          </div>

          <div className="testimonial-card-grid grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8">
            {mathTestimonials.map((testimonial) => (
              <div key={testimonial.id} className="testimonial-card-wrapper">
                <Card
                  className="hover:shadow-xl transition-all duration-300 border-slate-100 bg-white flex flex-col justify-between h-full"
                >
                  <CardContent className="p-8 space-y-6 flex flex-col justify-between h-full">
                    <div className="space-y-4">
                      <div className="flex items-center gap-1">
                        {[...Array(testimonial.rating)].map((_, i) => (
                          <Star
                            key={i}
                            className="h-5 w-5 fill-yellow-400 text-yellow-400"
                          />
                        ))}
                      </div>
                      <p className="text-slate-600 italic leading-relaxed text-sm">
                        &ldquo;{testimonial.content}&rdquo;
                      </p>
                    </div>

                    <div className="flex items-center gap-4 pt-4 border-t border-slate-100">
                      <div className="w-12 h-12 rounded-full bg-blue-100 text-blue-600 font-extrabold flex items-center justify-center shrink-0">
                        {testimonial.name[0]}
                      </div>
                      <div>
                        <p className="font-extrabold text-[#004e75] text-sm">
                          {testimonial.name}
                        </p>
                        <p className="text-xs text-slate-500 mt-0.5">
                          {testimonial.role}
                        </p>
                      </div>
                    </div>
                  </CardContent>
                </Card>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Latest Articles Section */}
      <section className="py-20 bg-slate-50 overflow-hidden">
        <div className="container mx-auto px-4 sm:px-6 lg:px-8">
          <div className="articles-header flex flex-col md:flex-row md:items-end justify-between mb-12">
            <div className="space-y-4 text-center md:text-start">
              <h2 className="text-3xl font-extrabold text-primary">
                آخرین مطالب و مقالات وبلاگ
              </h2>
              <div className="h-1.5 w-24 bg-accent mx-auto md:mx-0 rounded-full" />
              <p className="text-slate-500 font-medium max-w-xl">
                راهنماهای آموزشی، مقالات مهارتی و ترفندهای یادگیری برای
                دانش‌آموزان و والدین
              </p>
            </div>

            <Link href="/blog" className="mt-6 md:mt-0 self-center">
              <Button
                variant="outline"
                className="border-2 border-primary text-primary hover:bg-primary/10 hover:text-primary font-bold px-6 py-5 rounded-xl"
              >
                مشاهده همه مقالات
                <ArrowLeft className="ms-2 h-4 w-4 rtl:rotate-180" />
              </Button>
            </Link>
          </div>

          <div className="article-card-grid grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8">
            {articles.map((article) => (
              <div key={article.id} className="article-card-wrapper">
                <Card
                  className="overflow-hidden hover:shadow-xl transition-all duration-300 border-slate-100 bg-white group flex flex-col h-full py-0"
                >
                  <div className="relative aspect-video w-full overflow-hidden bg-slate-100">
                    <Image
                      src={article.image || "/images/math_course_card.jpg"}
                      alt={article.title}
                      fill
                      sizes="(max-width: 768px) 100vw, (max-width: 1200px) 50vw, 33vw"
                      className="object-cover transition-transform duration-500 group-hover:scale-102"
                    />
                    <div className="absolute bottom-3 right-3 bg-white/95 backdrop-blur-sm text-slate-700 font-semibold rounded-lg px-2.5 py-1 text-[10px] shadow-sm z-10">
                      {article.date}
                    </div>
                  </div>

                  <CardContent className="p-6 flex flex-col grow justify-between">
                    <div className="space-y-3">
                      <CardTitle className="text-base font-extrabold text-[#004e75] leading-snug group-hover:text-primary transition-colors line-clamp-2">
                        {article.title}
                      </CardTitle>
                      <p className="text-slate-500 text-xs leading-relaxed line-clamp-3">
                        {article.description}
                      </p>
                    </div>

                    <div className="mt-6 pt-4 border-t border-slate-100 flex items-center justify-between text-xs text-primary font-bold">
                      <span>{article.readTime}</span>
                      <Link
                        href={`/blog/${article.slug || article.id}`}
                        className="flex items-center gap-1 hover:underline decoration-accent decoration-2 underline-offset-4"
                      >
                        <span>مطالعه مقاله</span>
                        <ArrowUpRight className="h-3.5 w-3.5" />
                      </Link>
                    </div>
                  </CardContent>
                </Card>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section className="py-20 bg-white overflow-hidden">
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
              className="cta-banner relative py-20 px-8 sm:px-12 text-center space-y-8 bg-linear-to-r from-blue-700 to-indigo-800 text-white overflow-hidden border border-cyan-400/30"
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
                      className="bg-yellow-400 hover:bg-yellow-300 text-primary font-extrabold px-8 py-6 rounded-2xl transition-transform hover:scale-105 shadow-xl"
                    >
                      همین حالا ثبت‌نام کنید
                    </Button>
                  </Link>
                  <Link href="/about#contact">
                    <Button
                      size="lg"
                      className="bg-transparent border-2 border-white text-white hover:bg-white hover:text-primary font-extrabold px-8 py-6 rounded-2xl transition-transform hover:scale-105"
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

      {/* Scroll to Top Button */}
      {showScrollTop && (
        <button
          onClick={scrollToTop}
          className="fixed bottom-8 left-8 z-50 bg-[#004e75] hover:bg-primary text-white p-3.5 rounded-full shadow-2xl cursor-pointer focus:outline-none focus:ring-2 focus:ring-accent backdrop-blur-md bg-opacity-90 flex items-center justify-center transition-all hover:scale-110 active:scale-95"
          aria-label="رفتن به بالای صفحه"
        >
          <ArrowUp className="h-6 w-6" />
        </button>
      )}
    </div>
  );
}
