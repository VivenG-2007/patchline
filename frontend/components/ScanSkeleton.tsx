'use client';

export default function ScanSkeleton() {
  return (
    <div className="w-full max-w-[1000px] mx-auto space-y-6 animate-pulse">
      {/* Pipeline Card Skeleton */}
      <div className="p-gutter-lg rounded-lg border border-outline bg-surface-container space-y-6">
        <div className="flex items-center justify-between">
          <div className="space-y-2">
            <div className="h-4 w-36 rounded-full bg-surface-container-high skeleton-obsidian" />
            <div className="h-7 w-56 rounded-DEFAULT bg-surface-container-high skeleton-obsidian" />
          </div>
          <div className="h-9 w-20 rounded-DEFAULT bg-surface-container-high skeleton-obsidian" />
        </div>

        {/* 8 Stage Orb Placeholders */}
        <div className="grid grid-cols-4 lg:grid-cols-8 gap-gutter-md">
          {[1, 2, 3, 4, 5, 6, 7, 8].map((s) => (
            <div key={s} className="flex flex-col items-center gap-2">
              <div className="w-16 h-16 rounded-full bg-surface-container-high border border-outline skeleton-obsidian" />
              <div className="h-3 w-14 rounded-sm bg-surface-container-high skeleton-obsidian" />
            </div>
          ))}
        </div>

        {/* Log Box Skeleton */}
        <div className="h-32 w-full rounded-DEFAULT bg-surface border border-outline" />
      </div>

      {/* Finding Card Skeletons */}
      <div className="space-y-3">
        <div className="h-5 w-40 rounded-sm bg-surface-container skeleton-obsidian" />
        {[1, 2, 3].map((f) => (
          <div key={f} className="p-5 rounded-lg border border-outline bg-surface-container space-y-3">
            <div className="flex items-center gap-2">
              <div className="h-6 w-20 rounded-sm bg-surface-container-high skeleton-obsidian" />
              <div className="h-5 w-64 rounded-sm bg-surface-container-high skeleton-obsidian" />
            </div>
            <div className="h-4 w-full rounded-sm bg-surface-container-high skeleton-obsidian" />
            <div className="h-4 w-3/4 rounded-sm bg-surface-container-high skeleton-obsidian" />
          </div>
        ))}
      </div>
    </div>
  );
}
