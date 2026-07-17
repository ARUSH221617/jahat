"use client";

import { useState } from "react";
import { Award, ArrowRight, Printer, Download, ExternalLink } from "lucide-react";
import { Button } from "@/components/ui/button";

interface Cert {
  id: string;
  courseTitle: string;
  date: string;
  grade: string;
  code: string;
}

export default function CertificatesClient({
  certificates,
  userName,
}: {
  certificates: Cert[];
  userName: string;
}) {
  const [selectedCertificate, setSelectedCertificate] = useState<Cert | null>(null);

  return (
    <div className="space-y-6 animate-fade-in">
      {selectedCertificate ? (
        /* ─── Visual Certificate Display ─── */
        <div className="bg-white rounded-3xl border border-slate-100 p-6 shadow-sm space-y-6">
          <button onClick={() => setSelectedCertificate(null)} className="flex items-center gap-1 text-xs text-[#219ebc] font-bold hover:underline decoration-accent decoration-2 underline-offset-4">
            <ArrowRight className="w-3.5 h-3.5 rotate-180" />
            بازگشت به لیست گواهی‌نامه‌ها
          </button>
          
          {/* Visual Certificate Frame */}
          <div className="relative border-8 border-double border-slate-300 p-8 sm:p-12 text-center bg-radial-gradient from-white to-slate-50 max-w-2xl mx-auto rounded-xl shadow-md overflow-hidden">
            {/* Institutional Header */}
            <div className="space-y-1 mb-6 sm:mb-8">
              <h4 className="font-black text-xl sm:text-2xl text-[#004e75] tracking-wide">مؤسسه آموزشی جهت</h4>
              <p className="text-[10px] text-slate-400 font-bold uppercase tracking-wider">Jahat Educational Institute</p>
              <div className="h-0.5 w-32 bg-linear-to-l from-[#219ebc] to-[#004e75] mx-auto rounded-full mt-2" />
            </div>

            {/* Certificate Text */}
            <div className="space-y-4">
              <p className="text-xs text-slate-400 font-bold">گواهی‌نامه رسمی پایان دوره آموزشی</p>
              <p className="text-sm text-slate-600 font-bold">بدینوسیله گواهی می‌شود که دانش‌آموز گرامی</p>
              <h3 className="font-extrabold text-lg sm:text-2xl text-[#219ebc] tracking-wide">{userName}</h3>
              <p className="text-xs text-slate-600 leading-relaxed max-w-lg mx-auto">
                دوره آموزشی تخصصی و کارگاهی <span className="font-bold text-[#004e75]">«{selectedCertificate.courseTitle}»</span> را با موفقیت سپری نموده و ارزیابی نهایی دوره را با رتبه <span className="font-bold text-[#004e75]">{selectedCertificate.grade}</span> به پایان رسانده است.
              </p>
            </div>

            {/* Signatures & Badges */}
            <div className="mt-8 sm:mt-12 flex justify-between items-end">
              <div className="text-right text-[10px] text-slate-400 font-bold space-y-1">
                <p>تاریخ صدور: {selectedCertificate.date}</p>
                <p>شناسه گواهی: {selectedCertificate.code}</p>
              </div>
              <div className="w-16 h-16 sm:w-20 sm:h-20 rounded-full border border-slate-200 bg-white flex items-center justify-center shadow-inner relative">
                <Award className="h-8 w-8 sm:h-10 sm:w-10 text-[#219ebc]" />
                <span className="absolute text-[8px] font-bold text-slate-400 bottom-1">JAHAT</span>
              </div>
              <div className="text-left text-[10px] text-slate-400 font-bold space-y-1">
                <p className="font-extrabold text-[#004e75]">مهر و امضای ریاست</p>
                <div className="w-16 h-8 border border-slate-100 rounded bg-slate-50/50 flex items-center justify-center">
                  <span className="font-serif italic text-slate-300">مهر مؤسسه</span>
                </div>
              </div>
            </div>
          </div>

          <div className="flex justify-center gap-3">
            <Button onClick={() => window.print()} variant="outline" className="border-2 border-slate-200 font-bold text-xs rounded-xl px-5">
              <Printer className="w-4 h-4 me-1.5" />
              چاپ مستقیم گواهی
            </Button>
            <Button className="bg-[#219ebc] hover:bg-[#1a8da9] text-white font-bold text-xs rounded-xl px-5">
              <Download className="w-4 h-4 me-1.5" />
              دانلود نسخه PDF
            </Button>
          </div>
        </div>
      ) : (
        /* ─── Certificates List ─── */
        <div className="bg-white rounded-3xl border border-slate-100 p-6 shadow-sm space-y-6">
          <div className="pb-3 border-b border-slate-100">
            <h3 className="font-extrabold text-[#004e75] text-base sm:text-lg">گواهی‌نامه‌ها و مدارک من</h3>
          </div>
          {certificates.length > 0 ? (
            <div className="space-y-4">
              {certificates.map((cert) => (
                <div key={cert.id} className="p-4 rounded-2xl border border-slate-100 hover:border-[#219ebc]/40 transition-all flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                  <div className="flex items-center gap-4">
                    <div className="w-12 h-12 rounded-xl bg-violet-50 flex items-center justify-center shrink-0">
                      <Award className="h-6 w-6 text-violet-600" />
                    </div>
                    <div>
                      <h4 className="font-extrabold text-sm text-[#004e75]">{cert.courseTitle}</h4>
                      <p className="text-[11px] text-slate-400 font-bold mt-1">شناسه: {cert.code} • تاریخ: {cert.date}</p>
                    </div>
                  </div>
                  <Button onClick={() => setSelectedCertificate(cert)} size="sm" className="bg-[#219ebc] hover:bg-[#1a8da9] text-white font-bold rounded-xl text-xs px-4">
                    <ExternalLink className="w-4 h-4 me-1.5" />
                    مشاهده گواهی
                  </Button>
                </div>
              ))}
            </div>
          ) : (
            <div className="text-center py-12 space-y-4">
              <Award className="h-16 w-16 text-slate-200 mx-auto" />
              <h4 className="font-extrabold text-[#004e75] text-base">هنوز گواهی دریافت نکرده‌اید</h4>
              <p className="text-xs text-slate-400 font-medium max-w-xs mx-auto leading-relaxed">
                پس از تکمیل موفقیت‌آمیز دوره‌ها و شرکت در ارزشیابی نهایی، گواهی رسمی شما در این قسمت صادر می‌شود.
              </p>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
