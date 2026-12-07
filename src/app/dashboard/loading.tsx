export default function DashboardLoading() {
  return (
    <div className="space-y-6 pb-8 animate-pulse" aria-busy="true" aria-label="Memuat dasbor anggota">
      <div className="h-9 w-60 rounded-xl bg-slate-200/80" />
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        <div className="af-card h-48 bg-slate-100/80 lg:col-span-6" />
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:col-span-6">
          <div className="af-card h-28 bg-slate-100/80" />
          <div className="af-card h-28 bg-slate-100/80" />
          <div className="af-card col-span-2 h-28 bg-slate-100/80 sm:col-span-1" />
        </div>
      </div>
      <div className="af-card h-64 bg-slate-100/80" />
    </div>
  );
}

