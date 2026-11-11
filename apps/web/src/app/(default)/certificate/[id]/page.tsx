import { db } from "@/lib/db";
import { Metadata } from "next";
import Link from "next/link";
import { CheckCircle2, XCircle, Award, Calendar, Hash, User, BookOpen, ArrowRight } from "lucide-react";
import { Button } from "@/components/ui/button";

export const dynamic = "force-dynamic";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ id: string }>;
}): Promise<Metadata> {
  const { id } = await params;
  return {
    title: `استعلام اصالت گواهی‌نامه | مؤسسه آموزشی جهت`,
    description: `بررسی اصالت و استعلام رسمی گواهی‌نامه آموزشی مؤسسه جهت با شناسه ${id}`,
  };
}

export default async function CertificateVerifyPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const decodedId = decodeURIComponent(id).trim();

  const certificate = await db.certificate.findFirst({
    where: {
      OR: [
        { id: decodedId },
        { certificateNo: decodedId },
        { verificationHash: decodedId },
      ],
    },
    include: {
      user: {
        select: {
          name: true,
        },
      },
      course: {
        include: {
          product: {
            select: {
              title: true,
            },
          },
        },
      },
    },
  });

  return (
    <div dir="rtl" className="min-h-screen pt-32 pb-20 bg-slate-50">
      <div className="container mx-auto px-4 max-w-2xl">
        {certificate ? (
          <div className="bg-white rounded-3xl border border-slate-100 p-8 shadow-sm text-center space-y-6">
            <div className="w-16 h-16 rounded-2xl bg-emerald-50 text-emerald-600 border border-emerald-100 flex items-center justify-center mx-auto shadow-sm">
              <CheckCircle2 className="w-8 h-8" />
            </div>

            <div>
              <span className="text-xs font-bold text-emerald-700 bg-emerald-100/60 px-3 py-1 rounded-full">
                گواهی‌نامه معتبر و تایید شده است
              </span>
              <h1 className="text-xl sm:text-2xl font-black text-[#004e75] mt-3">
                استعلام رسمی اصالت مدرک
              </h1>
              <p className="text-xs text-slate-400 mt-1 font-medium">
                این مدرک در پایگاه داده‌های مرکزی مؤسسه آموزشی جهت ثبت رسمی گردیده است.
              </p>
            </div>

            <div className="border border-slate-100 rounded-2xl p-5 text-right space-y-3 bg-slate-50/50">
              <div className="flex items-center justify-between pb-2 border-b border-slate-200/60">
                <span className="text-xs text-slate-500 font-bold flex items-center gap-1.5">
                  <User className="w-4 h-4 text-[#219ebc]" />
                  نام دانش‌آموز:
                </span>
                <span className="text-sm font-extrabold text-[#004e75]">
                  {certificate.user.name || "دانش‌آموز گرامی"}
                </span>
              </div>

              <div className="flex items-center justify-between pb-2 border-b border-slate-200/60">
                <span className="text-xs text-slate-500 font-bold flex items-center gap-1.5">
                  <BookOpen className="w-4 h-4 text-[#219ebc]" />
                  عنوان دوره آموزشی:
                </span>
                <span className="text-sm font-extrabold text-[#004e75]">
                  {certificate.course.product?.title || "دوره آموزشی جهت"}
                </span>
              </div>

              <div className="flex items-center justify-between pb-2 border-b border-slate-200/60">
                <span className="text-xs text-slate-500 font-bold flex items-center gap-1.5">
                  <Hash className="w-4 h-4 text-[#219ebc]" />
                  شماره گواهی:
                </span>
                <span dir="ltr" className="text-xs font-mono font-bold text-slate-700">
                  {certificate.certificateNo}
                </span>
              </div>

              <div className="flex items-center justify-between pb-2 border-b border-slate-200/60">
                <span className="text-xs text-slate-500 font-bold flex items-center gap-1.5">
                  <Calendar className="w-4 h-4 text-[#219ebc]" />
                  تاریخ صدور:
                </span>
                <span className="text-xs font-bold text-slate-700">
                  {new Date(certificate.issueDate).toLocaleDateString("fa-IR")}
                </span>
              </div>

              <div className="flex items-center justify-between">
                <span className="text-xs text-slate-500 font-bold flex items-center gap-1.5">
                  <Award className="w-4 h-4 text-[#219ebc]" />
                  کد یکتای اصالت (SHA-256):
                </span>
                <span dir="ltr" className="text-[10px] font-mono text-slate-400 truncate max-w-xs">
                  {certificate.verificationHash}
                </span>
              </div>
            </div>

            <Link href="/" className="inline-block pt-2">
              <Button variant="outline" className="rounded-xl text-xs font-bold gap-1.5">
                <ArrowRight className="w-3.5 h-3.5 rotate-180" />
                <span>بازگشت به صفحه اصلی</span>
              </Button>
            </Link>
          </div>
        ) : (
          <div className="bg-white rounded-3xl border border-red-100 p-8 shadow-sm text-center space-y-6">
            <div className="w-16 h-16 rounded-2xl bg-red-50 text-red-500 border border-red-100 flex items-center justify-center mx-auto shadow-sm">
              <XCircle className="w-8 h-8" />
            </div>

            <div>
              <span className="text-xs font-bold text-red-600 bg-red-100/60 px-3 py-1 rounded-full">
                گواهی‌نامه یافت نشد
              </span>
              <h1 className="text-xl sm:text-2xl font-black text-[#004e75] mt-3">
                اطلاعات گواهی نامعتبر است
              </h1>
              <p className="text-xs text-slate-500 mt-2 max-w-md mx-auto leading-relaxed">
                مدرکی با شناسه یا هش ارائه‌شده (<span dir="ltr" className="font-mono text-slate-700">{decodedId}</span>) در سامانه اصالت مؤسسه جهت یافت نشد. لطفاً شناسه را مجدداً بررسی فرمایید.
              </p>
            </div>

            <Link href="/" className="inline-block pt-2">
              <Button className="bg-[#219ebc] hover:bg-[#1a8da9] text-white rounded-xl text-xs font-bold gap-1.5">
                <span>صفحه اصلی مؤسسه جهت</span>
              </Button>
            </Link>
          </div>
        )}
      </div>
    </div>
  );
}
