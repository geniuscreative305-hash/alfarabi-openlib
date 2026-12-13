export default function ReaderLoading() {
  return (
    <div className="flex h-[100dvh] w-full flex-col overflow-hidden bg-[#131926] text-slate-100">
      {/* Toolbar Skeleton */}
      <header className="shrink-0 border-b border-slate-700/70 bg-[#1A2233]/95 px-4 py-3">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="h-8 w-28 animate-pulse rounded-lg bg-slate-800" />
            <div className="space-y-1.5">
              <div className="h-4 w-44 animate-pulse rounded bg-slate-700/80 sm:w-64" />
              <div className="h-2.5 w-32 animate-pulse rounded bg-slate-800" />
            </div>
          </div>
          <div className="flex items-center gap-2">
            <div className="h-8 w-28 animate-pulse rounded-lg bg-slate-800" />
            <div className="hidden h-8 w-24 animate-pulse rounded-lg bg-slate-800 sm:block" />
            <div className="h-8 w-8 animate-pulse rounded-lg bg-slate-800" />
          </div>
        </div>
      </header>

      {/* Book Spread Skeleton */}
      <main className="flex flex-1 items-center justify-center bg-[radial-gradient(ellipse_at_center,_#1E293B_0%,_#111827_70%,_#0B1120_100%)] p-6">
        <div className="flex items-center overflow-hidden rounded-lg border border-white/10 shadow-2xl">
          <div className="h-[62dvh] w-[76vw] max-w-[380px] animate-pulse bg-[#FAF8F4]/95 p-8 sm:w-[340px]">
            <div className="space-y-3">
              <div className="h-4 w-3/4 rounded bg-slate-200" />
              <div className="h-2.5 w-full rounded bg-slate-200/80" />
              <div className="h-2.5 w-11/12 rounded bg-slate-200/80" />
              <div className="h-2.5 w-5/6 rounded bg-slate-200/80" />
              <div className="mt-8 h-36 w-full rounded-xl bg-slate-200/70" />
            </div>
          </div>
          <div className="hidden h-[62dvh] w-[340px] animate-pulse border-l border-slate-300/60 bg-[#FAF8F4]/95 p-8 md:block">
            <div className="space-y-3">
              <div className="h-2.5 w-full rounded bg-slate-200/80" />
              <div className="h-2.5 w-11/12 rounded bg-slate-200/80" />
              <div className="h-2.5 w-4/5 rounded bg-slate-200/80" />
              <div className="h-2.5 w-full rounded bg-slate-200/80" />
              <div className="mt-6 h-2.5 w-5/6 rounded bg-slate-200/80" />
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}

