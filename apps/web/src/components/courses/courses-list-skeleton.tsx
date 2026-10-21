import { Skeleton } from "@/components/ui/skeleton";

export function CoursesListSkeleton() {
  return (
    <div className="min-h-screen pb-20" dir="rtl">
      {/* ── Hero Banner Skeleton ── */}
      <div className="relative pt-28 overflow-hidden bg-linear-to-l from-primary via-primary/80 to-primary/60 text-white">
        <div className="relative container mx-auto px-4 py-16 text-center space-y-5">
          <div className="inline-flex items-center justify-center">
            <Skeleton className="h-7 w-44 rounded-full bg-white/20" />
          </div>
          <div className="flex justify-center">
            <Skeleton className="h-10 sm:h-12 w-72 rounded-2xl bg-white/25" />
          </div>
          <div className="flex justify-center">
            <Skeleton className="h-5 w-96 max-w-full rounded-xl bg-white/20" />
          </div>

          {/* Search bar skeleton */}
          <div className="max-w-lg mx-auto mt-2">
            <Skeleton className="h-12 w-full rounded-2xl bg-white/20" />
          </div>
        </div>
      </div>

      {/* ── Main Content Skeleton ── */}
      <div className="container mx-auto px-4 mt-10">
        <div className="grid lg:grid-cols-4 gap-8">
          {/* ── Sidebar Skeleton ── */}
          <aside className="space-y-5 lg:col-span-1">
            {/* Type filter */}
            <div className="bg-white rounded-2xl border border-slate-100 shadow-sm p-4 space-y-3">
              <Skeleton className="h-5 w-24 rounded-lg" />
              <div className="space-y-2 pt-1">
                {[1, 2, 3, 4, 5].map((i) => (
                  <Skeleton key={i} className="h-8 w-full rounded-xl" />
                ))}
              </div>
            </div>

            {/* Category filter */}
            <div className="bg-white rounded-2xl border border-slate-100 shadow-sm p-4 space-y-3">
              <Skeleton className="h-5 w-28 rounded-lg" />
              <div className="space-y-2 pt-1">
                {[1, 2, 3, 4].map((i) => (
                  <Skeleton key={i} className="h-8 w-full rounded-xl" />
                ))}
              </div>
            </div>

            {/* Grade filter */}
            <div className="bg-white rounded-2xl border border-slate-100 shadow-sm p-4 space-y-3">
              <Skeleton className="h-5 w-28 rounded-lg" />
              <div className="space-y-2 pt-1">
                {[1, 2, 3, 4].map((i) => (
                  <Skeleton key={i} className="h-8 w-full rounded-xl" />
                ))}
              </div>
            </div>
          </aside>

          {/* ── Courses Grid Skeleton ── */}
          <div className="lg:col-span-3">
            {/* Header info skeleton */}
            <div className="flex items-center justify-between mb-5">
              <Skeleton className="h-5 w-28 rounded-md" />
              <Skeleton className="h-5 w-20 rounded-md" />
            </div>

            {/* Grid of cards */}
            <div className="grid sm:grid-cols-2 xl:grid-cols-3 gap-5">
              {[1, 2, 3, 4, 5, 6].map((i) => (
                <div
                  key={i}
                  className="flex flex-col bg-white rounded-3xl border border-slate-100 shadow-sm overflow-hidden"
                >
                  <Skeleton className="aspect-video w-full rounded-none" />
                  <div className="p-5 flex-1 flex flex-col justify-between space-y-4">
                    <div className="space-y-2.5">
                      <Skeleton className="h-4 w-20 rounded-full" />
                      <Skeleton className="h-5 w-full rounded-lg" />
                      <Skeleton className="h-4 w-4/5 rounded-lg" />
                    </div>
                    <div className="pt-3 border-t border-slate-50 flex items-center justify-between">
                      <Skeleton className="h-4 w-16 rounded-md" />
                      <Skeleton className="h-6 w-24 rounded-lg" />
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

