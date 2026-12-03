import React from "react";
import { cn } from "@/lib/utils";

export function Skeleton({ className, ...props }) {
  return (
    <div
      aria-hidden="true"
      className={cn("animate-pulse rounded-lg bg-[#EAE5F5]/85", className)}
      {...props}
    />
  );
}

export function StudentDetailSkeleton() {
  return (
    <div className="mt-4 space-y-4" aria-label="Memuat detail data siswa">
      <div className="flex flex-col sm:flex-row sm:items-center gap-4 rounded-xl border border-[#ECE7F6] bg-[#FAF8FE] p-4">
        <Skeleton className="h-20 w-16 shrink-0 rounded-xl" />
        <div className="flex-1 space-y-2.5">
          <div className="flex items-center gap-2">
            <Skeleton className="h-5 w-44" />
            <Skeleton className="h-5 w-24 rounded-full" />
          </div>
          <Skeleton className="h-3.5 w-60" />
          <Skeleton className="h-3.5 w-40" />
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {[0, 1].map((cardIdx) => (
          <div
            key={cardIdx}
            className="rounded-xl border border-[#EEF0F7] p-4 space-y-3 bg-white"
          >
            <Skeleton className="h-3.5 w-32" />
            <div className="space-y-2">
              <Skeleton className="h-3 w-full" />
              <Skeleton className="h-3 w-5/6" />
              <Skeleton className="h-3 w-4/6" />
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
