import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

interface SkeletonProps {
  className?: string;
}

export function Skeleton({ className }: SkeletonProps) {
  return (
    <div
      aria-hidden="true"
      className={cn(
        "animate-pulse rounded-xl bg-beige/70",
        className
      )}
    />
  );
}

export function SkeletonRegion({
  label,
  className,
  children,
}: {
  label: string;
  className?: string;
  children: ReactNode;
}) {
  return (
    <div role="status" aria-label={label} aria-busy="true" className={className}>
      {children}
    </div>
  );
}

export function SkeletonCard({
  lines = 3,
  className,
}: {
  lines?: number;
  className?: string;
}) {
  return (
    <div
      aria-hidden="true"
      className={cn(
        "space-y-3 rounded-2xl border border-beige-dark/60 bg-white/60 p-6 shadow-soft",
        className
      )}
    >
      <Skeleton className="h-5 w-1/3" />
      {Array.from({ length: lines }).map((_, idx) => (
        <Skeleton
          key={idx}
          className={cn("h-3.5", idx === lines - 1 ? "w-2/3" : "w-full")}
        />
      ))}
    </div>
  );
}

export function SkeletonStatCard({ className }: { className?: string }) {
  return (
    <div
      aria-hidden="true"
      className={cn(
        "min-w-0 rounded-2xl border border-beige-dark/60 bg-white/60 p-4 shadow-soft sm:p-5",
        className
      )}
    >
      <div className="flex items-start justify-between gap-3">
        <div className="w-full space-y-2">
          <Skeleton className="h-3 w-1/2" />
          <Skeleton className="h-7 w-2/3" />
        </div>
        <Skeleton className="h-10 w-10 shrink-0 rounded-xl" />
      </div>
    </div>
  );
}

export function SkeletonGroupCard({ className }: { className?: string }) {
  return (
    <div
      aria-hidden="true"
      className={cn(
        "flex h-full min-w-0 flex-col rounded-2xl border border-beige-dark/60 bg-white/60 p-5 shadow-soft sm:p-6",
        className
      )}
    >
      <div className="flex items-start gap-4">
        <Skeleton className="h-12 w-12 shrink-0 rounded-2xl" />
        <div className="w-full space-y-2">
          <Skeleton className="h-5 w-2/3" />
          <Skeleton className="h-3.5 w-full" />
          <Skeleton className="h-3.5 w-4/5" />
        </div>
      </div>
      <div className="mt-4 flex gap-2">
        <Skeleton className="h-6 w-24 rounded-full" />
        <Skeleton className="h-6 w-20 rounded-full" />
      </div>
      <div className="mt-5 grid grid-cols-2 gap-3">
        <Skeleton className="h-4 w-full" />
        <Skeleton className="h-4 w-full" />
        <Skeleton className="h-4 w-full" />
        <Skeleton className="h-4 w-full" />
      </div>
    </div>
  );
}

export function SkeletonTable({
  rows = 5,
  columns = 4,
  className,
}: {
  rows?: number;
  columns?: number;
  className?: string;
}) {
  return (
    <div
      aria-hidden="true"
      className={cn(
        "overflow-hidden rounded-2xl border border-beige-dark/60 bg-white/60 shadow-soft",
        className
      )}
    >
      <div className="flex gap-4 border-b border-beige-dark/60 bg-beige/30 px-4 py-3.5">
        {Array.from({ length: columns }).map((_, idx) => (
          <Skeleton key={idx} className="h-3 flex-1" />
        ))}
      </div>
      <div className="divide-y divide-beige-dark/40">
        {Array.from({ length: rows }).map((_, row) => (
          <div key={row} className="flex items-center gap-4 px-4 py-4">
            {Array.from({ length: columns }).map((_, col) => (
              <Skeleton
                key={col}
                className={cn(
                  "h-3.5 flex-1",
                  col === 0 && "w-1/4 flex-none"
                )}
              />
            ))}
          </div>
        ))}
      </div>
    </div>
  );
}

export function SkeletonListRow({
  lines = 2,
  className,
}: {
  lines?: number;
  className?: string;
}) {
  return (
    <div
      aria-hidden="true"
      className={cn(
        "flex items-start gap-3 rounded-2xl border border-beige-dark/60 bg-white/60 p-5 shadow-soft",
        className
      )}
    >
      <Skeleton className="h-10 w-10 shrink-0 rounded-xl" />
      <div className="w-full space-y-2">
        <Skeleton className="h-4 w-1/3" />
        {Array.from({ length: lines }).map((_, idx) => (
          <Skeleton
            key={idx}
            className={cn("h-3.5", idx === lines - 1 ? "w-2/3" : "w-full")}
          />
        ))}
      </div>
    </div>
  );
}
