"use client";

import { useState, useEffect, useRef } from "react";
import Link from "next/link";
import Image from "next/image";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import {
  BookOpen,
  Compass,
  Ruler,
  Calculator,
  Brain,
  GraduationCap,
  Star,
  Users,
  ArrowLeft,
  ArrowUp,
  Clock,
  ArrowUpRight,
  Video,
  Target,
  Play,
} from "lucide-react";
import { VideoPlayer } from "@/components/ui/video-player";
import { isValidImageSrc, resolveImageSrc } from "@/lib/utils";
import { gsap } from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";

export interface LandingCourse {
  id: string;
  slug?: string | null;
  title: string;
  instructor: string;
  price: string;
  originalPrice?: string;
  discountPercent?: number;
  duration: string;
  badge?: string;
  thumbnail: string;
}

export interface LandingVideoData {
  src: string;
  poster?: string;
  title: string;
  chapterTitle?: string;
  courseTitle?: string;
  courseSlug?: string | null;
  resolutions?: string[];
  durationSec?: number;
}

export interface LandingArticle {
  id: string;
  title: string;
  description: string;
  date: string;
  readTime: string;
  slug: string;
  image?: string;
}

export interface LandingTestimonial {
  id: string;
  name: string;
  role: string;
  content: string;
  rating: number;
  avatar?: string | null;
}

export interface LandingGrade {
  id: string;
  slug: string;
  name: string;
  courseCount?: number;
}

export interface LandingStats {
  studentsCount: string;
  coursesCount: string;
  hoursCount: string;
  satisfactionRate: string;
}

export interface LandingSampleLesson {
  id: string;
  title: string;
  description: string;
  number: number;
}

export interface LandingViewProps {
  courses: LandingCourse[];
  articles: LandingArticle[];
  testimonials: LandingTestimonial[];
  grades: LandingGrade[];
  stats: LandingStats;
  sampleLessons: LandingSampleLesson[];
  videoData?: LandingVideoData;
}

const gradeStylePresets = [
  {
    icon: BookOpen,
    color: "from-blue-500/10 to-indigo-500/10",
    border: "hover:border-blue-500",
    text: "text-blue-600",
  },
  {
    icon: Compass,
    color: "from-cyan-500/10 to-blue-500/10",
    border: "hover:border-cyan-500",
    text: "text-cyan-700",
  },
  {
    icon: Ruler,
    color: "from-indigo-500/10 to-purple-500/10",
    border: "hover:border-indigo-500",
    text: "text-indigo-600",
  },
  {
    icon: Calculator,
    color: "from-purple-500/10 to-pink-500/10",
    border: "hover:border-purple-500",
    text: "text-purple-600",
  },
  {
    icon: Brain,
    color: "from-teal-500/10 to-emerald-500/10",
    border: "hover:border-teal-500",
    text: "text-teal-600",
  },
  {
    icon: GraduationCap,
    color: "from-blue-500/10 to-cyan-500/10",
    border: "hover:border-blue-500",
    text: "text-blue-700",
  },
];

const whyChooseUs = [
  {
    title: "آموزش کوتاه و انیمیشنی",
    description:
      "مفاهیم درسی را با ویدئوهای کوتاه و آموزش‌های انیمیشنی جذاب یاد بگیر؛ ساده، روان و بدون توضیحات اضافه.",
    icon: Video,
    bgColor: "bg-blue-50 text-blue-700",
  },
  {
    title: "یادگیری مفهومی و ریشه‌ای",
    description:
      "مباحث را از پایه و به‌صورت مفهومی یاد بگیر تا به‌جای حفظ کردن فرمول‌ها، دلیل و کاربرد هر نکته را درک کنی.",
    icon: Brain,
    bgColor: "bg-cyan-50 text-cyan-700",
  },
  {
    title: "کتاب کار و سوالات",
    description:
      "با کتاب کار و مجموعه‌ای از تمرین‌ها و سوالات استاندارد، آموخته‌هایت را مرور کن و مهارت حل مسئله‌ات را تقویت کن.",
    icon: BookOpen,
    bgColor: "bg-indigo-50 text-indigo-700",
  },
  {
    title: "مشاوره و پشتیبانی تحصیلی",
    description:
      "در مسیر یادگیری تنها نیستی؛ برای برنامه‌ریزی، مطالعه، رفع اشکال و حل چالش‌های تحصیلی از ما کمک بگیر.",
    icon: Target,
    bgColor: "bg-purple-50 text-purple-700",
  },
];

const LANDING_GRADE_LABELS: Record<string, string> = {
  "grade-7": "پایه هفتم",
  "grade 7": "پایه هفتم",
  "grade-8": "پایه هشتم",
  "grade 8": "پایه هشتم",
  "grade-9": "پایه نهم",
  "grade 9": "پایه نهم",
  "grade-10": "پایه دهم",
  "grade 10": "پایه دهم",
  "grade-11": "پایه یازدهم",
  "grade 11": "پایه یازدهم",
  "grade-12": "پایه دوازدهم",
  "grade 12": "پایه دوازدهم",
};

function localizeGradeLabel(name: string, slug?: string | null): string {
  const bySlug = slug ? LANDING_GRADE_LABELS[slug.trim().toLowerCase()] : undefined;
  if (bySlug) return bySlug;
  const byName = LANDING_GRADE_LABELS[name.trim().toLowerCase()];
  if (byName) return byName;
  return name.replace(/\bGrade\s+(\d+)\b/gi, (_, num) => {
    const n = Number(num);
    return `پایه ${Number.isNaN(n) ? num : n.toLocaleString("fa-IR")}`;
  });
}

function CourseCard({ course }: { course: LandingCourse }) {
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

    if (typeof ResizeObserver !== "undefined") {
      const observer = new ResizeObserver(updateDimensions);
      observer.observe(card);

      return () => {
        observer.disconnect();
      };
    }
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
  const courseThumbnail = resolveImageSrc(
    course.thumbnail,
    "/images/math_course_card.jpg",
  );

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
            src={courseThumbnail}
            alt={course.title || "دوره آموزشی"}
            fill
            unoptimized={courseThumbnail.startsWith("/images/")}
            sizes="(max-width: 768px) 100vw, (max-width: 1200px) 50vw, 33vw"
            className="object-cover transition-transform duration-500 group-hover:scale-105"
          />
        </div>

        <CardContent className="p-6 flex flex-col grow justify-between">
          <div className="space-y-3">
            <div className="flex items-center justify-end text-xs text-slate-400 font-semibold">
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
              {course.originalPrice ? (
                <div className="flex flex-col items-start">
                  <span className="text-xs text-slate-400 line-through font-medium leading-none mb-1">
                    {course.originalPrice}
                  </span>
                  <div className="flex items-center gap-1.5">
                    <span className="text-base font-extrabold text-[#004e75]">
                      {course.price}
                    </span>
                  </div>
                </div>
              ) : (
                <p className="text-base font-extrabold text-[#004e75]">
                  {course.price}
                </p>
              )}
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

export function LandingView({
  courses,
  articles,
  testimonials,
  grades,
  stats,
  sampleLessons,
  videoData,
}: LandingViewProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const [showScrollTop, setShowScrollTop] = useState(false);

  useEffect(() => {
    const handleScroll = () => {
      if (window.scrollY > 400) {
        setShowScrollTop(true);
      } else {
        setShowScrollTop(false);
      }
    };

    window.addEventListener("scroll", handleScroll);

    gsap.registerPlugin(ScrollTrigger);

    const ctx = gsap.context((self) => {
      const q = (selector: string) =>
        self.selector
          ? self.selector(selector)
          : containerRef.current?.querySelectorAll(selector);

      // 1. Stats Banner
      if (containerRef.current?.querySelector(".stats-banner")) {
        gsap.from(".stats-banner", {
          scrollTrigger: {
            trigger: ".stats-banner",
            start: "top 90%",
            toggleActions: "play none none none",
          },
          scale: 0.95,
          opacity: 0,
          duration: 0.8,
          ease: "power2.out",
        });
      }

      // 2. Grade-Level Section
      if (
        grades.length > 0 &&
        containerRef.current?.querySelector(".grade-header")
      ) {
        gsap.from(".grade-header", {
          scrollTrigger: {
            trigger: ".grade-header",
            start: "top 90%",
            toggleActions: "play none none none",
          },
          y: 30,
          opacity: 0,
          duration: 0.8,
          ease: "power2.out",
        });

        if (containerRef.current?.querySelector(".grade-card-grid")) {
          gsap.from(".grade-card", {
            scrollTrigger: {
              trigger: ".grade-card-grid",
              start: "top 90%",
              toggleActions: "play none none none",
            },
            y: 30,
            opacity: 0,
            duration: 0.6,
            stagger: 0.1,
            ease: "power2.out",
          });
        }
      }

      // 3. Best-Selling Courses Section
      if (
        courses.length > 0 &&
        containerRef.current?.querySelector(".courses-header")
      ) {
        gsap.from(".courses-header", {
          scrollTrigger: {
            trigger: ".courses-header",
            start: "top 90%",
            toggleActions: "play none none none",
          },
          y: 30,
          opacity: 0,
          duration: 0.8,
          ease: "power2.out",
        });

        if (containerRef.current?.querySelector(".course-card-grid")) {
          gsap.from(".course-card-wrapper", {
            scrollTrigger: {
              trigger: ".course-card-grid",
              start: "top 90%",
              toggleActions: "play none none none",
            },
            y: 30,
            opacity: 0,
            duration: 0.6,
            stagger: 0.1,
            ease: "power2.out",
          });
        }
      }

      // 4. Why Choose Us Section
      if (containerRef.current?.querySelector(".why-header")) {
        gsap.from(".why-header", {
          scrollTrigger: {
            trigger: ".why-header",
            start: "top 90%",
            toggleActions: "play none none none",
          },
          y: 30,
          opacity: 0,
          duration: 0.8,
          ease: "power2.out",
        });

        if (containerRef.current?.querySelector(".why-card-grid")) {
          gsap.from(".why-card", {
            scrollTrigger: {
              trigger: ".why-card-grid",
              start: "top 90%",
              toggleActions: "play none none none",
            },
            y: 30,
            opacity: 0,
            duration: 0.6,
            stagger: 0.1,
            ease: "power2.out",
          });
        }
      }

      // 5. Video & Samples Section
      if (
        videoData?.src &&
        containerRef.current?.querySelector(".video-player-wrapper")
      ) {
        gsap.from(".video-player-wrapper", {
          scrollTrigger: {
            trigger: ".video-player-wrapper",
            start: "top 90%",
            toggleActions: "play none none none",
          },
          x: -50,
          opacity: 0,
          duration: 0.8,
          ease: "power2.out",
        });
      }

      if (
        (videoData?.src || sampleLessons.length > 0) &&
        containerRef.current?.querySelector(".video-details-wrapper")
      ) {
        gsap.from(".video-details-wrapper", {
          scrollTrigger: {
            trigger: ".video-details-wrapper",
            start: "top 90%",
            toggleActions: "play none none none",
          },
          x: 50,
          opacity: 0,
          duration: 0.8,
          ease: "power2.out",
        });
      }

      // 6. Testimonials Section
      if (
        testimonials.length > 0 &&
        containerRef.current?.querySelector(".testimonials-header")
      ) {
        gsap.from(".testimonials-header", {
          scrollTrigger: {
            trigger: ".testimonials-header",
            start: "top 90%",
            toggleActions: "play none none none",
          },
          y: 30,
          opacity: 0,
          duration: 0.8,
          ease: "power2.out",
        });

        if (containerRef.current?.querySelector(".testimonial-card-grid")) {
          gsap.from(".testimonial-card-wrapper", {
            scrollTrigger: {
              trigger: ".testimonial-card-grid",
              start: "top 90%",
              toggleActions: "play none none none",
            },
            y: 30,
            opacity: 0,
            duration: 0.6,
            stagger: 0.1,
            ease: "power2.out",
          });
        }
      }

      // 7. Latest Articles Section
      if (
        articles.length > 0 &&
        containerRef.current?.querySelector(".articles-header")
      ) {
        gsap.from(".articles-header", {
          scrollTrigger: {
            trigger: ".articles-header",
            start: "top 90%",
            toggleActions: "play none none none",
          },
          y: 30,
          opacity: 0,
          duration: 0.8,
          ease: "power2.out",
        });

        if (containerRef.current?.querySelector(".article-card-grid")) {
          gsap.from(".article-card-wrapper", {
            scrollTrigger: {
              trigger: ".article-card-grid",
              start: "top 90%",
              toggleActions: "play none none none",
            },
            y: 30,
            opacity: 0,
            duration: 0.6,
            stagger: 0.1,
            ease: "power2.out",
          });
        }
      }

      // 8. CTA Section
      if (containerRef.current?.querySelector(".cta-banner")) {
        gsap.from(".cta-banner", {
          scrollTrigger: {
            trigger: ".cta-banner",
            start: "top 90%",
            toggleActions: "play none none none",
          },
          scale: 0.95,
          opacity: 0,
          duration: 0.8,
          ease: "power2.out",
        });
      }
    }, containerRef);

    return () => {
      window.removeEventListener("scroll", handleScroll);
      ctx.revert();
    };
  }, [courses, articles, testimonials, grades, sampleLessons, videoData]);

  const scrollToTop = () => {
    window.scrollTo({
      top: 0,
      behavior: "smooth",
    });
  };

  return (
    <div ref={containerRef} className="min-h-screen font-sans">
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
          suppressHydrationWarning
        >
          <div className="w-6 h-10 border-2 border-primary rounded-full flex justify-center pt-2">
            <div className="w-1.5 h-3 bg-primary rounded-full animate-bounce" />
          </div>
        </button>

        <div className="container mx-auto px-4 sm:px-6 lg:px-8 relative z-10">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-12 items-center">
            {/* Geometry Illustration Image Container */}
            <div className="relative flex justify-center opacity-100 scale-100">
              <div className="relative w-full max-w-60 sm:max-w-80 lg:max-w-120 aspect-square">
                <Image
                  src="/images/jahat-character.png"
                  fill
                  priority
                  unoptimized
                  sizes="(max-width: 768px) 100vw, 480px"
                  alt="استاد علی یوسف زاده"
                  className="object-cover mix-blend-multiply"
                />
              </div>
            </div>
            {/* Right-to-Left Layout: Text on the right/first, Image on the left */}
            <div className="space-y-8 opacity-100 translate-y-0">
              <div className="space-y-4">
                <h1 className="text-2xl sm:text-3xl lg:text-4xl font-extrabold text-[#004e75] leading-tight font-sans">
                  برای موفقیت باید جهت گرفت
                  <span className="text-primary block mt-2">
                    برای پیشرفت حرکت کرد
                  </span>
                </h1>
                <p className="text-sm text-slate-600 leading-relaxed max-w-xl">
                  آموزش مفهومی و ریشه‌ای ریاضی، سیستم مطالعه مفهومی و همراهی
                  تحصیلی در مؤسسه «جهت»؛ تا مسیر یادگیری برات ساده‌تر، عمیق‌تر و
                  هدفمندتر شه.
                </p>
              </div>

              <div className="flex flex-wrap gap-2 lg:gap-4 justify-center lg:justify-start">
                <Button
                  size="lg"
                  asChild
                  className="text-white font-bold px-4 py-3 lg:px-8 lg:py-6 rounded-2xl shadow-lg shadow-primary/20 transition-all hover:scale-105"
                >
                  <Link href="/courses">
                    <BookOpen className="me-2 h-5 w-5" />
                    مشاهده دوره‌های آموزشی
                  </Link>
                </Button>
                <Button
                  size="lg"
                  variant="outline"
                  asChild
                  className="border-2 border-primary text-primary hover:bg-primary/10 hover:text-primary font-bold px-4 py-3 lg:px-8 lg:py-6 rounded-2xl transition-all hover:scale-105"
                >
                  <Link href="/about#contact">
                    درخواست مشاوره رایگان
                    <ArrowLeft className="ms-2 h-5 w-5 animate-pulse" />
                  </Link>
                </Button>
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
                        src="/images/logo-icon-jahat.png"
                        width={45}
                        height={45}
                        unoptimized
                        alt="دانش‌آموز موفق"
                        className="object-cover"
                      />
                    </div>
                  ))}
                </div>
                <div>
                  <p className="text-sm font-bold text-slate-800">
                    بیش از ۲,۵۰۰ دانش‌آموز راضی
                  </p>
                  <p className="text-xs text-slate-500">
                    با جهت رسیدن به موفقیت خیلی آسونه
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

          {/* Main stats grid */}
          <div className="grid grid-cols-2 md:grid-cols-4 gap-6 md:gap-4 text-center">
            <div>
              <div className="flex justify-center mb-1 text-yellow-500">
                <Users className="h-6 w-6" />
              </div>
              <p className="text-2xl md:text-3xl font-extrabold text-white">
                {stats.studentsCount}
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
                {stats.coursesCount}
              </p>
              <p className="text-xs md:text-sm text-gray-300">
                دوره‌های آموزشی و مفهومی
              </p>
            </div>

            <div>
              <div className="flex justify-center mb-1 text-yellow-500">
                <Clock className="h-6 w-6" />
              </div>
              <p className="text-2xl md:text-3xl font-extrabold text-white">
                {stats.hoursCount}
              </p>
              <p className="text-xs md:text-sm text-gray-300">
                ساعت آموزش مفهومی
              </p>
            </div>

            <div>
              <div className="flex justify-center mb-1 text-yellow-500">
                <Star className="h-6 w-6" />
              </div>
              <p className="text-2xl md:text-3xl font-extrabold text-white">
                {stats.satisfactionRate || "0%"}
              </p>
              <p className="text-xs md:text-sm text-gray-300">
                رضایت دانش‌آموزان
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* Grade-Level Selection Section */}
      {grades.length > 0 && (
        <section className="py-20 bg-white overflow-hidden">
          <div className="container mx-auto px-4 sm:px-6 lg:px-8">
            <div className="grade-header text-center max-w-3xl mx-auto space-y-4 mb-16">
              <h2 className="text-3xl font-extrabold text-primary">
                انتخاب پایه و رده تحصیلی
              </h2>
              <div className="h-1.5 w-24 bg-accent mx-auto rounded-full" />
              <p className="text-slate-500 font-medium">
                پایه یا رده تحصیلی خود را انتخاب کنید تا به دوره‌های متناسب
                دسترسی پیدا کنید
              </p>
            </div>

            <div className="mx-auto max-w-5xl">
              <div className="grade-card-grid flex flex-wrap justify-center gap-6">
                {grades.map((grade, index) => {
                  const style =
                    gradeStylePresets[index % gradeStylePresets.length];
                  const IconComponent = style.icon;
                  return (
                    <div
                      key={grade.id}
                      className="grade-card w-[calc(50%-0.75rem)] sm:w-44 md:w-48 flex-initial"
                    >
                      <Link
                        href={`/courses?grade=${grade.slug || grade.id}`}
                        className="group block h-full w-full"
                      >
                        <div
                          className={`h-full p-6 rounded-3xl border border-slate-100 bg-white text-center flex flex-col items-center justify-center gap-4 transition-all duration-300 hover:shadow-xl hover:-translate-y-1.5 ${style.border}`}
                        >
                          <div
                            className={`p-4 rounded-2xl bg-linear-to-br ${style.color} ${style.text} transition-transform duration-300 group-hover:scale-110`}
                          >
                            <IconComponent className="h-7 w-7" />
                          </div>
                          <span className="font-extrabold text-[#004e75] text-base group-hover:text-primary transition-colors duration-200">
                            {localizeGradeLabel(grade.name, grade.slug)}
                          </span>
                          {grade.courseCount !== undefined &&
                            grade.courseCount > 0 && (
                              <span className="text-[11px] text-slate-500 font-medium">
                                {`${grade.courseCount.toLocaleString("fa-IR")} دوره فعال`}
                              </span>
                            )}
                        </div>
                      </Link>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        </section>
      )}

      {/* Best-Selling Courses Section */}
      {courses.length > 0 && (
        <section className="py-20 bg-slate-50 overflow-hidden">
          <div className="container mx-auto px-4 sm:px-6 lg:px-8">
            <div className="courses-header flex flex-col md:flex-row md:items-end justify-between mb-12">
              <div className="space-y-4 text-center md:text-start">
                <h2 className="text-3xl font-extrabold text-primary">
                  پرفروش‌ترین دوره‌های آموزشی
                </h2>
                <div className="h-1.5 w-24 bg-accent mx-auto md:mx-0 rounded-full" />
                <p className="text-slate-500 font-medium max-w-xl">
                  محبوب‌ترین و موثرترین دوره‌های یادگیری مفهومی با تدریس روان و
                  گام‌به‌گام
                </p>
              </div>

              <Button
                variant="outline"
                asChild
                className="border-2 border-primary text-primary hover:bg-primary/10 hover:text-primary font-bold px-6 py-5 rounded-xl mt-6 md:mt-0 self-center"
              >
                <Link href="/courses">
                  مشاهده همه دوره‌ها
                  <ArrowLeft className="ms-2 h-4 w-4 rtl:rotate-180" />
                </Link>
              </Button>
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
      )}

      {/* Why Choose Us Section */}
      <section className="py-20 bg-white overflow-hidden">
        <div className="container mx-auto px-4 sm:px-6 lg:px-8">
          <div className="why-header text-center max-w-3xl mx-auto space-y-4 mb-16">
            <h2 className="text-3xl font-extrabold text-primary">
              چرا مؤسسه آموزشی جهت؟
            </h2>
            <div className="h-1.5 w-24 bg-accent mx-auto rounded-full" />
            <p className="text-slate-500 font-medium">
              ما بهترین مسیر را برای یادگیری اصولی، فهم ریشه‌ای و موفقیت تحصیلی
              شما فراهم کرده‌ایم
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

      {/* Video & Samples Section — only show when there's a video or sample lessons */}
      {(videoData?.src || sampleLessons.length > 0) && (
        <section className="py-20 bg-slate-50 overflow-hidden">
          <div className="container mx-auto px-4 sm:px-6 lg:px-8">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 items-center">
              {/* Left Column: Video Player */}
              {videoData?.src && (
                <div className="video-player-wrapper lg:col-span-6 order-last lg:order-first">
                  <div className="relative w-full aspect-video rounded-3xl overflow-hidden shadow-2xl border border-slate-200 bg-slate-900 ring-1 ring-black/5">
                    <VideoPlayer
                      key={videoData.src}
                      src={videoData.src}
                      poster={videoData.poster}
                      title={videoData.title}
                      currentChapterTitle={videoData.chapterTitle}
                      resolutions={videoData.resolutions || []}
                      durationSec={videoData.durationSec || 0}
                      className="w-full h-full shadow-inner"
                    />
                  </div>
                </div>
              )}

              {/* Right Column: Detailed List */}
              <div
                className={`video-details-wrapper ${videoData?.src ? "lg:col-span-6" : "lg:col-span-12"} space-y-6`}
              >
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
                    می‌توانید نمونه تدریس رایگان را تماشا کنید تا با زبان ساده،
                    تدریس انیمیشنی و شیوه تدریس مفهومی مؤسسه جهت آشنا شوید:
                  </p>
                </div>

                {sampleLessons.length > 0 && (
                  <div className="space-y-4 pt-2">
                    {sampleLessons.map((sample) => (
                      <div
                        key={sample.id}
                        className="flex items-start gap-4 p-3 rounded-2xl transition-colors hover:bg-slate-100/80"
                      >
                        <div className="w-8 h-8 rounded-full bg-primary/10 text-primary font-bold flex items-center justify-center shrink-0 text-sm">
                          {sample.number.toLocaleString("fa-IR")}
                        </div>
                        <div>
                          <h4 className="font-extrabold text-[#004e75] text-base mb-1">
                            {sample.title}
                          </h4>
                          {sample.description && (
                            <p className="text-xs text-slate-500 leading-relaxed">
                              {sample.description}
                            </p>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                )}

                <div className="pt-2">
                  <Button asChild className="font-bold rounded-xl shadow-md gap-2">
                    <Link
                      href={`/courses/${videoData?.courseSlug || "آموزش-ریاضی-هفتم"}`}
                    >
                      <BookOpen className="w-4 h-4" />
                      مشاهده دوره کامل
                    </Link>
                  </Button>
                </div>
              </div>
            </div>
          </div>
        </section>
      )}

      {/* Testimonials Section */}
      {testimonials.length > 0 && (
        <section className="py-20 bg-white overflow-hidden">
          <div className="container mx-auto px-4 sm:px-6 lg:px-8">
            <div className="testimonials-header text-center max-w-3xl mx-auto space-y-4 mb-16">
              <h2 className="text-3xl font-extrabold text-primary">
                نظرات دانش‌آموزان و والدین
              </h2>
              <div className="h-1.5 w-24 bg-accent mx-auto rounded-full" />
              <p className="text-slate-500 font-medium">
                داستان موفقیت و رشد دانش‌آموزان مؤسسه جهت را از زبان خودشان
                بشنوید
              </p>
            </div>

            <div
              className={`testimonial-card-grid grid gap-8 ${
                testimonials.length === 1
                  ? "grid-cols-1 max-w-xl mx-auto"
                  : testimonials.length === 2
                    ? "grid-cols-1 md:grid-cols-2 max-w-4xl mx-auto"
                    : "grid-cols-1 md:grid-cols-2 lg:grid-cols-3"
              }`}
            >
              {testimonials.map((testimonial) => (
                <div key={testimonial.id} className="testimonial-card-wrapper">
                  <Card className="hover:shadow-xl transition-all duration-300 border-slate-100 bg-white flex flex-col justify-between h-full">
                    <CardContent className="p-8 space-y-6 flex flex-col justify-between h-full">
                      <div className="space-y-4">
                        <div className="flex items-center gap-1">
                          {[...Array(testimonial.rating || 5)].map((_, i) => (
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
                        {isValidImageSrc(testimonial.avatar) ? (
                          <div className="relative w-12 h-12 rounded-full overflow-hidden shrink-0 border border-slate-200">
                            <Image
                              src={testimonial.avatar}
                              alt={testimonial.name || "دانش‌آموز"}
                              fill
                              unoptimized={testimonial.avatar.startsWith("/images/")}
                              className="object-cover"
                            />
                          </div>
                        ) : (
                          <div className="w-12 h-12 rounded-full bg-blue-100 text-blue-600 font-extrabold flex items-center justify-center shrink-0">
                            {testimonial.name[0]}
                          </div>
                        )}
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
      )}

      {/* Latest Articles Section */}
      {articles.length > 0 && (
        <section className="py-20 bg-slate-50 overflow-hidden">
          <div className="container mx-auto px-4 sm:px-6 lg:px-8">
            <div className="articles-header flex flex-col md:flex-row md:items-end justify-between mb-12">
              <div className="space-y-4 text-center md:text-start">
                <h2 className="text-3xl font-extrabold text-primary">
                  آخرین مطالب و مقالات وبلاگ
                </h2>
                <div className="h-1.5 w-24 bg-accent mx-auto md:mx-0 rounded-full" />
                <p className="text-slate-500 font-medium max-w-xl">
                  راهنماهای آموزشی، روش‌های مطالعه مفهومی و ترفندهای یادگیری
                  برای دانش‌آموزان و والدین
                </p>
              </div>

              <Button
                variant="outline"
                asChild
                className="border-2 border-primary text-primary hover:bg-primary/10 hover:text-primary font-bold px-6 py-5 rounded-xl mt-6 md:mt-0 self-center"
              >
                <Link href="/blog">
                  مشاهده همه مقالات
                  <ArrowLeft className="ms-2 h-4 w-4 rtl:rotate-180" />
                </Link>
              </Button>
            </div>

            <div className="article-card-grid grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8">
              {articles.map((article) => (
                <div key={article.id} className="article-card-wrapper">
                  <Card className="overflow-hidden hover:shadow-xl transition-all duration-300 border-slate-100 bg-white group flex flex-col h-full py-0">
                    <div className="relative aspect-video w-full overflow-hidden bg-slate-100">
                      {isValidImageSrc(article.image) ? (
                        <Image
                          src={article.image}
                          alt={article.title || "مقاله آموزشی"}
                          fill
                          unoptimized={article.image.startsWith("/images/")}
                          sizes="(max-width: 768px) 100vw, (max-width: 1200px) 50vw, 33vw"
                          className="object-cover transition-transform duration-500 group-hover:scale-102"
                        />
                      ) : (
                        <div className="absolute inset-0 flex items-center justify-center bg-slate-100">
                          <BookOpen className="h-12 w-12 text-slate-300" />
                        </div>
                      )}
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
      )}

      {/* CTA Section */}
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
                  آماده‌ای مسیر یادگیریت رو بهتر کنی؟
                </h2>
                <p className="text-lg text-blue-100 max-w-xl mx-auto">
                  با آموزش‌های مفهومی، تمرین‌های هدفمند و پشتیبانی تحصیلی، بهتر
                  یاد بگیر، درست مطالعه کن و قدم‌به‌قدم برای پیشرفت درسی آماده
                  شو.
                </p>
                <div className="flex flex-col sm:flex-row gap-4 justify-center pt-4">
                  <Button
                    size="lg"
                    asChild
                    className="bg-yellow-400 hover:bg-yellow-300 text-primary font-extrabold px-8 py-6 rounded-2xl transition-transform hover:scale-105 shadow-xl"
                  >
                    <Link href="/login">
                      همین حالا شروع کن
                    </Link>
                  </Button>
                  <Button
                    size="lg"
                    asChild
                    className="bg-transparent border-2 border-white text-white hover:bg-white hover:text-primary font-extrabold px-8 py-6 rounded-2xl transition-transform hover:scale-105"
                  >
                    <Link href="/courses">
                      مشاهده آموزش‌های رایگان
                    </Link>
                  </Button>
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
          suppressHydrationWarning
        >
          <ArrowUp className="h-6 w-6" />
        </button>
      )}
    </div>
  );
}
