"use client";

import { BookCopy, BookMarked, Search, SlidersHorizontal, X } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";

interface HeroSearchCardProps {
  stats: {
    uniqueTitles: number;
    totalCopies: number;
    availableCopies: number;
    ebookTitles: number;
  };
  categories: Array<{ id: number; name: string; slug: string; ddcCode: string }>;
}

export function HeroSearchCard({ stats, categories }: HeroSearchCardProps) {
  const router = useRouter();
  const [query, setQuery] = useState("");
  const [advancedOpen, setAdvancedOpen] = useState(false);
  const [category, setCategory] = useState("all");
  const [format, setFormat] = useState("");
  const [year, setYear] = useState("");
  const [availableOnly, setAvailableOnly] = useState(false);

  function buildAndNavigate(e: React.FormEvent) {
    e.preventDefault();
    const params = new URLSearchParams();
    if (query.trim()) params.set("q", query.trim());
    if (category && category !== "all") params.set("category", category);
    if (format) params.set("format", format);
    if (year.trim()) params.set("year", year.trim());
    if (availableOnly) params.set("availableOnly", "1");
    const qs = params.toString();
    router.push(qs ? `/catalog?${qs}` : "/catalog");
  }

  return (
    <section
      aria-labelledby="hero-search-heading"
      className="af-card overflow-hidden p-5 sm:p-7"
    >
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12 lg:items-center">
        {/* Left stats & headline */}
        <div className="lg:col-span-5">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-brand-soft px-3 py-1 text-xs font-semibold text-brand-deep">
            Repositori &amp; Katalog Terbuka
          </span>
          <h1
            id="hero-search-heading"
            className="mt-2.5 font-heading text-2xl font-extrabold tracking-tight text-slate-900 sm:text-3xl"
          >
            Jelajahi Koleksi Kami
          </h1>
          <p className="mt-1.5 text-sm leading-relaxed text-slate-600">
            Cari buku tercetak, e-book akademik, nomor panggil rak, hingga referensi riset terbuka.
          </p>

          <div className="mt-4 grid grid-cols-2 gap-3">
            <div className="rounded-xl border border-slate-200 bg-canvas px-3.5 py-2.5">
              <div className="flex items-center gap-2 text-xs font-semibold text-slate-500">
                <BookCopy className="h-4 w-4 text-brand-deep" aria-hidden="true" />
                Total Eksemplar
              </div>
              <p className="mt-1 font-mono text-xl font-bold text-slate-900">
                {stats.totalCopies.toLocaleString("id-ID")}
              </p>
            </div>
            <div className="rounded-xl border border-slate-200 bg-canvas px-3.5 py-2.5">
              <div className="flex items-center gap-2 text-xs font-semibold text-slate-500">
                <BookMarked className="h-4 w-4 text-brand-deep" aria-hidden="true" />
                Judul Unik
              </div>
              <p className="mt-1 font-mono text-xl font-bold text-slate-900">
                {stats.uniqueTitles.toLocaleString("id-ID")}
              </p>
            </div>
          </div>
        </div>

        {/* Right search bar & advanced filters */}
        <div className="lg:col-span-7">
          <form onSubmit={buildAndNavigate} className="space-y-3">
            <label htmlFor="hero-catalog-query" className="sr-only">
              Kata kunci pencarian katalog
            </label>
            <div className="flex flex-col gap-2.5 sm:flex-row">
              <div className="relative flex-1">
                <Search
                  className="pointer-events-none absolute left-3.5 top-3.5 h-4 w-4 text-slate-400"
                  aria-hidden="true"
                />
                <input
                  id="hero-catalog-query"
                  type="search"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="Judul, kode katalog, penulis, penerbit, atau ISBN..."
                  className="af-input h-12 pl-10 text-sm"
                />
              </div>
              <div className="flex gap-2">
                <button type="submit" className="af-btn-primary h-12 flex-1 sm:flex-none px-5">
                  <Search className="h-4 w-4" aria-hidden="true" />
                  Cari
                </button>
                <button
                  type="button"
                  onClick={() => setAdvancedOpen((prev) => !prev)}
                  aria-expanded={advancedOpen}
                  className={`af-btn-secondary h-12 px-4 ${
                    advancedOpen ? "border-brand bg-brand-soft text-brand-deep" : ""
                  }`}
                >
                  {advancedOpen ? (
                    <X className="h-4 w-4" aria-hidden="true" />
                  ) : (
                    <SlidersHorizontal className="h-4 w-4" aria-hidden="true" />
                  )}
                  Lanjutan
                </button>
              </div>
            </div>

            {advancedOpen && (
              <div className="rounded-xl border border-slate-200 bg-canvas p-4">
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                  <div>
                    <label
                      htmlFor="hero-cat"
                      className="mb-1 block text-xs font-semibold text-slate-700"
                    >
                      Kategori DDC
                    </label>
                    <select
                      id="hero-cat"
                      value={category}
                      onChange={(e) => setCategory(e.target.value)}
                      className="af-input py-2 text-xs"
                    >
                      <option value="all">Semua Kategori</option>
                      {categories.map((cat) => (
                        <option key={cat.id} value={cat.slug}>
                          {cat.ddcCode} - {cat.name}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label
                      htmlFor="hero-format"
                      className="mb-1 block text-xs font-semibold text-slate-700"
                    >
                      Format Koleksi
                    </label>
                    <select
                      id="hero-format"
                      value={format}
                      onChange={(e) => setFormat(e.target.value)}
                      className="af-input py-2 text-xs"
                    >
                      <option value="">Semua Format</option>
                      <option value="PHYSICAL">Buku Fisik</option>
                      <option value="EBOOK">E-Book</option>
                      <option value="HYBRID">Hybrid (Fisik &amp; E-Book)</option>
                    </select>
                  </div>

                  <div>
                    <label
                      htmlFor="hero-year"
                      className="mb-1 block text-xs font-semibold text-slate-700"
                    >
                      Tahun Terbit
                    </label>
                    <input
                      id="hero-year"
                      type="number"
                      min={1900}
                      max={2030}
                      value={year}
                      onChange={(e) => setYear(e.target.value)}
                      placeholder="Contoh: 2025"
                      className="af-input py-2 text-xs"
                    />
                  </div>
                </div>

                <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
                  <label className="inline-flex items-center gap-2 text-xs font-medium text-slate-700 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={availableOnly}
                      onChange={(e) => setAvailableOnly(e.target.checked)}
                      className="h-4 w-4 rounded border-slate-300 text-brand-deep focus:ring-brand"
                    />
                    Hanya tampilkan koleksi tersedia
                  </label>
                  <button
                    type="button"
                    onClick={() => {
                      setCategory("all");
                      setFormat("");
                      setYear("");
                      setAvailableOnly(false);
                    }}
                    className="text-xs font-semibold text-slate-500 hover:text-brand-deep"
                  >
                    Reset Filter
                  </button>
                </div>
              </div>
            )}

            <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
              <span className="font-medium text-slate-600">Topik populer:</span>
              {["PostgreSQL", "Al-Farabi", "Keamanan Web", "Statistika", "Tipografi"].map((tag) => (
                <button
                  key={tag}
                  type="button"
                  onClick={() => router.push(`/catalog?q=${encodeURIComponent(tag)}`)}
                  className="rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1 font-medium text-slate-700 transition-colors hover:border-brand hover:bg-brand-soft hover:text-brand-deep"
                >
                  {tag}
                </button>
              ))}
            </div>
          </form>
        </div>
      </div>
    </section>
  );
}

