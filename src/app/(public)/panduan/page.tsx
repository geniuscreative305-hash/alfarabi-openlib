import { BookOpenCheck, Clock, HelpCircle, ShieldAlert } from "lucide-react";
import type { Metadata } from "next";
import { isZoneOpenNow } from "@/lib/format";
import { getOperationalHours } from "@/lib/queries";

export const metadata: Metadata = {
  title: "Panduan & FAQ",
};

export const dynamic = "force-dynamic";

const FAQS = [
  {
    q: "Siapa saja yang boleh mendaftar menjadi anggota Al Farabi Open Library?",
    a: "Mahasiswa, dosen, peneliti, dan masyarakat umum dapat mendaftar langsung melalui tombol Daftar pada bilah navigasi atas. Nomor anggota (AF-YYYY-XXXX) langsung aktif setelah pendaftaran selesai.",
  },
  {
    q: "Berapa jumlah maksimal buku yang boleh dipinjam bersamaan?",
    a: "Setiap anggota aktif dapat meminjam hingga 5 judul buku fisik secara bersamaan selama 14 hari kalender.",
  },
  {
    q: "Bagaimana aturan perpanjangan masa pinjam mandiri?",
    a: "Perpanjangan mandiri berlaku 1 kali (+7 hari) dari halaman Dasbor Anggota, dengan syarat buku belum melewati jatuh tempo dan tidak ada anggota lain dalam antrean HOLD pada judul tersebut.",
  },
  {
    q: "Bagaimana cara menghitung denda keterlambatan?",
    a: "Denda keterlambatan dihitung otomatis oleh sistem sebesar Rp 1.000 per hari kalender sejak melewati tanggal jatuh tempo. Pembayaran dan konfirmasi lunas dilakukan di meja sirkulasi.",
  },
  {
    q: "Apakah koleksi e-book perlu dipinjam terlebih dahulu?",
    a: "Tidak perlu. Koleksi berformat E-Book dan Hybrid memiliki tombol Akses E-Book pada halaman detail buku yang langsung membuka tautan sumber resmi.",
  },
];

export default async function PanduanPage() {
  const hours = await getOperationalHours();

  return (
    <div className="space-y-8 pb-8">
      <div>
        <h1 className="font-heading text-2xl font-extrabold text-slate-900 sm:text-3xl">
          Panduan Layanan &amp; Tata Tertib
        </h1>
        <p className="mt-1.5 max-w-2xl text-sm text-slate-600">
          Ketentuan peminjaman buku, reservasi ruang diskusi, jadwal operasional zona baca, dan
          jawaban pertanyaan yang paling sering diajukan.
        </p>
      </div>

      {/* Rules Grid */}
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        <section className="af-card p-6">
          <div className="flex items-center gap-2.5">
            <BookOpenCheck className="h-5 w-5 text-brand-deep" aria-hidden="true" />
            <h2 className="font-heading text-lg font-bold text-slate-900">
              Ketentuan Sirkulasi Buku
            </h2>
          </div>
          <ul className="mt-4 space-y-2.5 text-sm text-slate-600 list-disc pl-5">
            <li>Batas maksimal peminjaman aktif: 5 eksemplar per anggota.</li>
            <li>Masa pinjam standar: 14 hari kalender sejak tanggal pinjam.</li>
            <li>Perpanjangan mandiri: 1 kali (+7 hari) jika belum terlambat dan tanpa antrean HOLD.</li>
            <li>Denda keterlambatan: Rp 1.000 per hari kalender per transaksi.</li>
            <li>Buku yang stoknya sedang habis dapat dimasukkan ke antrean HOLD.</li>
          </ul>
        </section>

        <section className="af-card p-6">
          <div className="flex items-center gap-2.5">
            <ShieldAlert className="h-5 w-5 text-brand-deep" aria-hidden="true" />
            <h2 className="font-heading text-lg font-bold text-slate-900">
              Tata Tertib Ruang Baca &amp; Diskusi
            </h2>
          </div>
          <ul className="mt-4 space-y-2.5 text-sm text-slate-600 list-disc pl-5">
            <li>Tunjukkan Kartu Anggota QR di meja check-in saat memasuki zona ruang baca.</li>
            <li>Jaga ketenangan di Ruang Baca Utama dan Ruang Referensi.</li>
            <li>Penggunaan Ruang Diskusi Kelompok wajib melalui reservasi terjadwal di Dasbor.</li>
            <li>Simpan tas berukuran besar pada loker sebelum masuk area koleksi langka.</li>
            <li>Dilarang membawa makanan berkuah atau minuman tanpa tutup rapat ke dekat rak buku.</li>
          </ul>
        </section>
      </div>

      {/* Operational hours table */}
      <section id="jam-layanan" className="af-card overflow-hidden">
        <div className="flex items-center justify-between border-b border-slate-100 px-6 py-4">
          <div className="flex items-center gap-2">
            <Clock className="h-5 w-5 text-brand-deep" aria-hidden="true" />
            <h2 className="font-heading text-lg font-bold text-slate-900">
              Jadwal Jam Operasional Zona (WIB)
            </h2>
          </div>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs sm:text-sm">
            <thead className="bg-slate-50 text-slate-600">
              <tr>
                <th className="px-6 py-3 font-semibold">Zona / Ruangan</th>
                <th className="px-6 py-3 font-semibold">Lokasi</th>
                <th className="px-6 py-3 font-semibold">Hari Layanan</th>
                <th className="px-6 py-3 font-semibold">Jam Buka</th>
                <th className="px-6 py-3 font-semibold">Status Saat Ini</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {hours.map((z) => {
                const open = isZoneOpenNow(z);
                return (
                  <tr key={z.id} className="hover:bg-slate-50/70">
                    <td className="px-6 py-3.5 font-semibold text-slate-900">{z.zoneName}</td>
                    <td className="px-6 py-3.5 text-slate-600">{z.locationLabel}</td>
                    <td className="px-6 py-3.5 text-slate-600">{z.dayType}</td>
                    <td className="px-6 py-3.5 font-mono font-semibold text-slate-800">
                      {z.openTime} - {z.closeTime} WIB
                    </td>
                    <td className="px-6 py-3.5">
                      <span
                        className={`inline-flex rounded-full px-2.5 py-0.5 text-xs font-bold ${
                          open ? "bg-emerald-50 text-emerald-700" : "bg-rose-50 text-rose-700"
                        }`}
                      >
                        {open ? "BUKA" : "TUTUP"}
                      </span>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>

      {/* FAQ */}
      <section className="space-y-3">
        <div className="flex items-center gap-2">
          <HelpCircle className="h-5 w-5 text-brand-deep" aria-hidden="true" />
          <h2 className="font-heading text-lg font-extrabold text-slate-900">
            Pertanyaan yang Sering Diajukan (FAQ)
          </h2>
        </div>
        <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
          {FAQS.map((item) => (
            <div key={item.q} className="af-card p-5">
              <h3 className="font-heading text-sm font-bold text-slate-900">{item.q}</h3>
              <p className="mt-2 text-xs leading-relaxed text-slate-600">{item.a}</p>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}

