export default function AdminLoading() {
  return (
    <div className="space-y-6 animate-pulse" aria-busy="true" aria-label="Memuat panel admin">
      <div className="space-y-2">
        <div className="h-7 w-72 rounded-xl bg-slate-200/80" />
        <div className="h-4 w-96 max-w-full rounded-lg bg-slate-200/60" />
      </div>
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
        {Array.from({ length: 6 }).map((_, idx) => (
          <div key={idx} className="af-card h-24 bg-slate-100/80" />
        ))}
      </div>
      <div className="af-card h-72 bg-slate-100/80" />
    </div>
  );
}

