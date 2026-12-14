"use client";
import { useState, useEffect } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useSession } from "next-auth/react";
import { Button } from "@/components/ui/button";
import { isValidImageSrc, resolveImageSrc } from "@/lib/utils";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog";
import { AddToCartButton } from "@/components/add-to-cart-button";
import { VideoPlayer } from "@/components/ui/video-player";
import { MDXRenderer } from "@/components/mdx/MDXRenderer";
import { useToast } from "@/hooks/use-toast";
import {
  Users,
  Star,
  ChevronDown,
  Play,
  Award,
  CheckCircle2,
  GraduationCap,
  Smile,
  ThumbsUp,
  ThumbsDown,
  Trophy,
  MessageSquare,
  User,
  Paperclip,
  Send,
  Reply,
  Loader2,
  Video,
  ImageIcon,
  Lock,
} from "lucide-react";

// Fallback component for reliable image rendering
function CourseImage({
  src,
  alt,
  className = "",
  fallbackIcon: FallbackIcon = ImageIcon,
  fallbackText,
}: {
  src?: string | null;
  alt: string;
  className?: string;
  fallbackIcon?: any;
  fallbackText?: string;
}) {
  const [hasError, setHasError] = useState(false);

  useEffect(() => {
    setHasError(false);
  }, [src]);

  if (!isValidImageSrc(src) || hasError) {
    return (
      <div
        className={`flex flex-col items-center justify-center bg-slate-900/90 text-slate-400 p-4 select-none ${className}`}
      >
        <FallbackIcon className="w-8 h-8 text-slate-500 mb-1 opacity-70" />
        {fallbackText && (
          <span className="text-[11px] text-slate-400 text-center line-clamp-1 px-2 font-medium">
            {fallbackText}
          </span>
        )}
      </div>
    );
  }

  return (
    <img
      src={src.trim()}
      alt={alt?.trim() || fallbackText || "تصویر دوره"}
      className={className}
      onError={() => setHasError(true)}
      loading="lazy"
    />
  );
}

interface LessonMediaAsset {
  id: string;
  title?: string | null;
  hlsMasterUrl?: string | null;
  thumbnailUrl?: string | null;
  storyboardVttUrl?: string | null;
  durationSec?: number;
  resolutions?: string[];
  status?: string;
}

interface Lesson {
  id: string;
  title: string;
  duration: number;
  description?: string | null;
  thumbnailImage?: string | null;
  videoUrl?: string | null;
  isFreePreview?: boolean;
  order?: number;
  mediaAsset?: LessonMediaAsset | null;
}

interface Chapter {
  id: string;
  title: string;
  description?: string;
  order?: number;
  lessons?: Lesson[];
}

interface Feature {
  icon?: string;
  title: string;
  description: string;
  backgroundColor?: string;
  textColor?: string;
}

interface CommentUser {
  id?: string;
  name?: string | null;
  role?: string | null;
}

interface CommentReply {
  id: string;
  content: string;
  createdAt: string | Date;
  user?: CommentUser | null;
}

interface TestimonialItem {
  id: string;
  name: string;
  role?: string | null;
  content: string;
  avatar?: string | null;
  createdAt?: string | Date;
}

interface CommentItem {
  id: string;
  content: string;
  rating?: number | null;
  createdAt: string | Date;
  user?: CommentUser | null;
  replies?: CommentReply[];
}

interface Course {
  id: string;
  productId?: string;
  slug?: string;
  title: string;
  description: string;
  category: string;
  duration: string;
  thumbnail: string;
  price: number;
  discountPrice?: number | null;
  discountPercent?: number | null;
  currency?: string;
  instructor?: {
    name: string;
    avatar?: string;
    bio?: string;
  };
  rating?: number;
  students?: number;
  targetAudience?: string;
  features?: Feature[];
  videoUrl?: string;
  gallery?: string[];
  chapters?: Chapter[];
  selectedComments?: any;
}

const EMOJIS = [
  "👍",
  "❤️",
  "🔥",
  "👏",
  "😊",
  "🙏",
  "⭐",
  "🎉",
  "💯",
  "👌",
  "💡",
  "🚀",
];

export default function CourseDetailClient({ initialCourse }: { initialCourse?: Course | null }) {
  const params = useParams();
  const slug = (params?.slug as string) || (params?.id as string) || initialCourse?.slug || initialCourse?.id || "";
  const router = useRouter();
  const { status } = useSession();
  const { toast } = useToast();

  const [course, setCourse] = useState<Course | null>(initialCourse || null);
  const [loading, setLoading] = useState(!initialCourse);
  const [isEnrolled, setIsEnrolled] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [activeAccordion, setActiveAccordion] = useState<string | null>(null);
  const [selectedMediaIdx, setSelectedMediaIdx] = useState<number>(0);
  const [previewModalLesson, setPreviewModalLesson] = useState<{
    lesson: Lesson;
    chapterTitle?: string;
  } | null>(null);

  // Connected Comment System States
  const [comments, setComments] = useState<CommentItem[]>([]);
  const [commentsLoading, setCommentsLoading] = useState(true);
  const [commentText, setCommentText] = useState("");
  const [commentRating, setCommentRating] = useState<number>(5);
  const [submittingComment, setSubmittingComment] = useState(false);
  const [replyingToId, setReplyingToId] = useState<string | null>(null);
  const [replyText, setReplyText] = useState("");
  const [submittingReply, setSubmittingReply] = useState(false);
  const [visibleCommentsCount, setVisibleCommentsCount] = useState<number>(5);
  const [showEmojiPicker, setShowEmojiPicker] = useState(false);
  const [showReplyEmojiPicker, setShowReplyEmojiPicker] = useState<
    string | null
  >(null);
  const [reactions, setReactions] = useState<
    Record<
      string,
      { likes: number; dislikes: number; userVote: "like" | "dislike" | null }
    >
  >({});

  const fetchComments = async (courseId: string) => {
    try {
      setCommentsLoading(true);
      const res = await fetch(
        `/api/comments?type=course&connectId=${courseId}`,
      );
      if (res.ok) {
        const data = await res.json();
        if (Array.isArray(data)) {
          setComments(data);
        }
      }
    } catch (err) {
      console.error("Error fetching comments:", err);
    } finally {
      setCommentsLoading(false);
    }
  };

  const handleSendComment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!commentText.trim() || !course?.id) return;
    setSubmittingComment(true);
    try {
      const res = await fetch("/api/comments", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          content: commentText.trim(),
          type: "course",
          connectId: course.id,
          rating: commentRating > 0 ? commentRating : null,
        }),
      });

      if (res.status === 401) {
        toast({
          title: "ورود به حساب کاربری",
          description:
            "برای ارسال نظر یا پرسش، ابتدا وارد حساب کاربری خود شوید.",
          variant: "destructive",
        });
        return;
      }

      if (!res.ok) {
        throw new Error("Failed to submit comment");
      }

      const newComment = await res.json();
      if (newComment.status === "APPROVED") {
        setComments((prev) => [newComment, ...prev]);
        toast({
          title: "ثبت نظر",
          description: "نظر شما با موفقیت منتشر شد.",
        });
      } else {
        toast({
          title: "ثبت نظر",
          description:
            "نظر شما با موفقیت ثبت شد و پس از بررسی مدیریت نمایش داده می‌شود.",
        });
      }
      setCommentText("");
    } catch {
      toast({
        title: "خطا",
        description: "خطا در ارسال نظر. لطفاً دوباره تلاش کنید.",
        variant: "destructive",
      });
    } finally {
      setSubmittingComment(false);
    }
  };

  const handleSendReply = async (parentId: string) => {
    if (!replyText.trim() || !course?.id) return;
    setSubmittingReply(true);
    try {
      const res = await fetch("/api/comments", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          content: replyText.trim(),
          type: "course",
          connectId: course.id,
          parentId,
        }),
      });

      if (res.status === 401) {
        toast({
          title: "ورود به حساب کاربری",
          description: "برای ارسال پاسخ ابتدا وارد حساب کاربری خود شوید.",
          variant: "destructive",
        });
        return;
      }

      if (!res.ok) {
        throw new Error("Failed to submit reply");
      }

      const newReply = await res.json();
      if (newReply.status === "APPROVED") {
        setComments((prev) =>
          prev.map((c) =>
            c.id === parentId
              ? { ...c, replies: [...(c.replies || []), newReply] }
              : c,
          ),
        );
        toast({
          title: "ثبت پاسخ",
          description: "پاسخ شما با موفقیت منتشر شد.",
        });
      } else {
        toast({
          title: "ثبت پاسخ",
          description:
            "پاسخ شما با موفقیت ثبت شد و پس از بررسی مدیریت نمایش داده می‌شود.",
        });
      }
      setReplyText("");
      setReplyingToId(null);
    } catch {
      toast({
        title: "خطا",
        description: "خطا در ارسال پاسخ. لطفاً دوباره تلاش کنید.",
        variant: "destructive",
      });
    } finally {
      setSubmittingReply(false);
    }
  };

  const handleVote = (commentId: string, type: "like" | "dislike") => {
    setReactions((prev) => {
      const current = prev[commentId] || {
        likes: 0,
        dislikes: 0,
        userVote: null,
      };
      if (current.userVote === type) {
        return {
          ...prev,
          [commentId]: {
            likes: type === "like" ? current.likes - 1 : current.likes,
            dislikes:
              type === "dislike" ? current.dislikes - 1 : current.dislikes,
            userVote: null,
          },
        };
      } else if (current.userVote) {
        return {
          ...prev,
          [commentId]: {
            likes: type === "like" ? current.likes + 1 : current.likes - 1,
            dislikes:
              type === "dislike" ? current.dislikes + 1 : current.dislikes - 1,
            userVote: type,
          },
        };
      } else {
        return {
          ...prev,
          [commentId]: {
            likes: type === "like" ? current.likes + 1 : current.likes,
            dislikes:
              type === "dislike" ? current.dislikes + 1 : current.dislikes,
            userVote: type,
          },
        };
      }
    });
  };

  const getRoleBadge = (role?: string | null) => {
    const r = (role || "").toLowerCase();
    if (r === "admin")
      return { label: "مدیر", className: "bg-red-50 text-red-600" };
    if (r === "instructor" || r === "teacher")
      return { label: "مدرس", className: "bg-purple-50 text-purple-600" };
    if (r === "student")
      return { label: "دانش آموز", className: "bg-orange-50 text-orange-500" };
    return { label: "کاربر", className: "bg-emerald-50 text-emerald-600" };
  };

  const formatCommentDate = (dateVal?: string | Date) => {
    if (!dateVal) return "اخیراً";
    try {
      const d = new Date(dateVal);
      if (isNaN(d.getTime())) return "اخیراً";
      return d.toLocaleDateString("fa-IR", {
        year: "numeric",
        month: "short",
        day: "numeric",
      });
    } catch {
      return "اخیراً";
    }
  };

  useEffect(() => {
    if (initialCourse?.id) {
      fetchComments(initialCourse.id);
      return;
    }

    const fetchCourse = async () => {
      try {
        const response = await fetch(`/api/courses/${encodeURIComponent(slug as string)}`);
        if (!response.ok) {
          throw new Error("Failed to fetch course");
        }
        const data = await response.json();

        // Enrich missing values
        const enrichedCourse = {
          ...data,
          rating:
            data.rating !== undefined && data.rating !== null
              ? data.rating
              : null,
          students: data.students || null,
        };

        setCourse(enrichedCourse);
        if (enrichedCourse.id) {
          fetchComments(enrichedCourse.id);
        }
      } catch (err) {
        setError(err instanceof Error ? err.message : "An error occurred");
      } finally {
        setLoading(false);
      }
    };

    if (slug) {
      fetchCourse();
    }
  }, [slug, initialCourse?.id]);

  useEffect(() => {
    if (status !== "authenticated" || !course?.id) {
      if (status === "unauthenticated") {
        setIsEnrolled(false);
      }
      return;
    }

    let cancelled = false;
    fetch("/api/user/courses")
      .then((res) => (res.ok ? res.json() : []))
      .then((userCourses: any[]) => {
        if (!cancelled && Array.isArray(userCourses)) {
          const owned = userCourses.some(
            (c) => c.id === course.id || c.slug === course.slug
          );
          setIsEnrolled(owned);
        }
      })
      .catch(() => {});

    return () => {
      cancelled = true;
    };
  }, [status, course?.id, course?.slug]);

  if (loading) {
    return (
      <div className="container mx-auto px-4 pt-32 pb-12 lg:pt-40 lg:pb-12">
        <div className="space-y-6">
          <Skeleton className="h-8 w-1/3" />
          <Skeleton className="h-100 w-full rounded-xl" />
        </div>
      </div>
    );
  }

  if (error || !course) {
    return (
      <div className="container mx-auto px-4 pt-32 pb-12 lg:pt-40 lg:pb-12 text-center">
        <h2 className="text-2xl font-bold text-red-600 mb-4">
          خطا در بارگذاری دوره
        </h2>
        <Button onClick={() => router.push("/courses")} variant="outline">
          بازگشت به دوره‌ها
        </Button>
      </div>
    );
  }

  const features = Array.isArray(course.features)
    ? course.features.filter((f) => f && (f.title || f.description))
    : [];
  const gallery = Array.isArray(course.gallery)
    ? course.gallery.filter((img): img is string => isValidImageSrc(img))
    : [];
  const chapters = Array.isArray(course.chapters)
    ? course.chapters.filter((ch) => ch && ch.title)
    : [];
  const hasVideo = Boolean(course.videoUrl && course.videoUrl.trim() !== "");
  const safeThumbnail = resolveImageSrc(
    course.thumbnail,
    "/images/math_course_card.jpg",
  );

  // Build unified media items (Intro Video + Free Preview Lesson Videos + Images)
  type MediaItem =
    | {
      type: "video";
      src: string;
      poster?: string;
      title: string;
      label: string;
      chapterTitle?: string;
      isLessonPreview?: boolean;
      lessonId?: string;
      durationSec?: number;
      resolutions?: string[];
    }
    | { type: "image"; src: string; title: string; label: string };

  const mediaList: MediaItem[] = [];

  // 1. Featured Course Image (shown by default on page load)
  if (isValidImageSrc(course.thumbnail)) {
    mediaList.push({
      type: "image",
      src: course.thumbnail.trim(),
      title: "تصویر شاخص دوره",
      label: "تصویر شاخص",
    });
  }

  // 2. Course Intro Video (if exists)
  if (hasVideo) {
    mediaList.push({
      type: "video",
      src: course.videoUrl!,
      poster: isValidImageSrc(course.thumbnail)
        ? course.thumbnail.trim()
        : gallery[0] || safeThumbnail,
      title: "ویدیوی معرفی دوره",
      label: "ویدیو معرفی",
      chapterTitle: "معرفی دوره",
    });
  }

  // 3. Free Preview Lesson Videos
  chapters.forEach((chapter: Chapter) => {
    chapter.lessons?.forEach((lesson: Lesson) => {
      const videoSrc = (lesson.mediaAsset?.hlsMasterUrl || lesson.videoUrl || "").trim();
      if (lesson.isFreePreview && videoSrc) {
        mediaList.push({
          type: "video",
          src: videoSrc,
          poster:
            (isValidImageSrc(lesson.thumbnailImage) ? lesson.thumbnailImage : null) ||
            (isValidImageSrc(lesson.mediaAsset?.thumbnailUrl) ? lesson.mediaAsset?.thumbnailUrl : null) ||
            safeThumbnail,
          title: lesson.title,
          label: `پیش‌نمایش: ${lesson.title}`,
          chapterTitle: chapter.title,
          isLessonPreview: true,
          lessonId: lesson.id,
          durationSec:
            lesson.mediaAsset?.durationSec ||
            (lesson.duration ? lesson.duration * 60 : 0),
          resolutions: lesson.mediaAsset?.resolutions || [],
        });
      }
    });
  });

  // 4. Additional Gallery Images
  gallery.forEach((img: string, idx: number) => {
    if (img !== course.thumbnail) {
      mediaList.push({
        type: "image",
        src: img,
        title: `تصویر شماره ${idx + 1}`,
        label: `تصویر ${idx + 1}`,
      });
    }
  });

  const hasMedia = mediaList.length > 0;
  const activeMedia = mediaList[selectedMediaIdx] || mediaList[0] || null;

  const hasInstructor = Boolean(
    course.instructor?.name ||
    course.instructor?.avatar ||
    course.instructor?.bio,
  );
  const hasTargetAudience = Boolean(
    course.targetAudience && course.targetAudience.trim() !== "",
  );
  const hasDescription = Boolean(
    course.description && course.description.trim() !== "",
  );

  return (
    <div
      className="min-h-screen bg-[#f8fafc] text-gray-800 font-sans"
      dir="rtl"
    >
      <div className="container mx-auto px-4 py-32">
        {/* Breadcrumbs */}
        <div className="text-xs text-gray-400 mb-6 flex gap-2">
          <span
            className="cursor-pointer hover:text-gray-600"
            onClick={() => router.push("/")}
          >
            خانه
          </span>{" "}
          /{" "}
          <span
            className="cursor-pointer hover:text-gray-600"
            onClick={() => router.push("/courses")}
          >
            دوره‌ها
          </span>{" "}
          / <span className="text-gray-600">{course.title}</span>
        </div>

        {/* Hero Section */}
        <section
          className={`grid grid-cols-1 ${hasMedia ? "lg:grid-cols-12" : ""
            } gap-8 lg:gap-12 mb-16 items-start`}
        >
          <div
            className={`${hasMedia ? "lg:col-span-6" : "max-w-3xl"
              } flex flex-col justify-center text-right order-2 lg:order-1`}
          >
            <h1 className="text-3xl lg:text-4xl font-extrabold text-[#1a237e] mb-3 leading-tight">
              {course.title}
            </h1>
            {course.instructor?.name && (
              <p className="text-lg text-gray-600 font-medium mb-4">
                {course.instructor.name}
              </p>
            )}

            {(course.rating || course.students) && (
              <div className="flex items-center gap-2 mb-6 justify-start">
                {course.rating ? (
                  <>
                    <div className="flex text-yellow-400">
                      {[...Array(5)].map((_, i) => (
                        <Star
                          key={i}
                          className="w-4 h-4 fill-current text-yellow-400"
                        />
                      ))}
                    </div>
                    <span className="font-bold text-gray-700">
                      ({course.rating})
                    </span>
                  </>
                ) : null}
                {course.students ? (
                  <span className="text-xs text-gray-400">
                    ({course.students.toLocaleString("fa-IR")} دانش آموز)
                  </span>
                ) : null}
              </div>
            )}

            {(() => {
              const price = course.price;
              const discountPrice = course.discountPrice;
              const discountPercent = course.discountPercent;

              const hasDiscount =
                (discountPrice !== undefined && discountPrice !== null && discountPrice > 0 && discountPrice < price) ||
                (discountPercent !== undefined && discountPercent !== null && discountPercent > 0 && discountPercent < 100);

              const effectiveFinalPrice = hasDiscount
                ? (discountPrice && discountPrice > 0 ? discountPrice : Math.round(price * (1 - (discountPercent || 0) / 100)))
                : price;

              const calculatedDiscountPercent = hasDiscount
                ? (discountPercent || Math.round(((price - effectiveFinalPrice) / price) * 100))
                : null;

              return (
                <>
                  <div className="bg-gray-50 p-4 rounded-xl flex items-center justify-between mb-6">
                    <div className="text-right">
                      <span className="text-xs text-gray-400 block mb-1">
                        هزینه دوره
                      </span>
                      {course.price === 0 ? (
                        <div className="text-2xl font-bold text-green-600">
                          رایگان
                        </div>
                      ) : hasDiscount ? (
                        <div className="flex flex-col items-start gap-1">
                          <div className="flex items-center gap-2">
                            <span className="text-sm text-gray-400 line-through font-medium">
                              {(course.currency === "IRT"
                                ? Math.floor(course.price / 10)
                                : course.price
                              ).toLocaleString("fa-IR")}
                            </span>
                            {calculatedDiscountPercent ? (
                              <span className="bg-rose-500 text-white text-xs font-extrabold px-2 py-0.5 rounded-full shadow-sm">
                                {calculatedDiscountPercent.toLocaleString("fa-IR")}٪ تخفیف
                              </span>
                            ) : null}
                          </div>
                          <div className="flex items-baseline gap-1">
                            <span className="text-2xl font-extrabold text-primary">
                              {(course.currency === "IRT"
                                ? Math.floor(effectiveFinalPrice / 10)
                                : effectiveFinalPrice
                              ).toLocaleString("fa-IR")}
                            </span>
                            <span className="text-xs text-gray-500 font-medium">
                              {course.currency === "IRT" ? "تومان" : "ریال"}
                            </span>
                          </div>
                        </div>
                      ) : (
                        <div className="flex items-baseline gap-1">
                          <span className="text-2xl font-bold text-primary">
                            {(course.currency === "IRT"
                              ? Math.floor(course.price / 10)
                              : course.price
                            ).toLocaleString("fa-IR")}
                          </span>
                          <span className="text-xs text-gray-500 font-medium">
                            {course.currency === "IRT" ? "تومان" : "ریال"}
                          </span>
                        </div>
                      )}
                    </div>
                  </div>

                  {isEnrolled ? (
                    <div className="space-y-3 mb-4">
                      <div className="bg-emerald-50 border border-emerald-200 text-emerald-800 rounded-2xl p-4 text-center font-bold text-sm flex items-center justify-center gap-2">
                        <CheckCircle2 className="h-5 w-5 text-emerald-600 shrink-0" />
                        <span>شما دانشجوی این دوره هستید</span>
                      </div>
                      <Link
                        href={`/dashboard/learn/${course.slug || course.id}`}
                        className="w-full block"
                      >
                        <Button
                          size="lg"
                          className="w-full py-4 rounded-xl font-bold flex items-center justify-center gap-2 bg-emerald-600 hover:bg-emerald-700 text-white shadow-lg shadow-emerald-600/20"
                        >
                          <Play className="h-4 w-4 fill-current" />
                          مشاهده دوره در میز یادگیری
                        </Button>
                      </Link>
                    </div>
                  ) : (
                    <AddToCartButton
                      item={{
                        id: course.id,
                        productId: course.productId || course.id,
                        slug: course.slug || undefined,
                        title: course.title,
                        price: hasDiscount ? effectiveFinalPrice : course.price,
                        currency: course.currency || "IRR",
                        thumbnail: safeThumbnail,
                        type: "course",
                      }}
                      size="lg"
                      className="w-full py-4 rounded-xl font-bold flex items-center justify-center gap-2 mb-4 hover:bg-brand-dark transition-colors"
                      label="افزودن به سبد خرید"
                    />
                  )}
                </>
              );
            })()}
          </div>

          {/* Hero Video / Media Container */}
          {hasMedia && (
            <div className="lg:col-span-6 order-1 lg:order-2 flex flex-col gap-4">
              {activeMedia?.type === "video" ? (
                <div className="w-full rounded-3xl overflow-hidden shadow-2xl bg-zinc-950 border border-white/10 ring-1 ring-black/5 relative">
                  <VideoPlayer
                    key={activeMedia.src}
                    src={activeMedia.src}
                    poster={activeMedia.poster || safeThumbnail}
                    title={activeMedia.title}
                    currentChapterTitle={activeMedia.chapterTitle || "معرفی دوره"}
                    resolutions={activeMedia.resolutions || []}
                    durationSec={activeMedia.durationSec || 0}
                    className="w-full shadow-inner"
                  />
                </div>
              ) : activeMedia?.type === "image" ? (
                <div className="w-full rounded-3xl overflow-hidden shadow-2xl bg-zinc-950 border border-white/10 ring-1 ring-black/5 aspect-video relative flex items-center justify-center group">
                  <CourseImage
                    src={activeMedia.src}
                    alt={activeMedia.title || course.title}
                    className="w-full h-full object-cover"
                    fallbackText={course.title}
                  />
                </div>
              ) : null}

              {mediaList.length > 1 && (
                <div className="grid grid-cols-4 sm:grid-cols-5 gap-3">
                  {mediaList.map((item: MediaItem, idx: number) => {
                    const isSelected =
                      (selectedMediaIdx >= mediaList.length
                        ? 0
                        : selectedMediaIdx) === idx;

                    return (
                      <div
                        key={idx}
                        onClick={() => setSelectedMediaIdx(idx)}
                        className={`rounded-2xl overflow-hidden cursor-pointer transition-all duration-200 aspect-video relative group border-2 shadow-sm bg-slate-900 ${isSelected
                          ? "border-[#2b3990] ring-2 ring-[#2b3990]/30 scale-[1.02] shadow-md opacity-100"
                          : "border-transparent opacity-75 hover:opacity-100 hover:scale-[1.01]"
                          }`}
                      >
                        {item.type === "video" ? (
                          <>
                            <CourseImage
                              src={item.poster || safeThumbnail}
                              alt={item.title}
                              className="w-full h-full object-cover"
                              fallbackIcon={Video}
                              fallbackText={item.isLessonPreview ? item.title : "ویدیو معرفی"}
                            />
                            <div className="absolute inset-0 bg-black/35 group-hover:bg-black/15 transition-colors flex items-center justify-center">
                              <div
                                className={`w-7 h-7 rounded-full ${item.isLessonPreview
                                  ? "bg-emerald-600 text-white"
                                  : "bg-blue-600 text-white"
                                  } flex items-center justify-center shadow-lg group-hover:scale-110 transition-transform`}
                              >
                                <Play className="w-3.5 h-3.5 fill-white translate-x-0.5" />
                              </div>
                            </div>
                            {item.isLessonPreview && (
                              <div className="absolute top-1.5 right-1.5 bg-emerald-600/90 backdrop-blur-xs text-white text-[9px] font-bold px-1.5 py-0.5 rounded-md shadow-xs pointer-events-none">
                                رایگان
                              </div>
                            )}
                          </>
                        ) : (
                          <>
                            <CourseImage
                              src={item.src}
                              alt={item.title}
                              className="w-full h-full object-cover"
                              fallbackIcon={ImageIcon}
                              fallbackText={item.label}
                            />
                          </>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}
        </section>

        {/* Feature Cards */}
        {features.length > 0 && (
          <section className="grid grid-cols-2 md:grid-cols-5 gap-4 mb-16">
            {features.map((feat: Feature, idx: number) => {
              const bgColors = [
                "bg-[#ff7675]",
                "bg-[#55efc4]",
                "bg-[#fab1a0]",
                "bg-[#74b9ff]",
                "bg-[#a29bfe]",
              ];
              const isValidHex = (hex?: string) =>
                hex && /^#([0-9A-F]{3}){1,2}$/i.test(hex);

              const hasCustomBg = isValidHex(feat.backgroundColor);
              const hasCustomText = isValidHex(feat.textColor);

              const customStyle: React.CSSProperties = {};
              if (hasCustomBg)
                customStyle.backgroundColor = feat.backgroundColor;
              if (hasCustomText) customStyle.color = feat.textColor;

              const bgClass = hasCustomBg
                ? ""
                : bgColors[idx % bgColors.length];
              const textClass = hasCustomText ? "" : "text-white";

              return (
                <div
                  key={idx}
                  style={customStyle}
                  className={`${bgClass} ${textClass} p-4 rounded-2xl flex flex-col items-center text-center justify-center gap-2 aspect-square shadow-sm`}
                >
                  {isValidImageSrc(feat.icon) ? (
                    <img
                      src={feat.icon}
                      alt={feat.title || "ویژگی دوره"}
                      className="w-12 h-12 object-contain"
                    />
                  ) : (
                    <Award className="w-12 h-12" />
                  )}
                  <div className="flex flex-col">
                    <span className="font-bold text-base leading-tight">
                      {feat.title}
                    </span>
                    {feat.description && (
                      <span className="text-xs opacity-90 mt-1">
                        {feat.description}
                      </span>
                    )}
                  </div>
                </div>
              );
            })}
          </section>
        )}

        {/* Syllabus & Sidebar */}
        {(chapters.length > 0 || hasTargetAudience || hasInstructor) && (
          <section className="grid grid-cols-1 lg:grid-cols-12 gap-8 mb-16">
            {chapters.length > 0 && (
              <div
                className={`${hasTargetAudience || hasInstructor
                  ? "lg:col-span-7"
                  : "lg:col-span-12"
                  } rounded-3xl p-8 bg-[#00a99d] text-white`}
              >
                <div className="flex items-center justify-between mb-8">
                  <h3 className="text-xl font-bold text-white text-right">
                    سرفصل‌های دوره
                  </h3>
                  <span className="text-xs bg-white/20 px-3 py-1 rounded-full text-white font-medium">
                    {chapters.reduce((acc, ch) => acc + (ch.lessons?.length || 0), 0).toLocaleString("fa-IR")} جلسه آموزشی
                  </span>
                </div>
                <div className="space-y-4">
                  {chapters.map((ch: Chapter) => {
                    const isOpen = activeAccordion === ch.id;
                    const hasLessons =
                      Array.isArray(ch.lessons) && ch.lessons.length > 0;
                    return (
                      <div
                        key={ch.id}
                        className="border-t border-white/20 py-4"
                      >
                        <div
                          className="flex justify-between items-center cursor-pointer select-none"
                          onClick={() =>
                            setActiveAccordion(isOpen ? null : ch.id)
                          }
                        >
                          <div className="flex items-center gap-3">
                            <span className="text-white font-bold text-base">
                              {ch.title}
                            </span>
                            {hasLessons && (
                              <span className="text-xs bg-white/15 px-2 py-0.5 rounded-full text-white/80 font-normal">
                                {ch.lessons!.length.toLocaleString("fa-IR")} جلسه
                              </span>
                            )}
                          </div>
                          {hasLessons && (
                            <ChevronDown
                              className={`w-5 h-5 text-white transition-transform duration-200 ${isOpen ? "rotate-180" : ""
                                }`}
                            />
                          )}
                        </div>
                        {isOpen && hasLessons && (
                          <div className="mt-4 space-y-2 pr-1 sm:pr-3 text-sm text-white/90">
                            {ch.lessons!.map((les: Lesson) => {
                              const videoSrc = (les.mediaAsset?.hlsMasterUrl || les.videoUrl || "").trim();
                              const isFree = Boolean(les.isFreePreview && videoSrc);

                              return (
                                <div
                                  key={les.id}
                                  className={`flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 p-3 rounded-2xl transition-all ${isFree
                                    ? "bg-white/15 hover:bg-white/20 border border-white/25 shadow-xs"
                                    : "hover:bg-white/5 border border-transparent"
                                    }`}
                                >
                                  <div className="flex items-center gap-3 min-w-0">
                                    <div
                                      className={`w-7 h-7 rounded-xl flex items-center justify-center shrink-0 ${isFree
                                        ? "bg-emerald-500/30 text-emerald-200 border border-emerald-300/40 shadow-xs"
                                        : "bg-white/10 text-white/50"
                                        }`}
                                    >
                                      {isFree ? (
                                        <Play className="w-3.5 h-3.5 fill-current translate-x-0.5" />
                                      ) : (
                                        <Lock className="w-3.5 h-3.5" />
                                      )}
                                    </div>
                                    <span className="font-medium text-sm text-white truncate">
                                      {les.title}
                                    </span>
                                  </div>

                                  <div className="flex items-center justify-between sm:justify-end gap-3 shrink-0 mr-10 sm:mr-0">
                                    {les.duration ? (
                                      <span className="text-xs text-white/75">
                                        {les.duration} دقیقه
                                      </span>
                                    ) : null}

                                    {isFree ? (
                                      <div className="flex items-center gap-2">
                                        <button
                                          type="button"
                                          onClick={() => setPreviewModalLesson({ lesson: les, chapterTitle: ch.title })}
                                          className="flex items-center gap-1 px-3 py-1 bg-white text-[#00a99d] font-bold text-xs rounded-xl shadow-sm hover:bg-emerald-50 active:scale-95 transition-all cursor-pointer"
                                          title="پخش پیش‌نمایش ویدیو"
                                        >
                                          <Play className="w-3 h-3 fill-current" />
                                          <span>مشاهده</span>
                                        </button>
                                      </div>
                                    ) : (
                                      <span className="text-[11px] text-white/50 flex items-center gap-1">
                                        <Lock className="w-3 h-3" />
                                        <span>قفل شده</span>
                                      </span>
                                    )}
                                  </div>
                                </div>
                              );
                            })}
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            {(hasTargetAudience || hasInstructor) && (
              <div
                className={`${chapters.length > 0 ? "lg:col-span-5" : "lg:col-span-12"
                  } space-y-6`}
              >
                {hasTargetAudience && (
                  <div className="text-white p-8 rounded-3xl relative overflow-hidden bg-[#fbb03b]">
                    <h3 className="text-xl font-bold text-white mb-6 text-right">
                      این دوره مناسب چه کسانی است؟
                    </h3>
                    <div className="prose prose-invert prose-sm max-w-none wrap-break-word min-w-0 text-white/95 leading-relaxed">
                      <MDXRenderer content={course.targetAudience!} />
                    </div>
                  </div>
                )}

                {hasInstructor && (
                  <div className="text-white p-8 rounded-3xl relative overflow-hidden bg-[#2b3990]">
                    <h4 className="text-xl font-bold text-white mb-8 text-right">
                      مدرس دوره
                    </h4>
                    <div className="flex items-center gap-6">
                      {isValidImageSrc(course.instructor?.avatar) ? (
                        <div className="w-24 h-24 bg-gray-200 rounded-full overflow-hidden shrink-0">
                          <CourseImage
                            alt={course.instructor?.name || "مدرس"}
                            className="w-full h-full object-cover"
                            src={course.instructor?.avatar}
                            fallbackIcon={User}
                          />
                        </div>
                      ) : (
                        <div className="w-24 h-24 bg-white/10 rounded-full flex items-center justify-center shrink-0">
                          <User className="w-12 h-12 text-white/70" />
                        </div>
                      )}
                      <div className="text-right">
                        <h5 className="font-bold text-lg text-white">
                          {course.instructor?.name || "استاد دوره"}
                        </h5>
                        {course.instructor?.bio && (
                          <p className="text-sm opacity-90 text-white mt-2">
                            {course.instructor.bio}
                          </p>
                        )}
                      </div>
                    </div>
                  </div>
                )}
              </div>
            )}
          </section>
        )}

        {hasDescription && (
          <section className="mb-16 rounded-3xl border border-gray-100 bg-white p-8 text-right shadow-sm">
            <h2 className="mb-8 text-3xl font-bold text-slate-900">
              درباره دوره {course.title}
            </h2>
            <div className="prose prose-lg dark:prose-invert max-w-none wrap-break-word min-w-0 text-slate-700 leading-relaxed">
              <MDXRenderer content={course.description} />
            </div>
          </section>
        )}

        {Array.isArray(course.selectedComments) &&
          course.selectedComments.length > 0 && (
            <section className="-mx-4 mb-16 rounded-3xl bg-indigo-50/70 px-4 py-16">
              <div className="container mx-auto">
                <h2 className="mb-12 text-3xl font-bold text-slate-900 text-right">
                  نتایج دانش‌آموزان
                </h2>
                <div className="grid grid-cols-1 items-center gap-8 lg:grid-cols-12">
                  <div className="lg:col-span-7">
                    <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
                      {(course.selectedComments as TestimonialItem[]).map(
                        (review) => (
                          <div
                            key={review.id || review.name}
                            className="flex flex-col justify-between gap-4 rounded-3xl border border-gray-100 bg-white p-6 shadow-sm transition-all hover:shadow-md"
                          >
                            <div className="flex items-start justify-between">
                              <div className="flex items-center gap-3">
                                <div className="h-12 w-12 overflow-hidden rounded-full bg-blue-100 shrink-0">
                                  {isValidImageSrc(review.avatar) ? (
                                    <CourseImage
                                      alt={review.name || "دانش‌آموز"}
                                      className="h-full w-full object-cover"
                                      src={review.avatar}
                                      fallbackIcon={User}
                                    />
                                  ) : (
                                    <div className="flex h-full w-full items-center justify-center font-bold text-blue-600">
                                      {review.name.charAt(0)}
                                    </div>
                                  )}
                                </div>
                                <div className="text-right">
                                  <div className="text-sm font-bold text-slate-900">
                                    {review.name}
                                  </div>
                                  <div className="text-[10px] text-gray-400">
                                    {review.role ||
                                      formatCommentDate(review.createdAt)}
                                  </div>
                                </div>
                              </div>
                              <div className="flex items-center gap-1 rounded-full bg-emerald-100 px-2 py-1 text-[10px] font-medium text-emerald-600">
                                <CheckCircle2 className="h-3 w-3" />
                                تأیید شده
                              </div>
                            </div>
                            <div className="border-t border-gray-100 pt-4">
                              <div className="mb-2 flex items-center justify-between">
                                <div className="flex text-yellow-400">
                                  {Array.from({ length: 5 }).map((_, index) => {
                                    const ratingVal =
                                      (review as any).rating || 5;
                                    const isFilled = index < ratingVal;
                                    return (
                                      <Star
                                        key={index}
                                        className={`h-3.5 w-3.5 ${isFilled
                                          ? "fill-yellow-400 text-yellow-400"
                                          : "text-gray-300"
                                          }`}
                                      />
                                    );
                                  })}
                                </div>
                                <span className="text-xs font-bold text-slate-700">
                                  {((review as any).rating || 5).toLocaleString(
                                    "fa-IR",
                                  )}
                                  /۵
                                </span>
                              </div>
                              <p className="text-right text-xs leading-relaxed text-gray-600 line-clamp-3">
                                {review.content}
                              </p>
                            </div>
                          </div>
                        ),
                      )}
                    </div>
                  </div>
                  <div className="space-y-6 lg:col-span-5">
                    <div className="rounded-3xl border border-gray-100 bg-white p-6 shadow-sm">
                      <div className="mb-4 flex items-center justify-between">
                        <div className="flex items-center gap-3">
                          <GraduationCap className="h-8 w-8 text-orange-500" />
                          <span className="text-lg font-bold text-slate-900">
                            میزان موفقیت
                          </span>
                        </div>
                        <div className="flex items-center gap-2">
                          <span className="text-xl font-bold text-slate-900">
                            {course.rating
                              ? `${Math.min(
                                100,
                                Math.round((course.rating / 5) * 100),
                              )}%`
                              : "95%"}
                          </span>
                          <CheckCircle2 className="h-6 w-6 text-emerald-600" />
                        </div>
                      </div>
                      <div className="h-3 w-full overflow-hidden rounded-full bg-gray-100">
                        <div
                          className="h-full rounded-full bg-blue-600 transition-all duration-500"
                          style={{
                            width: course.rating
                              ? `${Math.min(
                                100,
                                Math.round((course.rating / 5) * 100),
                              )}%`
                              : "95%",
                          }}
                        />
                      </div>
                    </div>
                    <div className="rounded-3xl border border-gray-100 bg-white p-6 shadow-sm">
                      <div className="mb-4 flex items-center justify-between">
                        <div className="flex items-center gap-3">
                          <Smile className="h-8 w-8 text-orange-500" />
                          <span className="text-lg font-bold text-slate-900">
                            رضایت
                          </span>
                        </div>
                        <div className="flex items-center gap-2">
                          <span className="text-xl font-bold text-slate-900">
                            {course.rating
                              ? `${Math.min(
                                100,
                                Math.round((course.rating / 5) * 98),
                              )}%`
                              : "90%"}
                          </span>
                          <ThumbsUp className="h-6 w-6 text-orange-500" />
                        </div>
                      </div>
                      <div className="h-3 w-full overflow-hidden rounded-full bg-gray-100">
                        <div
                          className="h-full rounded-full bg-blue-600 transition-all duration-500"
                          style={{
                            width: course.rating
                              ? `${Math.min(
                                100,
                                Math.round((course.rating / 5) * 98),
                              )}%`
                              : "90%",
                          }}
                        />
                      </div>
                    </div>
                    {course.students && (
                      <div className="flex items-center justify-between rounded-3xl border border-gray-100 bg-white p-6 shadow-sm">
                        <div className="flex flex-col gap-2">
                          <div className="flex items-center gap-3">
                            <Users className="h-8 w-8 text-blue-600" />
                            <span className="text-lg font-bold text-slate-900">
                              تعداد کل دانش آموزان
                            </span>
                          </div>
                          <div className="text-4xl font-bold text-blue-600">
                            +{course.students.toLocaleString("fa-IR")}
                          </div>
                        </div>
                        <div className="flex h-16 items-end gap-1">
                          <div className="h-1/2 w-3 rounded-t-sm bg-gray-200" />
                          <div className="h-3/4 w-3 rounded-t-sm bg-gray-200" />
                          <div className="h-full w-3 rounded-t-sm bg-blue-600" />
                          <Trophy className="mr-2 h-10 w-10 text-orange-500" />
                        </div>
                      </div>
                    )}
                  </div>
                </div>
              </div>
            </section>
          )}

        {/* Dynamic Connected Comments Section */}
        <section className="mb-16">
          <div className="mb-8 flex items-center justify-between">
            <h2 className="text-3xl font-bold text-slate-900 text-right">
              نظرات و پرسش‌ها
            </h2>
            <div className="flex items-center gap-2 rounded-full bg-blue-50 px-4 py-2">
              <MessageSquare className="h-6 w-6 text-blue-600" />
              <span className="text-sm font-bold text-blue-600">
                {comments
                  .reduce((acc, c) => acc + 1 + (c.replies?.length || 0), 0)
                  .toLocaleString("fa-IR")}{" "}
                نظر
              </span>
            </div>
          </div>

          {/* New Comment Submission Form */}
          <form
            onSubmit={handleSendComment}
            className="mb-8 rounded-3xl border border-gray-100 bg-white p-6 shadow-sm"
          >
            <div className="flex items-start gap-4">
              <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-blue-50">
                <User className="h-6 w-6 text-blue-600" />
              </div>
              <div className="flex-1">
                {/* Rating selection */}
                <div className="flex items-center justify-between mb-3">
                  <span className="text-xs text-gray-500 font-medium">
                    امتیاز شما به این دوره:
                  </span>
                  <div className="flex items-center gap-1">
                    {[1, 2, 3, 4, 5].map((star) => (
                      <button
                        type="button"
                        key={star}
                        onClick={() => setCommentRating(star)}
                        className="transition-transform hover:scale-110 focus:outline-none"
                      >
                        <Star
                          className={`h-5 w-5 ${star <= commentRating
                            ? "fill-yellow-400 text-yellow-400"
                            : "text-gray-300"
                            }`}
                        />
                      </button>
                    ))}
                  </div>
                </div>

                <textarea
                  rows={3}
                  value={commentText}
                  onChange={(e) => setCommentText(e.target.value)}
                  placeholder="نظر یا سوال خود را درباره این دوره بنویسید..."
                  className="w-full resize-none rounded-2xl border border-gray-200 p-4 text-right text-sm transition-all focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-200"
                  dir="rtl"
                  required
                />
                <div className="mt-3 flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      className="rounded-xl p-2 text-gray-400 transition-colors hover:bg-blue-50 hover:text-blue-600"
                    >
                      <Paperclip className="h-5 w-5" />
                    </button>
                    <div className="relative">
                      <button
                        type="button"
                        onClick={() => setShowEmojiPicker((prev) => !prev)}
                        className="rounded-xl p-2 text-gray-400 transition-colors hover:bg-blue-50 hover:text-blue-600 focus:outline-none"
                        title="افزودن ایموجی"
                      >
                        <Smile className="h-5 w-5" />
                      </button>
                      {showEmojiPicker && (
                        <div className="absolute bottom-full mb-2 right-0 z-20 flex flex-wrap gap-1 rounded-2xl border border-gray-100 bg-white p-2 shadow-xl w-52">
                          {EMOJIS.map((emoji) => (
                            <button
                              type="button"
                              key={emoji}
                              onClick={() => {
                                setCommentText((prev) => prev + emoji);
                                setShowEmojiPicker(false);
                              }}
                              className="h-8 w-8 rounded-lg text-lg hover:bg-blue-50 flex items-center justify-center transition-transform hover:scale-125"
                            >
                              {emoji}
                            </button>
                          ))}
                        </div>
                      )}
                    </div>
                  </div>
                  <button
                    type="submit"
                    disabled={submittingComment || !commentText.trim()}
                    className="flex items-center gap-2 rounded-xl bg-blue-600 px-6 py-2 text-sm font-bold text-white transition-colors hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed"
                  >
                    {submittingComment ? (
                      <>
                        <Loader2 className="h-4 w-4 animate-spin" />
                        در حال ارسال...
                      </>
                    ) : (
                      <>
                        <Send className="h-4 w-4" />
                        ارسال نظر
                      </>
                    )}
                  </button>
                </div>
              </div>
            </div>
          </form>

          {/* Comments List */}
          {commentsLoading ? (
            <div className="space-y-4">
              <Skeleton className="h-28 w-full rounded-3xl" />
              <Skeleton className="h-28 w-full rounded-3xl" />
            </div>
          ) : comments.length === 0 ? (
            <div className="rounded-3xl border border-gray-100 bg-white p-12 text-center shadow-sm">
              <MessageSquare className="mx-auto h-12 w-12 text-gray-300 mb-3" />
              <p className="text-gray-500 font-medium text-base">
                هنوز نظری برای این دوره ثبت نشده است.
              </p>
              <p className="text-xs text-gray-400 mt-1">
                اولین نفری باشید که تجربه یا سوال خود را به اشتراک می‌گذارد!
              </p>
            </div>
          ) : (
            <div className="space-y-6">
              {comments.slice(0, visibleCommentsCount).map((comment) => {
                const badge = getRoleBadge(comment.user?.role);
                const reactionState = reactions[comment.id] || {
                  likes: 0,
                  dislikes: 0,
                  userVote: null,
                };
                const isReplying = replyingToId === comment.id;

                return (
                  <div
                    key={comment.id}
                    className="overflow-hidden rounded-3xl border border-gray-100 bg-white shadow-sm transition-all"
                  >
                    <div className="p-6">
                      <div className="flex items-start gap-4">
                        <div className="h-12 w-12 shrink-0 overflow-hidden rounded-full bg-blue-100 flex items-center justify-center font-bold text-blue-600 text-base">
                          {comment.user?.name ? comment.user.name[0] : "ک"}
                        </div>
                        <div className="flex-1">
                          <div className="mb-2 flex items-center justify-between">
                            <div className="flex items-center gap-3">
                              <span className="text-sm font-bold">
                                {comment.user?.name || "کاربر ناشناس"}
                              </span>
                              <span
                                className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${badge.className}`}
                              >
                                {badge.label}
                              </span>
                            </div>
                            <span className="text-[11px] text-gray-400">
                              {formatCommentDate(comment.createdAt)}
                            </span>
                          </div>

                          {comment.rating && comment.rating > 0 && (
                            <div className="flex text-yellow-400 mb-2">
                              {[...Array(5)].map((_, i) => (
                                <Star
                                  key={i}
                                  className={`h-3.5 w-3.5 ${i < (comment.rating || 0)
                                    ? "fill-yellow-400 text-yellow-400"
                                    : "text-gray-200"
                                    }`}
                                />
                              ))}
                            </div>
                          )}

                          <p className="mb-3 text-right text-sm leading-relaxed text-gray-600 whitespace-pre-line">
                            {comment.content}
                          </p>

                          <div className="flex items-center gap-4">
                            <button
                              onClick={() => handleVote(comment.id, "like")}
                              className={`flex items-center gap-1 text-xs transition-colors ${reactionState.userVote === "like"
                                ? "text-blue-600 font-bold"
                                : "text-gray-400 hover:text-blue-600"
                                }`}
                            >
                              <ThumbsUp className="h-4 w-4" />
                              <span>
                                {reactionState.likes.toLocaleString("fa-IR")}
                              </span>
                            </button>
                            <button
                              onClick={() => handleVote(comment.id, "dislike")}
                              className={`flex items-center gap-1 text-xs transition-colors ${reactionState.userVote === "dislike"
                                ? "text-pink-500 font-bold"
                                : "text-gray-400 hover:text-pink-500"
                                }`}
                            >
                              <ThumbsDown className="h-4 w-4" />
                              <span>
                                {reactionState.dislikes.toLocaleString("fa-IR")}
                              </span>
                            </button>
                            <button
                              onClick={() => {
                                setReplyingToId(isReplying ? null : comment.id);
                                setReplyText("");
                              }}
                              className="flex items-center gap-1 text-xs text-gray-400 transition-colors hover:text-blue-600"
                            >
                              <Reply className="h-4 w-4" />
                              پاسخ
                            </button>
                          </div>

                          {/* Inline Reply Form */}
                          {isReplying && (
                            <div className="mt-4 rounded-2xl border border-blue-100 bg-blue-50/50 p-4">
                              <textarea
                                rows={2}
                                value={replyText}
                                onChange={(e) => setReplyText(e.target.value)}
                                placeholder={`پاسخ به ${comment.user?.name || "کاربر"}...`}
                                className="w-full resize-none rounded-xl border border-gray-200 bg-white p-3 text-right text-xs transition-all focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-200"
                                dir="rtl"
                              />
                              <div className="mt-2 flex items-center justify-between">
                                <div className="relative">
                                  <button
                                    type="button"
                                    onClick={() =>
                                      setShowReplyEmojiPicker((prev) =>
                                        prev === comment.id ? null : comment.id,
                                      )
                                    }
                                    className="rounded-lg p-1.5 text-gray-400 hover:bg-blue-100/50 hover:text-blue-600 focus:outline-none"
                                    title="افزودن ایموجی"
                                  >
                                    <Smile className="h-4 w-4" />
                                  </button>
                                  {showReplyEmojiPicker === comment.id && (
                                    <div className="absolute bottom-full mb-2 right-0 z-20 flex flex-wrap gap-1 rounded-2xl border border-gray-100 bg-white p-2 shadow-xl w-52">
                                      {EMOJIS.map((emoji) => (
                                        <button
                                          type="button"
                                          key={emoji}
                                          onClick={() => {
                                            setReplyText(
                                              (prev) => prev + emoji,
                                            );
                                            setShowReplyEmojiPicker(null);
                                          }}
                                          className="h-8 w-8 rounded-lg text-lg hover:bg-blue-50 flex items-center justify-center transition-transform hover:scale-125"
                                        >
                                          {emoji}
                                        </button>
                                      ))}
                                    </div>
                                  )}
                                </div>
                                <div className="flex items-center gap-2">
                                  <button
                                    type="button"
                                    onClick={() => {
                                      setReplyingToId(null);
                                      setReplyText("");
                                    }}
                                    className="rounded-lg px-3 py-1.5 text-xs text-gray-500 hover:bg-gray-200 transition-colors"
                                  >
                                    انصراف
                                  </button>
                                  <button
                                    type="button"
                                    disabled={
                                      submittingReply || !replyText.trim()
                                    }
                                    onClick={() => handleSendReply(comment.id)}
                                    className="flex items-center gap-1 rounded-lg bg-blue-600 px-4 py-1.5 text-xs font-bold text-white transition-colors hover:bg-blue-700 disabled:opacity-50"
                                  >
                                    {submittingReply ? (
                                      <>
                                        <Loader2 className="h-3 w-3 animate-spin" />
                                        در حال ارسال...
                                      </>
                                    ) : (
                                      "ارسال پاسخ"
                                    )}
                                  </button>
                                </div>
                              </div>
                            </div>
                          )}

                          {/* Nested Replies List */}
                          {comment.replies && comment.replies.length > 0 && (
                            <div className="mt-4 space-y-3 border-r-2 border-blue-100 pr-4">
                              {comment.replies.map((reply) => {
                                const replyBadge = getRoleBadge(
                                  reply.user?.role,
                                );
                                return (
                                  <div
                                    key={reply.id}
                                    className="rounded-2xl bg-gray-50 p-4 text-right"
                                  >
                                    <div className="mb-1 flex items-center justify-between">
                                      <div className="flex items-center gap-2">
                                        <span className="text-xs font-bold text-slate-800">
                                          {reply.user?.name || "پاسخ‌دهنده"}
                                        </span>
                                        <span
                                          className={`rounded-full px-1.5 py-0.5 text-[9px] font-bold ${replyBadge.className}`}
                                        >
                                          {replyBadge.label}
                                        </span>
                                      </div>
                                      <span className="text-[10px] text-gray-400">
                                        {formatCommentDate(reply.createdAt)}
                                      </span>
                                    </div>
                                    <p className="text-xs leading-relaxed text-gray-600 whitespace-pre-line">
                                      {reply.content}
                                    </p>
                                  </div>
                                );
                              })}
                            </div>
                          )}
                        </div>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {/* Show More Comments Button */}
          {comments.length > visibleCommentsCount && (
            <div className="mt-8 text-center">
              <button
                onClick={() => setVisibleCommentsCount((prev) => prev + 5)}
                className="mx-auto flex items-center gap-2 rounded-xl border-2 border-blue-600 bg-white px-8 py-3 font-bold text-blue-600 transition-all hover:bg-blue-600 hover:text-white"
              >
                <ChevronDown className="h-5 w-5" />
                مشاهده نظرات بیشتر (
                {(comments.length - visibleCommentsCount).toLocaleString(
                  "fa-IR",
                )}{" "}
                نظر باقی‌مانده)
              </button>
            </div>
          )}
        </section>

        {/* Free Preview Video Dialog Modal */}
        <Dialog
          open={!!previewModalLesson}
          onOpenChange={(open) => !open && setPreviewModalLesson(null)}
        >
          <DialogContent className="max-w-4xl p-0 overflow-hidden bg-slate-950 border border-white/15 rounded-3xl text-white shadow-2xl sm:max-w-4xl">
            <DialogHeader className="p-4 sm:p-6 pb-3 flex flex-row items-center justify-between border-b border-white/10 text-right space-y-0">
              <div className="flex items-center gap-2.5 min-w-0 pr-2">
                <DialogTitle className="font-bold text-base sm:text-lg text-white truncate">
                  {previewModalLesson?.lesson.title}
                </DialogTitle>
              </div>
              {previewModalLesson?.chapterTitle && (
                <span className="text-xs text-slate-400 font-normal shrink-0 pl-6 hidden sm:inline">
                  سرفصل: {previewModalLesson.chapterTitle}
                </span>
              )}
              <DialogDescription className="sr-only">
                پخش پیش‌نمایش رایگان جلسه {previewModalLesson?.lesson.title}
              </DialogDescription>
            </DialogHeader>

            <div className="p-4 sm:p-6 pt-2 space-y-4">
              {previewModalLesson && (
                <div className="w-full rounded-2xl overflow-hidden shadow-2xl bg-black border border-white/10 aspect-video">
                  <VideoPlayer
                    key={previewModalLesson.lesson.id}
                    src={
                      previewModalLesson.lesson.mediaAsset?.hlsMasterUrl ||
                      previewModalLesson.lesson.videoUrl ||
                      ""
                    }
                    poster={
                      (isValidImageSrc(previewModalLesson.lesson.thumbnailImage)
                        ? previewModalLesson.lesson.thumbnailImage
                        : null) ||
                      (isValidImageSrc(previewModalLesson.lesson.mediaAsset?.thumbnailUrl)
                        ? previewModalLesson.lesson.mediaAsset?.thumbnailUrl
                        : null) ||
                      safeThumbnail
                    }
                    title={previewModalLesson.lesson.title}
                    currentChapterTitle={previewModalLesson.chapterTitle || "پیش‌نمایش رایگان"}
                    resolutions={
                      previewModalLesson.lesson.mediaAsset?.resolutions || []
                    }
                    durationSec={
                      previewModalLesson.lesson.mediaAsset?.durationSec ||
                      (previewModalLesson.lesson.duration
                        ? previewModalLesson.lesson.duration * 60
                        : 0)
                    }
                    autoPlay={true}
                    className="w-full h-full"
                  />
                </div>
              )}

              {previewModalLesson?.lesson.description && (
                <p className="text-xs sm:text-sm text-slate-300 leading-relaxed text-right bg-white/5 p-3.5 rounded-xl border border-white/5">
                  {previewModalLesson.lesson.description}
                </p>
              )}

              <div className="flex flex-col sm:flex-row items-center justify-between gap-4 pt-3 border-t border-white/10">
                <div className="text-right text-xs text-slate-400">
                  این ویدیو بخشی از دوره{" "}
                  <span className="font-bold text-white">{course.title}</span>{" "}
                  است. برای دسترسی به تمامی جلسات، در دوره ثبت‌نام نمایید.
                </div>
                <div className="flex items-center gap-2 w-full sm:w-auto">
                  {(() => {
                    const price = course.price;
                    const discountPrice = course.discountPrice;
                    const discountPercent = course.discountPercent;
                    const hasDiscount =
                      (discountPrice !== undefined && discountPrice !== null && discountPrice > 0 && discountPrice < price) ||
                      (discountPercent !== undefined && discountPercent !== null && discountPercent > 0 && discountPercent < 100);
                    const effectiveFinalPrice = hasDiscount
                      ? (discountPrice && discountPrice > 0 ? discountPrice : Math.round(price * (1 - (discountPercent || 0) / 100)))
                      : price;

                    return (
                      <AddToCartButton
                        item={{
                          id: course.id,
                          productId: course.productId || course.id,
                          slug: course.slug || undefined,
                          title: course.title,
                          price: hasDiscount ? effectiveFinalPrice : course.price,
                          currency: course.currency || "IRR",
                          thumbnail: safeThumbnail,
                          type: "course",
                        }}
                        size="sm"
                        className="w-full sm:w-auto py-2.5 px-6 rounded-xl font-bold bg-[#2b3990] hover:bg-[#1a237e] text-white transition-colors"
                        label="ثبت‌نام کامل در دوره"
                      />
                    );
                  })()}
                </div>
              </div>
            </div>
          </DialogContent>
        </Dialog>
      </div>
    </div>
  );
}
