import { ChevronLeft, ChevronRight, Eye, Library } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { BookCover } from "@/components/catalog/BookCover";
import { CatalogFilters } from "@/components/catalog/CatalogFilters";
import { formatBookFormatLabel } from "@/lib/format";
import { getAllCategories, searchCatalogBooks } from "@/lib/queries";

export const metadata: Metadata = {
  title: "Katalog Koleksi",
};

export const dynamic = "force-dynamic";

interface CatalogPageProps {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}

function readParam(val: string | string[] | undefined): string {
  if (Array.isArray(val)) return val[0] ?? "";
  return val ?? "";
}

export default async function CatalogPage({ searchParams }: CatalogPageProps) {
  const sp = await searchParams;
  const q = readParam(sp.q);
  const category = readParam(sp.category) || "all";
  const format = readParam(sp.format);
  const year = readParam(sp.year);
  const availableOnly = readParam(sp.availableOnly) === "1";
  const sort = readParam(sp.sort) || "newest";
  const page = Math.max(1, Number.parseInt(readParam(sp.page) || "1", 10) || 1);

  const [categories, result] = await Promise.all([
    getAllCategories(),
    searchCatalogBooks({
      q,
      category,
      format,
      year,
      availableOnly,
      sort,
      page,
      pageSize: 12,
    }),
  ]);

  function buildPageHref(targetPage: number) {
    const params = new URLSearchParams();
    if (q) params.set("q", q);
    if (category && category !== "all") params.set("category", category);
    if (format) params.set("format", format);
    if (year) params.set("year", year);
    if (availableOnly) params.set("availableOnly", "1");
    if (sort && sort !== "newest") params.set("sort", sort);
    params.set("page", String(targetPage));
    return `/catalog?${params.toString()}`;
  }

  return (
    <div className="space-y-6 pb-8">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-brand-deep">
            <Library className="h-4 w-4" aria-hidden="true" />
            OPAC &amp; Repositori Digital
          </span>
          <h1 className="mt-1 font-heading text-2xl font-extrabold text-slate-900 sm:text-3xl">
            Katalog Koleksi Perpustakaan
          </h1>
        </div>
        <p className="font-mono text-xs font-semibold text-slate-500">
          Menampilkan {result.items.length} dari {result.totalItems.toLocaleString("id-ID")} judul
        </p>
      </div>

      <CatalogFilters
        categories={categories}
        initial={{ q, category, format, year, availableOnly, sort }}
      />

      {result.items.length === 0 ? (
        <div className="af-card p-10 text-center">
          <p className="font-heading text-base font-bold text-slate-900">
            Koleksi tidak ditemukan
          </p>
          <p className="mt-1.5 text-sm text-slate-500">
            Coba ubah kata kunci pencarian atau longgarkan filter kategori, tahun, dan ketersediaan.
          </p>
          <div className="mt-5 flex justify-center gap-2.5">
            <Link href="/catalog" className="af-btn-secondary">
              Lihat Semua Koleksi
            </Link>
            <Link href="/layanan#usulan" className="af-btn-primary">
              Usulkan Buku Baru
            </Link>
          </div>
        </div>
      ) : (
        <>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4 lg:grid-cols-4">
            {result.items.map((book) => {
              const isAvailable = book.format === "EBOOK" || book.availableCopies > 0;
              return (
                <Link
                  key={book.id}
                  href={`/catalog/${book.id}`}
                  className="group af-card flex flex-col p-2.5 touch-manipulation transition-all duration-200 hover:-translate-y-0.5 hover:border-brand/50 hover:shadow-md sm:p-3.5"
                >
                  <BookCover
                    title={book.title}
                    author={book.author}
                    callNumber={book.callNumber}
                    coverUrl={book.coverUrl}
                    format={book.format}
                  />
                  <div className="mt-3 flex flex-wrap items-center justify-between gap-1.5">
                    <span className="rounded-md bg-brand-soft px-2 py-0.5 text-[11px] font-bold text-brand-deep">
                      {formatBookFormatLabel(book.format)}
                    </span>
                    <span
                      className={`rounded-md px-2 py-0.5 text-[11px] font-semibold ${
                        isAvailable
                          ? "bg-emerald-50 text-emerald-700"
                          : "bg-amber-50 text-amber-700"
                      }`}
                    >
                      {book.format === "EBOOK"
                        ? "E-Book"
                        : book.availableCopies > 0
                          ? `${book.availableCopies}/${book.totalCopies} Eksemplar`
                          : "Habis (Hold)"}
                    </span>
                  </div>

                  <h2 className="mt-2 line-clamp-2 font-heading text-sm font-bold text-slate-900 group-hover:text-brand-deep">
                    {book.title}
                  </h2>
                  <p className="mt-1 line-clamp-1 text-xs text-slate-600">{book.author}</p>
                  <p className="text-[11px] text-slate-400">
                    {book.publisher} ({book.publishYear})
                  </p>

                  <div className="mt-auto flex items-center justify-between border-t border-slate-100 pt-2.5 text-[11px] text-slate-400">
                    <span className="font-mono font-semibold text-slate-600">
                      {book.callNumber}
                    </span>
                    <span className="inline-flex items-center gap-1 font-mono">
                      <Eye className="h-3 w-3" aria-hidden="true" />
                      {book.viewCount}
                    </span>
                  </div>
                </Link>
              );
            })}
          </div>

          {/* Pagination */}
          {result.totalPages > 1 && (
            <nav
              aria-label="Navigasi halaman katalog"
              className="flex items-center justify-between rounded-2xl border border-slate-200 bg-white px-4 py-3"
            >
              <Link
                href={buildPageHref(Math.max(1, result.page - 1))}
                aria-disabled={result.page <= 1}
                className={`af-btn-secondary py-2 text-xs ${
                  result.page <= 1 ? "pointer-events-none opacity-40" : ""
                }`}
              >
                <ChevronLeft className="h-4 w-4" aria-hidden="true" />
                Sebelumnya
              </Link>

              <span className="font-mono text-xs font-semibold text-slate-600">
                Halaman {result.page} dari {result.totalPages}
              </span>

              <Link
                href={buildPageHref(Math.min(result.totalPages, result.page + 1))}
                aria-disabled={result.page >= result.totalPages}
                className={`af-btn-secondary py-2 text-xs ${
                  result.page >= result.totalPages ? "pointer-events-none opacity-40" : ""
                }`}
              >
                Berikutnya
                <ChevronRight className="h-4 w-4" aria-hidden="true" />
              </Link>
            </nav>
          )}
        </>
      )}
    </div>
  );
}

