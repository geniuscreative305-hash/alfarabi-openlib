import { BookOpen, Building2, Globe, ShieldCheck } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { getPortalStats } from "@/lib/queries";

export const metadata: Metadata = {
  title: "Tentang Al Farabi Open Library",
};

export const dynamic = "force-dynamic";

export default async function TentangPage() {
  const stats = await getPortalStats();

  return (
    <div className="space-y-8 pb-8">
      <section className="af-card p-6 sm:p-8">
        <span className="inline-flex rounded-full bg-brand-soft px-3 py-1 text-xs font-bold text-brand-deep">
          Profil Institusi
        </span>
        <h1 className="mt-3 font-heading text-2xl font-extrabold text-slate-900 sm:text-3xl">
          Tentang Al Farabi Open Library
        </h1>
        <p className="mt-3 max-w-3xl text-sm leading-7 text-slate-600">
          Al Farabi Open Library didirikan sebagai perpustakaan terbuka dan repositori digital yang
          menggabungkan koleksi buku cetak akademik, akses e-book terverifikasi, serta ruang belajar
          bersama. Nama Al Farabi diambil dari ilmuwan abad ke-10 penyusun klasifikasi ilmu
          pengetahuan Ihsa al-Ulum, sejalan dengan komitmen kami menata katalog secara tertib
          berbasis sistem klasifikasi DDC.
        </p>

        <div className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-4">
          <div className="rounded-xl border border-slate-200 bg-canvas p-4">
            <p className="text-xs font-semibold text-slate-500">Judul Unik</p>
            <p className="mt-1 font-mono text-2xl font-extrabold text-brand-deep">
              {stats.uniqueTitles.toLocaleString("id-ID")}
            </p>
          </div>
          <div className="rounded-xl border border-slate-200 bg-canvas p-4">
            <p className="text-xs font-semibold text-slate-500">Total Eksemplar</p>
            <p className="mt-1 font-mono text-2xl font-extrabold text-brand-deep">
              {stats.totalCopies.toLocaleString("id-ID")}
            </p>
          </div>
          <div className="rounded-xl border border-slate-200 bg-canvas p-4">
            <p className="text-xs font-semibold text-slate-500">Koleksi E-Book / Hybrid</p>
            <p className="mt-1 font-mono text-2xl font-extrabold text-brand-deep">
              {stats.ebookTitles.toLocaleString("id-ID")}
            </p>
          </div>
          <div className="rounded-xl border border-slate-200 bg-canvas p-4">
            <p className="text-xs font-semibold text-slate-500">Zona Baca Aktif</p>
            <p className="mt-1 font-mono text-2xl font-extrabold text-brand-deep">5</p>
          </div>
        </div>
      </section>

      <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
        {[
          {
            icon: BookOpen,
            title: "Katalog Terbuka & Sitasi",
            desc: "Pengunjung dapat menelusuri nomor panggil rak, mengecek ketersediaan eksemplar secara langsung, dan menyalin format sitasi APA, IEEE, serta MLA.",
          },
          {
            icon: Building2,
            title: "Ruang Baca Terpadu",
            desc: "Tersedia Ruang Baca Utama, Ruang Referensi, Koleksi Langka, Pojok Digital, dan Ruang Diskusi yang dapat dipesan terjadwal oleh anggota.",
          },
          {
            icon: Globe,
            title: "Jejaring Sumber Terbuka",
            desc: "Terhubung dengan direktori jurnal ilmiah nasional dan internasional seperti Garuda, Perpusnas e-Resources, SINTA, DOAJ, dan IEEE Open.",
          },
        ].map((item) => {
          const Icon = item.icon;
          return (
            <div key={item.title} className="af-card p-5">
              <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-brand-soft text-brand-deep">
                <Icon className="h-5 w-5" aria-hidden="true" />
              </span>
              <h2 className="mt-3 font-heading text-base font-bold text-slate-900">{item.title}</h2>
              <p className="mt-1.5 text-xs leading-relaxed text-slate-600">{item.desc}</p>
            </div>
          );
        })}
      </div>

      <section className="af-card flex flex-col items-start justify-between gap-4 p-6 sm:flex-row sm:items-center">
        <div className="flex items-start gap-3">
          <ShieldCheck className="mt-0.5 h-6 w-6 shrink-0 text-brand-deep" aria-hidden="true" />
          <div>
            <h2 className="font-heading text-base font-bold text-slate-900">
              Privasi &amp; Keamanan Akun Anggota
            </h2>
            <p className="mt-1 text-xs leading-relaxed text-slate-600">
              Seluruh sesi akun anggota dikelola melalui cookie HttpOnly terenkripsi dan dapat
              dicabut sewaktu-waktu oleh pemilik akun maupun administrator.
            </p>
          </div>
        </div>
        <Link href="/catalog" className="af-btn-primary shrink-0">
          Mulai Jelajahi Katalog
        </Link>
      </section>
    </div>
  );
}

