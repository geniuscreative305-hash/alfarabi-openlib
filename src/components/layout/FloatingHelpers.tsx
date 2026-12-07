"use client";

import { Accessibility, Contrast, HelpCircle, Minus, Plus, RotateCcw, X } from "lucide-react";
import Link from "next/link";
import { useEffect, useState } from "react";

const SCALES = ["sm", "md", "lg", "xl"] as const;
type FontScale = (typeof SCALES)[number];

const FAQ_ITEMS = [
  {
    q: "Bagaimana cara meminjam buku fisik dan e-book?",
    a: "Daftar atau masuk dengan akun anggota Anda. Buka halaman detail buku di Katalog, lalu klik Pinjam Buku (untuk koleksi fisik tersedia) atau Baca E-Book (untuk koleksi digital).",
  },
  {
    q: "Berapa lama masa pinjam dan denda keterlambatan?",
    a: "Masa pinjam standar adalah 14 hari kalender dan dapat diperpanjang mandiri 1 kali (+7 hari) selama belum terlambat dan tidak ada antrean HOLD. Keterlambatan dikenai denda Rp 1.000 per hari.",
  },
  {
    q: "Bagaimana cara memakai Kartu Anggota QR?",
    a: "Masuk ke menu Dasbor Anggota untuk menampilkan kartu digital berisi kode QR nomor anggota (AF-YYYY-XXXX). Tunjukkan kode tersebut saat check-in ruang baca atau di meja sirkulasi.",
  },
  {
    q: "Apakah saya bisa memesan ruang diskusi kelompok?",
    a: "Ya. Anggota terdaftar dapat mengajukan reservasi ruangan melalui Dasbor Anggota dengan memilih tanggal dan slot jam yang tidak bentrok.",
  },
];

function writeCookie(name: string, value: string) {
  document.cookie = `${name}=${encodeURIComponent(value)}; path=/; max-age=31536000; SameSite=Lax`;
}

export function FloatingHelpers() {
  const [a11yOpen, setA11yOpen] = useState(false);
  const [faqOpen, setFaqOpen] = useState(false);
  const [fontScale, setFontScale] = useState<FontScale>("md");
  const [highContrast, setHighContrast] = useState(false);

  useEffect(() => {
    const html = document.documentElement;
    const currentScale = html.getAttribute("data-font-scale") as FontScale | null;
    if (currentScale && SCALES.includes(currentScale)) {
      setFontScale(currentScale);
    }
    setHighContrast(html.getAttribute("data-contrast") === "high");
  }, []);

  function applyScale(next: FontScale) {
    setFontScale(next);
    document.documentElement.setAttribute("data-font-scale", next);
    writeCookie("af_font_scale", next);
  }

  function stepScale(delta: -1 | 1) {
    const idx = SCALES.indexOf(fontScale);
    const nextIdx = Math.min(SCALES.length - 1, Math.max(0, idx + delta));
    applyScale(SCALES[nextIdx]);
  }

  function toggleContrast() {
    const next = !highContrast;
    setHighContrast(next);
    const val = next ? "high" : "normal";
    document.documentElement.setAttribute("data-contrast", val);
    writeCookie("af_contrast", val);
  }

  function resetA11y() {
    applyScale("md");
    setHighContrast(false);
    document.documentElement.setAttribute("data-contrast", "normal");
    writeCookie("af_contrast", "normal");
  }

  return (
    <>
      <div className="fixed bottom-5 right-5 z-40 flex flex-col items-end gap-2.5">
        {a11yOpen && (
          <div
            role="region"
            aria-label="Pengaturan aksesibilitas"
            className="w-64 rounded-2xl border border-slate-200 bg-white p-4 shadow-2xl"
          >
            <div className="flex items-center justify-between border-b border-slate-100 pb-2.5">
              <span className="font-heading text-xs font-bold uppercase tracking-wide text-slate-900">
                Aksesibilitas Tampilan
              </span>
              <button
                type="button"
                onClick={() => setA11yOpen(false)}
                aria-label="Tutup panel aksesibilitas"
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>

            <div className="mt-3 space-y-3">
              <div>
                <p className="mb-1.5 text-xs font-semibold text-slate-700">Ukuran Teks</p>
                <div className="grid grid-cols-3 gap-1.5">
                  <button
                    type="button"
                    onClick={() => stepScale(-1)}
                    disabled={fontScale === "sm"}
                    className="inline-flex items-center justify-center gap-1 rounded-xl border border-slate-200 py-2 text-xs font-bold text-slate-700 hover:bg-slate-50 disabled:opacity-40"
                    aria-label="Perkecil ukuran teks"
                  >
                    <Minus className="h-3.5 w-3.5" aria-hidden="true" /> A-
                  </button>
                  <button
                    type="button"
                    onClick={resetA11y}
                    className="inline-flex items-center justify-center gap-1 rounded-xl border border-slate-200 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-50"
                    aria-label="Kembalikan ukuran default"
                  >
                    <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" /> Reset
                  </button>
                  <button
                    type="button"
                    onClick={() => stepScale(1)}
                    disabled={fontScale === "xl"}
                    className="inline-flex items-center justify-center gap-1 rounded-xl border border-slate-200 py-2 text-xs font-bold text-slate-700 hover:bg-slate-50 disabled:opacity-40"
                    aria-label="Perbesar ukuran teks"
                  >
                    <Plus className="h-3.5 w-3.5" aria-hidden="true" /> A+
                  </button>
                </div>
              </div>

              <button
                type="button"
                onClick={toggleContrast}
                aria-pressed={highContrast}
                className={`flex w-full items-center justify-between rounded-xl border px-3 py-2.5 text-xs font-semibold transition-colors ${
                  highContrast
                    ? "border-slate-900 bg-slate-900 text-white"
                    : "border-slate-200 bg-slate-50 text-slate-800 hover:bg-slate-100"
                }`}
              >
                <span className="flex items-center gap-2">
                  <Contrast className="h-4 w-4" aria-hidden="true" />
                  Mode Kontras Tinggi
                </span>
                <span>{highContrast ? "Aktif" : "Nonaktif"}</span>
              </button>
            </div>
          </div>
        )}

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setA11yOpen((v) => !v)}
            aria-expanded={a11yOpen}
            aria-label="Buka alat bantu aksesibilitas"
            className="flex h-11 w-11 items-center justify-center rounded-full border border-slate-200 bg-white text-brand-deep shadow-lg transition-transform hover:scale-105 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand"
          >
            <Accessibility className="h-5 w-5" aria-hidden="true" />
          </button>
          <button
            type="button"
            onClick={() => setFaqOpen(true)}
            aria-label="Buka bantuan dan FAQ cepat"
            className="flex h-11 items-center gap-2 rounded-full bg-brand-deep px-4 text-xs font-bold text-white shadow-floating transition-colors hover:bg-brand-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand"
          >
            <HelpCircle className="h-4 w-4" aria-hidden="true" />
            <span className="hidden sm:inline">Bantuan & FAQ</span>
          </button>
        </div>
      </div>

      {faqOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="faq-quick-title"
          className="fixed inset-0 z-[75] flex items-center justify-center bg-slate-950/55 p-4"
        >
          <div className="w-full max-w-lg overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl">
            <div className="flex items-center justify-between bg-brand-deep px-5 py-4 text-white">
              <div>
                <h3 id="faq-quick-title" className="font-heading text-base font-bold text-white">
                  Bantuan Cepat & FAQ
                </h3>
                <p className="text-xs text-blue-100">Informasi layanan Al Farabi Open Library</p>
              </div>
              <button
                type="button"
                onClick={() => setFaqOpen(false)}
                aria-label="Tutup jendela bantuan"
                className="rounded-lg p-1 text-white/80 hover:bg-white/15 hover:text-white"
              >
                <X className="h-5 w-5" aria-hidden="true" />
              </button>
            </div>
            <div className="max-h-[70vh] space-y-3 overflow-y-auto p-5">
              {FAQ_ITEMS.map((item) => (
                <div
                  key={item.q}
                  className="rounded-xl border border-slate-200 bg-slate-50/70 p-3.5"
                >
                  <p className="font-heading text-sm font-bold text-slate-900">{item.q}</p>
                  <p className="mt-1.5 text-xs leading-relaxed text-slate-600">{item.a}</p>
                </div>
              ))}
              <div className="flex items-center justify-between pt-2">
                <Link
                  href="/panduan"
                  onClick={() => setFaqOpen(false)}
                  className="text-xs font-semibold text-brand-deep hover:underline"
                >
                  Baca panduan lengkap &rarr;
                </Link>
                <button
                  type="button"
                  onClick={() => setFaqOpen(false)}
                  className="af-btn-primary px-4 py-2 text-xs"
                >
                  Tutup
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </>
  );
}

