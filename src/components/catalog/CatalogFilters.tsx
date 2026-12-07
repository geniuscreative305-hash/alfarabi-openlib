"use client";

import { RotateCcw, Search } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";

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

  function applyFilters(e: React.FormEvent) {
    e.preventDefault();
    const params = new URLSearchParams();
    if (q.trim()) params.set("q", q.trim());
    if (category && category !== "all") params.set("category", category);
    if (format) params.set("format", format);
    if (year.trim()) params.set("year", year.trim());
    if (availableOnly) params.set("availableOnly", "1");
    if (sort && sort !== "newest") params.set("sort", sort);
    const qs = params.toString();
    router.push(qs ? `/catalog?${qs}` : "/catalog");
  }

  function resetAll() {
    setQ("");
    setCategory("all");
    setFormat("");
    setYear("");
    setAvailableOnly(false);
    setSort("newest");
    router.push("/catalog");
  }

  return (
    <form onSubmit={applyFilters} className="af-card p-5 space-y-4">
      <div className="grid grid-cols-1 gap-3 md:grid-cols-12">
        <div className="relative md:col-span-5">
          <label htmlFor="cat-q" className="sr-only">
            Cari katalog
          </label>
          <Search
            className="pointer-events-none absolute left-3.5 top-3 h-4 w-4 text-slate-400"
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
          <label className="inline-flex items-center gap-2 text-xs font-semibold text-slate-700 cursor-pointer">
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
  );
}

