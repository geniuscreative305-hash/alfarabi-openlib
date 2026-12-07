"use client";

import { RotateCcw, Search, SlidersHorizontal, X } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";

interface CatalogFiltersProps {
  categories: Array<{ id: number; name: string; slug: string; ddcCode: string }>;
  initial: {
    q: string;
    category: string;
    format: string;
    year: string;
    availableOnly: boolean;
    sort: string;
  };
}

export function CatalogFilters({ categories, initial }: CatalogFiltersProps) {
  const router = useRouter();
  const [q, setQ] = useState(initial.q);
  const [category, setCategory] = useState(initial.category);
  const [format, setFormat] = useState(initial.format);
  const [year, setYear] = useState(initial.year);
  const [availableOnly, setAvailableOnly] = useState(initial.availableOnly);
  const [sort, setSort] = useState(initial.sort);
  const [sheetOpen, setSheetOpen] = useState(false);

  const activeFilterCount =
    (category && category !== "all" ? 1 : 0) +
    (format ? 1 : 0) +
    (year.trim() ? 1 : 0) +
    (availableOnly ? 1 : 0) +
    (sort && sort !== "newest" ? 1 : 0);

  useEffect(() => {
    if (!sheetOpen) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setSheetOpen(false);
    };
    window.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = prev;
      window.removeEventListener("keydown", onKey);
    };
  }, [sheetOpen]);

  function navigateWithFilters() {
    const params = new URLSearchParams();
    if (q.trim()) params.set("q", q.trim());
    if (category && category !== "all") params.set("category", category);
    if (format) params.set("format", format);
    if (year.trim()) params.set("year", year.trim());
    if (availableOnly) params.set("availableOnly", "1");
    if (sort && sort !== "newest") params.set("sort", sort);
    const qs = params.toString();
    setSheetOpen(false);
    router.push(qs ? `/catalog?${qs}` : "/catalog");
  }

  function applyFilters(e: React.FormEvent) {
    e.preventDefault();
    navigateWithFilters();
  }

  function resetAll() {
    setQ("");
    setCategory("all");
    setFormat("");
    setYear("");
    setAvailableOnly(false);
    setSort("newest");
    setSheetOpen(false);
    router.push("/catalog");
  }

  return (
    <>
      {/* Mobile & Tablet (< lg): Compact merged search bar + Filter sheet trigger */}
      <form onSubmit={applyFilters} className="af-card p-3 sm:p-4 lg:hidden">
        <div className="flex items-stretch gap-2">
          <div className="flex flex-1 items-stretch overflow-hidden rounded-xl border border-slate-200 bg-white focus-within:border-brand focus-within:ring-2 focus-within:ring-brand/25">
            <label htmlFor="cat-q-mobile" className="sr-only">
              Cari katalog
            </label>
            <input
              id="cat-q-mobile"
              type="search"
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder="Cari judul, penulis, ISBN..."
              className="h-11 min-h-[44px] w-full border-0 bg-white px-3.5 text-base text-slate-900 placeholder:text-slate-400 focus:outline-none"
            />
            <button
              type="submit"
              aria-label="Cari katalog"
              className="inline-flex min-h-[44px] min-w-[44px] shrink-0 touch-manipulation items-center justify-center bg-brand-deep px-3.5 text-white hover:bg-brand-hover"
            >
              <Search className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>

          <button
            type="button"
            onClick={() => setSheetOpen(true)}
            aria-expanded={sheetOpen}
            className={`relative inline-flex min-h-[44px] shrink-0 touch-manipulation items-center gap-1.5 rounded-xl border px-3.5 text-xs font-semibold transition-colors ${
              activeFilterCount > 0
                ? "border-brand bg-brand-soft text-brand-deep"
                : "border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
            }`}
          >
            <SlidersHorizontal className="h-4 w-4" aria-hidden="true" />
            <span>Filter</span>
            {activeFilterCount > 0 && (
              <span className="inline-flex h-5 min-w-[20px] items-center justify-center rounded-full bg-brand-deep px-1 font-mono text-[10px] font-bold text-white">
                {activeFilterCount}
              </span>
            )}
          </button>
        </div>
      </form>

      {/* Mobile & Tablet Slide-Up Filter Sheet (< lg) */}
      {sheetOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="catalog-filter-sheet-title"
          className="fixed inset-0 z-[70] flex items-end justify-center lg:hidden"
        >
          <button
            type="button"
            aria-label="Tutup panel filter"
            onClick={() => setSheetOpen(false)}
            className="fixed inset-0 bg-slate-950/55 backdrop-blur-[1px]"
          />

          <div className="relative z-10 flex max-h-[88dvh] w-full max-w-xl flex-col overflow-hidden rounded-t-2xl border-t border-slate-200 bg-white shadow-2xl">
            <div className="flex items-center justify-between bg-brand-deep px-5 py-3.5 text-white">
              <h2
                id="catalog-filter-sheet-title"
                className="font-heading text-base font-bold text-white"
              >
                Filter Katalog Koleksi
              </h2>
              <button
                type="button"
                onClick={() => setSheetOpen(false)}
                aria-label="Tutup filter"
                className="inline-flex min-h-[44px] min-w-[44px] touch-manipulation items-center justify-center rounded-xl text-white/80 hover:bg-white/15 hover:text-white"
              >
                <X className="h-5 w-5" aria-hidden="true" />
              </button>
            </div>

            <form
              onSubmit={applyFilters}
              className="flex-1 space-y-4 overflow-y-auto overscroll-contain p-5 pb-[calc(1.25rem+env(safe-area-inset-bottom))]"
            >
              <div>
                <label
                  htmlFor="sheet-category"
                  className="mb-1.5 block text-xs font-semibold text-slate-700"
                >
                  Kategori DDC
                </label>
                <select
                  id="sheet-category"
                  value={category}
                  onChange={(e) => setCategory(e.target.value)}
                  className="af-input"
                >
                  <option value="all">Semua Kategori DDC</option>
                  {categories.map((c) => (
                    <option key={c.id} value={c.slug}>
                      {c.ddcCode} - {c.name}
                    </option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label
                    htmlFor="sheet-format"
                    className="mb-1.5 block text-xs font-semibold text-slate-700"
                  >
                    Format Koleksi
                  </label>
                  <select
                    id="sheet-format"
                    value={format}
                    onChange={(e) => setFormat(e.target.value)}
                    className="af-input"
                  >
                    <option value="">Semua Format</option>
                    <option value="PHYSICAL">Fisik</option>
                    <option value="EBOOK">E-Book</option>
                    <option value="HYBRID">Hybrid</option>
                  </select>
                </div>

                <div>
                  <label
                    htmlFor="sheet-year"
                    className="mb-1.5 block text-xs font-semibold text-slate-700"
                  >
                    Tahun Terbit
                  </label>
                  <input
                    id="sheet-year"
                    type="number"
                    min={1800}
                    max={2030}
                    value={year}
                    onChange={(e) => setYear(e.target.value)}
                    placeholder="Contoh: 2025"
                    className="af-input"
                  />
                </div>
              </div>

              <div>
                <label
                  htmlFor="sheet-sort"
                  className="mb-1.5 block text-xs font-semibold text-slate-700"
                >
                  Urutkan Hasil
                </label>
                <select
                  id="sheet-sort"
                  value={sort}
                  onChange={(e) => setSort(e.target.value)}
                  className="af-input"
                >
                  <option value="newest">Terbaru Ditambahkan</option>
                  <option value="popular">Paling Banyak Dilihat</option>
                  <option value="year_desc">Tahun Terbit Terbaru</option>
                  <option value="title_asc">Judul A-Z</option>
                </select>
              </div>

              <label className="flex min-h-[44px] cursor-pointer items-center gap-2.5 rounded-xl border border-slate-200 bg-canvas px-3.5 py-2.5 text-xs font-semibold text-slate-700">
                <input
                  type="checkbox"
                  checked={availableOnly}
                  onChange={(e) => setAvailableOnly(e.target.checked)}
                  className="h-4 w-4 rounded border-slate-300 text-brand-deep focus:ring-brand"
                />
                Hanya tampilkan koleksi tersedia untuk dipinjam / dibaca
              </label>

              <div className="grid grid-cols-2 gap-2.5 pt-2">
                <button type="button" onClick={resetAll} className="af-btn-secondary text-xs">
                  <RotateCcw className="h-4 w-4" aria-hidden="true" />
                  Reset
                </button>
                <button type="submit" className="af-btn-primary text-xs">
                  Terapkan Filter
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Desktop (>= lg): Inline full filter card */}
      <form onSubmit={applyFilters} className="af-card hidden space-y-4 p-5 lg:block">
        <div className="grid grid-cols-1 gap-3 md:grid-cols-12">
          <div className="relative md:col-span-5">
            <label htmlFor="cat-q" className="sr-only">
              Cari katalog
            </label>
            <Search
              className="pointer-events-none absolute left-3.5 top-3.5 h-4 w-4 text-slate-400"
              aria-hidden="true"
            />
            <input
              id="cat-q"
              type="search"
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder="Judul, penulis, penerbit, ISBN, atau call number..."
              className="af-input pl-10"
            />
          </div>

          <div className="md:col-span-3">
            <label htmlFor="cat-category" className="sr-only">
              Kategori
            </label>
            <select
              id="cat-category"
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              className="af-input"
            >
              <option value="all">Semua Kategori DDC</option>
              {categories.map((c) => (
                <option key={c.id} value={c.slug}>
                  {c.ddcCode} - {c.name}
                </option>
              ))}
            </select>
          </div>

          <div className="md:col-span-2">
            <label htmlFor="cat-format" className="sr-only">
              Format
            </label>
            <select
              id="cat-format"
              value={format}
              onChange={(e) => setFormat(e.target.value)}
              className="af-input"
            >
              <option value="">Semua Format</option>
              <option value="PHYSICAL">Fisik</option>
              <option value="EBOOK">E-Book</option>
              <option value="HYBRID">Hybrid</option>
            </select>
          </div>

          <div className="md:col-span-2">
            <label htmlFor="cat-year" className="sr-only">
              Tahun terbit
            </label>
            <input
              id="cat-year"
              type="number"
              min={1800}
              max={2030}
              value={year}
              onChange={(e) => setYear(e.target.value)}
              placeholder="Tahun (2025)"
              className="af-input"
            />
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-3">
          <div className="flex flex-wrap items-center gap-4">
            <label className="inline-flex cursor-pointer items-center gap-2 text-xs font-semibold text-slate-700">
              <input
                type="checkbox"
                checked={availableOnly}
                onChange={(e) => setAvailableOnly(e.target.checked)}
                className="h-4 w-4 rounded border-slate-300 text-brand-deep focus:ring-brand"
              />
              Tersedia untuk dipinjam / dibaca
            </label>

            <div className="flex items-center gap-2">
              <label htmlFor="cat-sort" className="text-xs font-semibold text-slate-600">
                Urutkan:
              </label>
              <select
                id="cat-sort"
                value={sort}
                onChange={(e) => setSort(e.target.value)}
                className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-800 focus:border-brand focus:outline-none"
              >
                <option value="newest">Terbaru Ditambahkan</option>
                <option value="popular">Paling Banyak Dilihat</option>
                <option value="year_desc">Tahun Terbit Terbaru</option>
                <option value="title_asc">Judul A-Z</option>
              </select>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button type="button" onClick={resetAll} className="af-btn-secondary py-2 text-xs">
              <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
              Reset
            </button>
            <button type="submit" className="af-btn-primary py-2 text-xs">
              Terapkan Filter
            </button>
          </div>
        </div>
      </form>
    </>
  );
}
