export default function PublicLoading() {
  return (
    <div className="space-y-6 pb-10 animate-pulse" aria-busy="true" aria-label="Memuat halaman">
      <div className="af-card h-40 bg-slate-100/80" />
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {Array.from({ length: 6 }).map((_, idx) => (
          <div key={idx} className="af-card h-52 bg-slate-100/80" />
        ))}
      </div>
    </div>
  );
}

