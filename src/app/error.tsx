"use client";

import Link from "next/link";

export default function GlobalError({
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <div className="flex min-h-[70vh] items-center justify-center px-4">
      <div className="af-card max-w-md p-8 text-center">
        <p className="font-mono text-xs font-bold uppercase tracking-widest text-rose-600">
          Gangguan Layanan
        </p>
        <h1 className="mt-2 font-heading text-xl font-extrabold text-slate-900">
          Gagal Memuat Halaman
        </h1>
        <p className="mt-2 text-sm text-slate-600">
          Terjadi kendala saat menghubungkan ke layanan basis data. Pastikan konfigurasi koneksi
          aktif lalu coba muat ulang.
        </p>
        <div className="mt-6 flex justify-center gap-2.5">
          <button type="button" onClick={reset} className="af-btn-primary">
            Coba Muat Ulang
          </button>
          <Link href="/" className="af-btn-secondary">
            Kembali ke Beranda
          </Link>
        </div>
      </div>
    </div>
  );
}

