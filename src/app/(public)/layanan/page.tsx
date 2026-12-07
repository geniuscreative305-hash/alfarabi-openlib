import { ArrowRight, Building2, CreditCard, QrCode } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { PublicServiceForms } from "@/components/services/PublicServiceForms";
import { getSession } from "@/lib/auth";

export const metadata: Metadata = {
  title: "Layanan Perpustakaan",
};

export const dynamic = "force-dynamic";

export default async function LayananPage() {
  const session = await getSession();

  return (
    <div className="space-y-8 pb-8">
      <div>
        <h1 className="font-heading text-2xl font-extrabold text-slate-900 sm:text-3xl">
          Layanan Perpustakaan
        </h1>
        <p className="mt-1.5 max-w-2xl text-sm text-slate-600">
          Gunakan formulir terbuka di bawah ini untuk mengusulkan buku baru atau mengirim masukan.
          Untuk reservasi ruang diskusi dan pemantauan pinjaman, masuk ke Dasbor Anggota.
        </p>
      </div>

      {/* Member quick cards */}
      <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
        {[
          {
            title: "Reservasi Ruang Diskusi",
            desc: "Pesan Ruang Diskusi A, B, atau Studio Riset dengan pengecekan bentrok otomatis.",
            href: "/dashboard#reservasi",
            icon: Building2,
          },
          {
            title: "Cek Pinjaman & Denda",
            desc: "Pantau tanggal jatuh tempo, perpanjang masa pinjam mandiri, dan lihat status denda.",
            href: "/dashboard#pinjaman",
            icon: CreditCard,
          },
          {
            title: "Kartu Anggota QR Digital",
            desc: "Tampilkan kode QR nomor anggota Anda untuk check-in di gerbang ruang baca.",
            href: "/dashboard#kartu-qr",
            icon: QrCode,
          },
        ].map((card) => {
          const Icon = card.icon;
          return (
            <Link
              key={card.title}
              href={card.href}
              className="group af-card flex flex-col justify-between p-5 transition-all hover:-translate-y-0.5 hover:border-brand"
            >
              <div>
                <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-brand-soft text-brand-deep">
                  <Icon className="h-5 w-5" aria-hidden="true" />
                </span>
                <h2 className="mt-3 font-heading text-base font-bold text-slate-900 group-hover:text-brand-deep">
                  {card.title}
                </h2>
                <p className="mt-1.5 text-xs leading-relaxed text-slate-600">{card.desc}</p>
              </div>
              <span className="mt-4 inline-flex items-center gap-1 text-xs font-bold text-brand-deep">
                Buka di Dasbor <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
              </span>
            </Link>
          );
        })}
      </div>

      <PublicServiceForms defaultName={session?.user.fullName} />
    </div>
  );
}

