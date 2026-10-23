import { SparklesIcon } from "@/components/agent/icons";
import { Skeleton } from "@/components/agent/ui/skeleton";

export function ChatSkeleton() {
  return (
    <div
      className="flex h-dvh min-w-0 flex-col bg-background"
      data-testid="chat-loading-skeleton"
      dir="rtl"
    >
      {/* Header skeleton */}
      <header className="sticky top-0 z-10 flex items-center justify-between border-b border-border/40 bg-background/80 px-3 py-2 backdrop-blur-xs md:px-4">
        <div className="flex items-center gap-2">
          <Skeleton className="size-8 rounded-lg" />
          <Skeleton className="h-8 w-24 rounded-lg hidden sm:block" />
        </div>
        <div className="flex items-center gap-2">
          <Skeleton className="h-8 w-28 rounded-lg" />
          <Skeleton className="size-8 rounded-full" />
        </div>
      </header>

      {/* Main chat area skeleton */}
      <div className="flex-1 overflow-hidden px-3 py-6 md:px-4">
        <div className="mx-auto flex max-w-4xl flex-col gap-6">
          {/* Agent thinking / loading skeleton state */}
          <div className="flex items-start gap-3">
            <div className="-mt-1 flex size-8 shrink-0 items-center justify-center rounded-full bg-background ring-1 ring-border shadow-xs">
              <div className="animate-pulse text-primary">
                <SparklesIcon size={14} />
              </div>
            </div>
            <div className="flex w-full flex-col gap-3">
              <div className="flex items-center gap-2">
                <span className="text-xs font-medium text-muted-foreground animate-pulse">
                  جهت‌یار در حال آماده‌سازی و تفکر است...
                </span>
              </div>
              <div className="flex flex-col gap-2 max-w-md">
                <Skeleton className="h-3 w-3/4 rounded-full" />
                <Skeleton className="h-3 w-1/2 rounded-full" />
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Bottom input bar skeleton */}
      <div className="sticky bottom-0 z-1 mx-auto flex w-full max-w-4xl gap-2 border-t-0 bg-background px-2 pb-3 md:px-4 md:pb-4">
        <div className="w-full rounded-xl border border-border bg-background p-3 shadow-xs">
          <Skeleton className="h-10 w-full rounded-md bg-muted/40" />
          <div className="mt-2.5 flex items-center justify-between pt-1">
            <div className="flex items-center gap-1.5">
              <Skeleton className="size-7 rounded-lg" />
              <Skeleton className="h-7 w-24 rounded-lg hidden sm:block" />
            </div>
            <Skeleton className="size-8 rounded-full" />
          </div>
        </div>
      </div>
    </div>
  );
}
