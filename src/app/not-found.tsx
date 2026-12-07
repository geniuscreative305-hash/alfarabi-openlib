import Link from "next/link";

export default function NotFound() {
  return (
    <div className="flex min-h-[70vh] items-center justify-center px-4">
      <div className="af-card max-w-md p-8 text-center">
        <p className="font-mono text-xs font-bold uppercase tracking-widest text-brand-deep">
          404 &middot; Halaman Tidak Ditemukan
        </p>
        <h1 className="mt-2 font-heading text-2xl font-extrabold text-slate-900">
          Koleksi atau Halaman Tidak Tersedia
        </h1>
        <p className="mt-2 text-sm text-slate-600">
          Tautan yang Anda buka mungkin sudah dipindahkan atau koleksi buku telah diarsipkan.
        </p>
        <div className="mt-6 flex justify-center gap-2.5">
          <Link href="/" className="af-btn-secondary">
            Ke Beranda
          </Link>
          <Link href="/catalog" className="af-btn-primary">
            Buka Katalog
          </Link>
        </div>
      </div>
    </div>
  );
}

