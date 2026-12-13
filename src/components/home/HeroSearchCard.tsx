"use client";

import { BookCopy, BookMarked, Search, SlidersHorizontal, X } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import type { PopularTopic } from "@/lib/popular-topics";

interface HeroSearchCardProps {
  stats: {
    uniqueTitles: number;
    totalCopies: number;
    availableCopies: number;
    ebookTitles: number;
  };
  categories: Array<{ id: number; name: string; slug: string; ddcCode: string }>;
  popularTopics: PopularTopic[];
}

export function HeroSearchCard({ stats, categories, popularTopics }: HeroSearchCardProps) {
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
      className="af-card overflow-hidden p-4 sm:p-6 lg:p-7"
    >
      <div className="grid grid-cols-1 gap-4 sm:gap-6 lg:grid-cols-12 lg:items-center">
        {/* Left stats & headline */}
        <div className="lg:col-span-5">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-brand-soft px-3 py-1 text-[11px] font-semibold text-brand-deep sm:text-xs">
            Repositori &amp; Katalog Terbuka
          </span>
          <h1
            id="hero-search-heading"
            className="mt-2 font-heading text-xl font-extrabold tracking-tight text-slate-900 sm:mt-2.5 sm:text-3xl"
          >
            Jelajahi Koleksi Kami
          </h1>
          <p className="mt-1 text-xs leading-relaxed text-slate-600 sm:mt-1.5 sm:text-sm">
            Cari buku tercetak, e-book akademik, nomor panggil rak, hingga referensi riset terbuka.
          </p>

          {/* Compact inline stats strip on mobile (< sm) */}
          <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1.5 rounded-xl border border-slate-200/80 bg-canvas px-3 py-2 text-xs sm:hidden">
            <span className="inline-flex items-center gap-1.5 text-slate-600">
              <BookCopy className="h-3.5 w-3.5 text-brand-deep" aria-hidden="true" />
              <strong className="font-mono font-bold text-slate-900">
                {stats.totalCopies.toLocaleString("id-ID")}
              </strong>{" "}
              eksemplar
            </span>
            <span className="text-slate-300" aria-hidden="true">
              &middot;
            </span>
            <span className="inline-flex items-center gap-1.5 text-slate-600">
              <BookMarked className="h-3.5 w-3.5 text-brand-deep" aria-hidden="true" />
              <strong className="font-mono font-bold text-slate-900">
                {stats.uniqueTitles.toLocaleString("id-ID")}
              </strong>{" "}
              judul unik
            </span>
          </div>

          {/* 2-column stat cards on tablet & desktop (>= sm) */}
          <div className="mt-4 hidden grid-cols-2 gap-3 sm:grid">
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

            {/* Mobile (< sm): Compact single-row merged bar; Tablet/Desktop (>= sm): full labeled controls */}
            <div className="flex items-stretch overflow-hidden rounded-xl border border-slate-200 bg-white focus-within:border-brand focus-within:ring-2 focus-within:ring-brand/25 sm:gap-2.5 sm:overflow-visible sm:border-0 sm:bg-transparent sm:focus-within:ring-0">
              <div className="relative flex-1">
                <Search
                  className="pointer-events-none absolute left-3.5 top-1/2 hidden h-4 w-4 -translate-y-1/2 text-slate-400 sm:block"
                  aria-hidden="true"
                />
                <input
                  id="hero-catalog-query"
                  type="search"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="Cari judul, penulis, ISBN..."
                  className="h-12 min-h-[44px] w-full border-0 bg-white px-3.5 text-base text-slate-900 placeholder:text-slate-400 focus:outline-none sm:rounded-xl sm:border sm:border-slate-200 sm:pl-10 sm:text-sm sm:focus:border-brand sm:focus:ring-2 sm:focus:ring-brand/25"
                />
              </div>

              <button
                type="submit"
                aria-label="Cari koleksi"
                className="inline-flex min-h-[44px] min-w-[46px] shrink-0 touch-manipulation items-center justify-center gap-2 bg-brand-deep px-3.5 text-sm font-semibold text-white transition-colors hover:bg-brand-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand sm:h-12 sm:rounded-xl sm:px-5"
              >
                <Search className="h-4 w-4" aria-hidden="true" />
                <span className="hidden sm:inline">Cari</span>
              </button>

              <button
                type="button"
                onClick={() => setAdvancedOpen((prev) => !prev)}
                aria-expanded={advancedOpen}
                aria-label="Filter pencarian lanjutan"
                className={`inline-flex min-h-[44px] min-w-[46px] shrink-0 touch-manipulation items-center justify-center gap-2 border-l border-slate-200 bg-slate-50 px-3 text-sm font-semibold text-slate-700 transition-colors hover:bg-slate-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand sm:h-12 sm:rounded-xl sm:border sm:bg-white sm:px-4 ${
                  advancedOpen
                    ? "bg-brand-soft text-brand-deep sm:border-brand sm:bg-brand-soft"
                    : ""
                }`}
              >
                {advancedOpen ? (
                  <X className="h-4 w-4" aria-hidden="true" />
                ) : (
                  <SlidersHorizontal className="h-4 w-4" aria-hidden="true" />
                )}
                <span className="hidden sm:inline">Lanjutan</span>
              </button>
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
                      className="af-input py-2 text-base md:text-xs"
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
                      className="af-input py-2 text-base md:text-xs"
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
                      className="af-input py-2 text-base md:text-xs"
                    />
                  </div>
                </div>

                <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
                  <label className="inline-flex min-h-[36px] cursor-pointer items-center gap-2 text-xs font-medium text-slate-700">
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
                    className="min-h-[36px] touch-manipulation px-2 text-xs font-semibold text-slate-500 hover:text-brand-deep"
                  >
                    Reset Filter
                  </button>
                </div>
              </div>
            )}

            {/* Popular topics: dynamically sourced from Neon DB */}
            {popularTopics.length > 0 && (
              <div className="flex flex-nowrap items-center gap-2 overflow-x-auto no-scrollbar py-0.5 text-xs text-slate-500 sm:flex-wrap sm:overflow-visible">
                <span className="shrink-0 font-medium text-slate-600">Topik populer:</span>
                {popularTopics.map((topic) => (
                  <button
                    key={`${topic.source}-${topic.label}`}
                    type="button"
                    onClick={() => router.push(topic.href)}
                    className="shrink-0 whitespace-nowrap touch-manipulation rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 font-medium text-slate-700 transition-colors hover:border-brand hover:bg-brand-soft hover:text-brand-deep"
                  >
                    {topic.label}
                  </button>
                ))}
              </div>
            )}
          </form>
        </div>
      </div>
    </section>
  );
}
