import type { ReactNode } from "react";

export function Skeleton({ className = "" }: { className?: string }) {
  return (
    <div
      aria-hidden="true"
      className={`animate-pulse rounded-xl bg-beige/70 ${className}`}
    />
  );
}

export function SkeletonRegion({
  label,
  className = "",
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

export function SkeletonKpiCard() {
  return (
    <div
      aria-hidden="true"
      className="rounded-2xl border border-beige-dark/60 bg-white/85 p-5 shadow-soft"
    >
      <div className="flex items-center justify-between gap-2">
        <Skeleton className="h-3 w-1/2" />
        <Skeleton className="h-8 w-8 shrink-0 rounded-xl" />
      </div>
      <Skeleton className="mt-3 h-7 w-2/3" />
      <Skeleton className="mt-2 h-3 w-4/5" />
    </div>
  );
}

export function SkeletonPanel({
  lines = 4,
  className = "",
}: {
  lines?: number;
  className?: string;
}) {
  return (
    <div
      aria-hidden="true"
      className={`rounded-2xl border border-beige-dark/70 bg-white/85 p-5 shadow-soft ${className}`}
    >
      <div className="flex items-center justify-between gap-3">
        <Skeleton className="h-5 w-1/3" />
        <Skeleton className="h-6 w-24 rounded-full" />
      </div>
      <div className="mt-4 grid grid-cols-2 gap-3">
        {Array.from({ length: lines }).map((_, idx) => (
          <div key={idx} className="space-y-2 rounded-xl border border-beige-dark/50 bg-cream/70 p-3">
            <Skeleton className="h-3 w-1/2" />
            <Skeleton className="h-4 w-3/4" />
          </div>
        ))}
      </div>
    </div>
  );
}

export function SkeletonTable({
  rows = 6,
  columns = 4,
  className = "",
}: {
  rows?: number;
  columns?: number;
  className?: string;
}) {
  return (
    <div
      aria-hidden="true"
      className={`overflow-hidden rounded-2xl border border-beige-dark/70 bg-white/85 shadow-soft ${className}`}
    >
      <div className="flex gap-4 border-b border-beige-dark/60 bg-cream/70 px-5 py-3.5">
        {Array.from({ length: columns }).map((_, idx) => (
          <Skeleton key={idx} className="h-3 flex-1" />
        ))}
      </div>
      <div className="divide-y divide-beige-dark/40">
        {Array.from({ length: rows }).map((_, row) => (
          <div key={row} className="flex items-center gap-4 px-5 py-4">
            {Array.from({ length: columns }).map((_, col) => (
              <Skeleton
                key={col}
                className={`h-3.5 flex-1 ${col === 0 ? "w-1/4 flex-none" : ""}`}
              />
            ))}
          </div>
        ))}
      </div>
    </div>
  );
}
