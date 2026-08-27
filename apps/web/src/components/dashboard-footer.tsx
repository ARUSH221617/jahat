import Link from "next/link";

export function DashboardFooter() {
  return (
    <footer
      className="mt-12 pt-6 pb-6 border-t border-slate-100/60 text-slate-400 text-xs font-bold text-center sm:text-right w-full"
      dir="rtl"
    >
      <div className="container mx-auto px-4 sm:px-6 lg:px-8 relative flex flex-col sm:flex-row items-center justify-between gap-4">
        <p>
          ©{" "}
          {new Date()
            .getFullYear()
            .toLocaleString("fa-IR", { useGrouping: false })}{" "}
          مؤسسه آموزشی جهت. تمامی حقوق محفوظ است.
        </p>
        <div className="flex items-center gap-2">
          <Link
            href="/terms"
            className="hover:text-[#219ebc] transition-colors"
          >
            قوانین و مقررات
          </Link>
          <span className="text-slate-200 hidden sm:inline">•</span>
          <Link
            href="/support"
            className="hover:text-[#219ebc] transition-colors"
          >
            پشتیبانی
          </Link>
          <span className="text-slate-200 hidden sm:inline">•</span>
          <Link href="/" className="hover:text-[#219ebc] transition-colors">
            صفحه اصلی
          </Link>
        </div>
      </div>
    </footer>
  );
}
