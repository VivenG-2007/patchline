'use client';

function Skel({ w = 'w-full', h = 'h-4', className = '' }) {
  return <div className={`skeleton-obsidian rounded-DEFAULT ${w} ${h} ${className}`} />;
}

export default function DashboardSkeleton() {
  return (
    <div className="flex flex-col gap-gutter-lg">
      {/* KPI row */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-gutter-md">
        {[1, 2, 3, 4].map((i) => (
          <div
            key={i}
            className="p-gutter-lg rounded-lg bg-surface-container border border-outline flex flex-col gap-gutter-md"
          >
            <div className="flex items-center justify-between">
              <Skel w="w-24" h="h-3" />
              <div className="w-9 h-9 rounded-full skeleton-obsidian" />
            </div>
            <Skel w="w-20" h="h-8" />
            <Skel w="w-32" h="h-3" />
          </div>
        ))}
      </div>

      {/* Hero chart + donut */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-gutter-md">
        <div className="lg:col-span-2 p-gutter-lg rounded-lg bg-surface-container border border-outline flex flex-col gap-gutter-md">
          <div className="flex items-center justify-between">
            <Skel w="w-40" h="h-4" />
            <Skel w="w-28" h="h-7" />
          </div>
          <Skel h="h-56" />
        </div>
        <div className="p-gutter-lg rounded-lg bg-surface-container border border-outline flex flex-col gap-gutter-md">
          <Skel w="w-36" h="h-4" />
          <div className="flex items-center justify-center h-44">
            <div className="w-32 h-32 rounded-full skeleton-obsidian border-8 border-surface-container-high" />
          </div>
          <div className="grid grid-cols-2 gap-gutter-sm">
            {[1, 2, 3, 4].map((i) => (
              <Skel key={i} h="h-8" />
            ))}
          </div>
        </div>
      </div>

      {/* Heatmap + AI engine */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-gutter-md">
        {[1, 2].map((i) => (
          <div
            key={i}
            className="p-gutter-lg rounded-lg bg-surface-container border border-outline flex flex-col gap-gutter-md"
          >
            <Skel w="w-40" h="h-4" />
            <Skel h="h-40" />
          </div>
        ))}
      </div>

      {/* Repos at risk + Radar */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-gutter-md">
        {[1, 2].map((i) => (
          <div
            key={i}
            className="p-gutter-lg rounded-lg bg-surface-container border border-outline flex flex-col gap-gutter-md"
          >
            <Skel w="w-36" h="h-4" />
            {[1, 2, 3].map((j) => (
              <div key={j} className="flex flex-col gap-1.5">
                <Skel w="w-32" h="h-3" />
                <Skel h="h-2.5" />
              </div>
            ))}
          </div>
        ))}
      </div>

      {/* Table */}
      <div className="rounded-lg bg-surface-container border border-outline overflow-hidden">
        <div className="p-gutter-md flex flex-wrap gap-gutter-sm border-b border-outline">
          <div className="flex-1 min-w-[200px]">
            <Skel h="h-9" />
          </div>
          <Skel w="w-28" h="h-9" />
          <Skel w="w-28" h="h-9" />
        </div>
        <div>
          {[1, 2, 3, 4, 5].map((row) => (
            <div
              key={row}
              className="px-gutter-lg py-gutter-md flex items-center justify-between gap-gutter-md border-b border-outline-variant last:border-b-0"
            >
              <div className="flex flex-col gap-1.5 flex-1">
                <Skel w="w-48" h="h-3.5" />
                <Skel w="w-28" h="h-2.5" />
              </div>
              <Skel w="w-16" h="h-5" />
              <Skel w="w-20" h="h-5" />
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
