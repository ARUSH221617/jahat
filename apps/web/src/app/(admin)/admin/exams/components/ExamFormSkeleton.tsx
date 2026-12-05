import { Skeleton } from "@/components/ui/admin/skeleton";

/**
 * Loading skeleton for the exam builder, shaped like the form it
 * stands in for: header, two form sections and the balance rail.
 */
export function ExamFormSkeleton() {
  return (
    <div className="mx-auto max-w-7xl space-y-8" aria-hidden="true">
      {/* Header */}
      <div className="space-y-4">
        <Skeleton className="h-4 w-44 rounded-[8px]" />
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <Skeleton className="size-12 rounded-[18px]" />
            <Skeleton className="h-8 w-56 rounded-[10px]" />
          </div>
          <div className="hidden gap-3 lg:flex">
            <Skeleton className="h-10 w-24 rounded-[24px]" />
            <Skeleton className="h-10 w-32 rounded-[24px]" />
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,1fr)_20rem]">
        {/* Sections column */}
        <div className="min-w-0 space-y-6">
          {[0, 1].map((section) => (
            <div
              key={section}
              className="rounded-[28px] border border-border/70 bg-card p-5 sm:p-7 shadow-xs"
            >
              <div className="flex items-start gap-3.5 pb-5">
                <Skeleton className="size-11 rounded-[18px]" />
                <div className="space-y-2 pt-1">
                  <Skeleton className="h-5 w-40 rounded-[8px]" />
                  <Skeleton className="h-3.5 w-72 max-w-full rounded-[8px]" />
                </div>
              </div>
              <div className="space-y-4">
                <Skeleton className="h-11 w-full rounded-[20px]" />
                <Skeleton className="h-11 w-full rounded-[20px]" />
                {section === 1 ? (
                  <>
                    <Skeleton className="h-16 w-full rounded-[22px]" />
                    <Skeleton className="h-16 w-full rounded-[22px]" />
                  </>
                ) : (
                  <Skeleton className="h-11 w-full rounded-[20px]" />
                )}
              </div>
            </div>
          ))}
        </div>

        {/* Balance rail */}
        <div className="rounded-[28px] border border-border/70 bg-card p-5 shadow-xs">
          <Skeleton className="h-5 w-28 rounded-[8px]" />
          <div className="mt-5 space-y-3">
            <Skeleton className="h-3 w-16 rounded-full" />
            <Skeleton className="h-3 w-full rounded-full" />
            <Skeleton className="h-3 w-16 rounded-full" />
            <Skeleton className="h-3 w-full rounded-full" />
          </div>
          <div className="mt-6 space-y-4">
            <Skeleton className="h-11 w-full rounded-[20px]" />
            <Skeleton className="h-11 w-full rounded-[20px]" />
            <Skeleton className="h-11 w-full rounded-[20px]" />
          </div>
        </div>
      </div>
    </div>
  );
}
