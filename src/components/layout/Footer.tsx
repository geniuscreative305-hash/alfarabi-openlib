import { BookOpen, Clock, Mail, MapPin, Phone } from "lucide-react";
import Link from "next/link";

export function Footer() {
  return (
    <footer className="mt-12 border-t border-slate-200 bg-white sm:mt-16">
      <div className="mx-auto max-w-7xl px-4 pb-[calc(5rem+env(safe-area-inset-bottom))] pt-10 sm:px-6 md:pb-12 md:pt-12 lg:px-8">
        <div className="grid grid-cols-1 gap-8 md:grid-cols-4">
          <div className="md:col-span-2">
            <div className="flex items-center gap-2.5">
              <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-brand-deep text-white">
                <BookOpen className="h-5 w-5" aria-hidden="true" />
              </span>
              <div>
                <p className="font-heading text-base font-extrabold text-slate-900">
                  Al Farabi Open Library
                </p>
                <p className="text-xs text-slate-500">
                  Perpustakaan Terbuka & Repositori Pengetahuan Digital
                </p>
              </div>
            </div>
            <p className="mt-4 max-w-md text-sm leading-relaxed text-slate-600">
              Menyediakan akses koleksi tercetak, buku elektronik, jurnal terbuka, serta ruang baca
              dan diskusi bagi mahasiswa, peneliti, dan masyarakat umum.
            </p>
            <div className="mt-4 space-y-1.5 text-xs text-slate-600">
              <p className="flex items-center gap-2">
                <MapPin className="h-4 w-4 text-brand-deep" aria-hidden="true" />
                Jl. Cendekia No. 42, Gedung Perpustakaan Pusat, Jakarta
              </p>
              <p className="flex items-center gap-2">
                <Mail className="h-4 w-4 text-brand-deep" aria-hidden="true" />
                layanan@alfarabi.lib
              </p>
              <p className="flex items-center gap-2">
                <Phone className="h-4 w-4 text-brand-deep" aria-hidden="true" />
                (021) 5082-4190
              </p>
            </div>
          </div>

          <div>
            <h3 className="font-heading text-sm font-bold text-slate-900">Navigasi Portal</h3>
            <ul className="mt-3 space-y-2 text-sm text-slate-600">
              <li>
                <Link href="/catalog" className="hover:text-brand-deep">
                  Katalog Koleksi
                </Link>
              </li>
              <li>
                <Link href="/layanan" className="hover:text-brand-deep">
                  Usulan Bahan Pustaka
                </Link>
              </li>
              <li>
                <Link href="/panduan" className="hover:text-brand-deep">
                  Panduan & Peraturan
                </Link>
              </li>
              <li>
                <Link href="/berita" className="hover:text-brand-deep">
                  Berita & Agenda
                </Link>
              </li>
              <li>
                <Link href="/tentang" className="hover:text-brand-deep">
                  Tentang Perpustakaan
                </Link>
              </li>
            </ul>
          </div>

          <div>
            <h3 className="font-heading text-sm font-bold text-slate-900">Layanan Anggota</h3>
            <ul className="mt-3 space-y-2 text-sm text-slate-600">
              <li>
                <Link href="/dashboard" className="hover:text-brand-deep">
                  Dasbor & Kartu QR
                </Link>
              </li>
              <li>
                <Link href="/dashboard#reservasi" className="hover:text-brand-deep">
                  Reservasi Ruang Diskusi
                </Link>
              </li>
              <li>
                <Link href="/dashboard#pinjaman" className="hover:text-brand-deep">
                  Cek Status Pinjaman & Denda
                </Link>
              </li>
              <li className="flex items-center gap-1.5 pt-2 text-xs text-slate-500">
                <Clock className="h-3.5 w-3.5 text-brand-deep" aria-hidden="true" />
                Zona Waktu Resmi: WIB (Asia/Jakarta)
              </li>
            </ul>
          </div>
        </div>

        <div className="mt-10 flex flex-col items-center justify-between gap-2 border-t border-slate-100 pt-6 text-xs text-slate-500 sm:flex-row">
          <p>&copy; {new Date().getFullYear()} Al Farabi Open Library. Seluruh hak cipta dilindungi.</p>
          <p className="font-mono text-[11px] text-slate-400">
            Open Library &amp; Digital Repository Portal
          </p>
        </div>
      </div>
    </footer>
  );
}

