import React from 'react';

/**
 * Page-Matched Shimmer Skeleton Screens (Replaces circular spinners for instant perceived speed)
 */
export const ViewSkeleton = ({ view = 'dashboard' }) => {
  if (view === 'dashboard') {
    return (
      <div className="space-y-4 max-w-7xl mx-auto animate-pulse select-none" aria-hidden="true">
        <div className="flex justify-between items-center gap-2">
          <div className="h-9 w-64 rounded-2xl bg-slate-900 border border-slate-800/80" />
          <div className="h-6 w-24 rounded-full bg-slate-900" />
        </div>

        {/* 2x2 Mobile / 4-col Desktop KPI Skeleton */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
          {[1, 2, 3, 4].map((i) => (
            <div key={i} className="h-32 rounded-2xl bg-[#0d1527] border border-slate-800/70 p-4 flex flex-col justify-between">
              <div className="h-3 w-20 rounded bg-slate-800" />
              <div className="h-7 w-28 rounded-lg bg-slate-800/90" />
              <div className="h-2.5 w-full rounded bg-slate-900" />
            </div>
          ))}
        </div>

        <div className="h-48 rounded-2xl bg-[#0b1120] border border-slate-800/70" />

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
          <div className="lg:col-span-2 h-64 rounded-2xl bg-[#0b1120] border border-slate-800/70" />
          <div className="h-64 rounded-2xl bg-[#0b1120] border border-slate-800/70" />
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-4 animate-pulse select-none" aria-hidden="true">
      <div className="flex justify-between items-center gap-2">
        <div className="h-9 w-56 rounded-xl bg-slate-900 border border-slate-800" />
        <div className="h-9 w-44 rounded-xl bg-slate-900 border border-slate-800" />
      </div>
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
        {[1, 2, 3, 4, 5, 6].map((i) => (
          <div key={i} className="h-44 rounded-2xl bg-[#0b1120] border border-slate-800/70 p-4 flex flex-col justify-between">
            <div className="flex justify-between">
              <div className="h-4 w-28 rounded bg-slate-800" />
              <div className="h-4 w-14 rounded-full bg-slate-800" />
            </div>
            <div className="h-12 w-full rounded-xl bg-slate-900" />
            <div className="h-8 w-full rounded-xl bg-slate-800/60" />
          </div>
        ))}
      </div>
    </div>
  );
};
