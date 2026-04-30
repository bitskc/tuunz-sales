import React from 'react';

export function SkeletonCard() {
  return (
    <div role="status" aria-label="Loading" className="bg-white rounded-xl border border-zinc-200 overflow-hidden animate-pulse">
      <span className="sr-only">Loading…</span>
      <div className="w-full aspect-video bg-zinc-200" />
      <div className="p-6 space-y-3">
        <div className="h-6 bg-zinc-200 rounded w-3/4" />
        <div className="h-4 bg-zinc-200 rounded w-full" />
        <div className="h-4 bg-zinc-200 rounded w-5/6" />
        <div className="space-y-2 pt-2">
          <div className="h-4 bg-zinc-200 rounded w-2/3" />
          <div className="h-4 bg-zinc-200 rounded w-1/2" />
        </div>
      </div>
    </div>
  );
}

export function SkeletonTable() {
  return (
    <div role="status" aria-label="Loading" className="bg-white rounded-lg border border-zinc-200 overflow-hidden">
      <span className="sr-only">Loading…</span>
      <div className="animate-pulse">
        <div className="h-12 bg-zinc-100 border-b border-zinc-200" />
        {[...Array(5)].map((_, i) => (
          <div key={i} className="h-16 border-b border-zinc-200 px-4 flex items-center gap-4">
            <div className="h-4 bg-zinc-200 rounded flex-1" />
            <div className="h-4 bg-zinc-200 rounded w-32" />
            <div className="h-4 bg-zinc-200 rounded w-24" />
          </div>
        ))}
      </div>
    </div>
  );
}

export function SkeletonList() {
  return (
    <div role="status" aria-label="Loading" className="space-y-4">
      <span className="sr-only">Loading…</span>
      {[...Array(3)].map((_, i) => (
        <div key={i} className="bg-white rounded-lg border border-zinc-200 p-4 animate-pulse">
          <div className="flex gap-4">
            <div className="w-24 h-24 bg-zinc-200 rounded flex-shrink-0" />
            <div className="flex-1 space-y-2">
              <div className="h-5 bg-zinc-200 rounded w-3/4" />
              <div className="h-4 bg-zinc-200 rounded w-full" />
              <div className="h-4 bg-zinc-200 rounded w-5/6" />
            </div>
          </div>
        </div>
      ))}
    </div>
  );
}
