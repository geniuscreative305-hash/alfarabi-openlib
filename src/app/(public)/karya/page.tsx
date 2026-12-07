import { BookOpen, Download, Eye, GraduationCap, Search, Upload } from "lucide-react";
import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { isOptimizableBlobUrl } from "@/lib/blob";
import { searchApprovedWorks } from "@/lib/queries";
import { getWorkTypeLabel, PRODI_OPTIONS, WORK_TYPE_LABELS } from "@/lib/work-labels";

export const metadata: Metadata = {
  title: "Repositori Karya Ilmiah",
  description:
    "Kumpulan skripsi, tugas akhir, makalah, dan publikasi mahasiswa terkurasi di Al Farabi Open Library.",
};

export const dynamic = "force-dynamic";

interface WorksPageProps {
  searchParams: Promise<{
    q?: string;
    type?: string;
    prodi?: string;
    year?: string;
    page?: string;
  }>;
}

export default async function AcademicWorksPage({ searchParams }: WorksPageProps) {
  const sp = await searchParams;
  const currentPage = Number.parseInt(sp.page ?? "1", 10) || 1;

  const result = await searchApprovedWorks({
    q: sp.q,
    type: sp.type,
    prodi: sp.prodi,
    year: sp.year,
    page: currentPage,
    pageSize: 12,
  });

  function buildPageHref(page: number) {
    const params = new URLSearchParams();
    if (sp.q) params.set("q", sp.q);
    if (sp.type) params.set("type", sp.type);
    if (sp.prodi) params.set("prodi", sp.prodi);
    if (sp.year) params.set("year", sp.year);
    params.set("page", String(page));
    return `/karya?${params.toString()}`;
  }

  return (
    <div className="space-y-6 pb-10">
      {/* Header Banner */}
      <section className="af-card overflow-hidden">
        <div className="bg-brand-deep px-6 py-7 text-white sm:px-8">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div className="max-w-2xl">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-white/15 px-3 py-1 text-xs font-semibold text-blue-50">
                <GraduationCap className="h-3.5 w-3.5" aria-hidden="true" />
                Repositori Karya Ilmiah Terbuka
              </span>
              <h1 className="mt-3 font-heading text-2xl font-extrabold text-white sm:text-3xl">
                Karya Ilmiah Mahasiswa &amp; Civitas
              </h1>
              <p className="mt-1.5 text-sm text-blue-100">
                Telusuri skripsi, tugas akhir, makalah, dan artikel akademik yang telah melalui kurasi pustakawan.
              </p>
            </div>

            <Link
              href="/dashboard#karya-saya"
              className="inline-flex items-center gap-2 rounded-xl bg-white px-4 py-2.5 text-sm font-bold text-brand-deep shadow-sm transition-colors hover:bg-brand-soft"
            >
              <Upload className="h-4 w-4" aria-hidden="true" />
              Unggah Karya Anda
            </Link>
          </div>
        </div>

        <form action="/karya" method="GET" className="grid grid-cols-1 gap-3 bg-white p-5 sm:grid-cols-12">
          <div className="relative sm:col-span-5">
            <Search
              className="pointer-events-none absolute left-3.5 top-3 h-4 w-4 text-slate-400"
              aria-hidden="true"
            />
            <input
              type="search"
              name="q"
              defaultValue={sp.q ?? ""}
              placeholder="Cari judul, penulis, pembimbing, kata kunci..."
              className="af-input pl-10"
            />
          </div>

          <div className="sm:col-span-3">
            <select name="type" defaultValue={sp.type ?? ""} className="af-input">
              <option value="">Semua Jenis Karya</option>
              {Object.entries(WORK_TYPE_LABELS).map(([key, label]) => (
                <option key={key} value={key}>
                  {label}
                </option>
              ))}
            </select>
          </div>

          <div className="sm:col-span-2">
            <select name="prodi" defaultValue={sp.prodi ?? "all"} className="af-input">
              <option value="all">Semua Prodi</option>
              {PRODI_OPTIONS.map((p) => (
                <option key={p} value={p}>
                  {p}
                </option>
              ))}
            </select>
          </div>

          <div className="flex gap-2 sm:col-span-2">
            <input
              type="number"
              name="year"
              min={2000}
              max={2030}
              defaultValue={sp.year ?? ""}
              placeholder="Tahun"
              className="af-input font-mono"
            />
            <button type="submit" className="af-btn-primary shrink-0 px-4">
              Cari
            </button>
          </div>
        </form>
      </section>

      {/* Results Count */}
      <div className="flex items-center justify-between text-xs text-slate-600 sm:text-sm">
        <p>
          Menampilkan{" "}
          <span className="font-mono font-bold text-slate-900">{result.items.length}</span> dari{" "}
          <span className="font-mono font-bold text-slate-900">{result.totalItems}</span> karya
          ilmiah terpublikasi.
        </p>
        {(sp.q || sp.type || (sp.prodi && sp.prodi !== "all") || sp.year) && (
          <Link href="/karya" className="font-semibold text-brand-deep hover:underline">
            Reset Filter
          </Link>
        )}
      </div>

      {/* Grid */}
      {result.items.length === 0 ? (
        <div className="af-card p-10 text-center">
          <BookOpen className="mx-auto h-9 w-9 text-slate-300" aria-hidden="true" />
          <h2 className="mt-3 font-heading text-lg font-bold text-slate-900">
            Belum ada karya ilmiah yang cocok
          </h2>
          <p className="mt-1 text-sm text-slate-600">
            Coba ubah kata kunci pencarian atau jadilah kontributor pertama melalui Dasbor Anggota.
          </p>
          <div className="mt-4">
            <Link href="/dashboard#karya-saya" className="af-btn-primary">
              Unggah Karya Ilmiah
            </Link>
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
          {result.items.map((work) => (
            <Link
              key={work.id}
              href={`/karya/${work.id}`}
              className="af-card group flex flex-col justify-between p-5 transition-all hover:-translate-y-0.5 hover:border-brand/50 hover:shadow-md"
            >
              <div>
                <div className="flex items-center justify-between gap-2">
                  <span className="rounded-md bg-brand-soft px-2.5 py-0.5 text-[11px] font-bold text-brand-deep">
                    {getWorkTypeLabel(work.workType)}
                  </span>
                  <span className="font-mono text-xs font-semibold text-slate-500">
                    {work.publishYear}
                  </span>
                </div>

                {work.coverUrl && (
                  <div className="relative mt-3 h-36 w-full overflow-hidden rounded-xl border border-slate-100 bg-slate-50">
                    <Image
                      src={work.coverUrl}
                      alt={work.title}
                      fill
                      sizes="(max-width: 768px) 100vw, (max-width: 1024px) 50vw, 360px"
                      quality={75}
                      unoptimized={!isOptimizableBlobUrl(work.coverUrl)}
                      className="object-cover transition-transform duration-300 group-hover:scale-105"
                    />
                  </div>
                )}

                <h2 className="mt-3 line-clamp-2 font-heading text-base font-bold text-slate-900 group-hover:text-brand-deep">
                  {work.title}
                </h2>
                <p className="mt-1 text-xs font-medium text-slate-600">
                  {work.authorName}
                  {work.prodi ? ` · ${work.prodi}` : ""}
                </p>
                <p className="mt-2 line-clamp-3 text-xs leading-relaxed text-slate-600">
                  {work.abstract}
                </p>
              </div>

              <div className="mt-4 flex items-center justify-between border-t border-slate-100 pt-3 text-[11px] text-slate-500">
                <span className="font-mono">{work.workCode}</span>
                <div className="flex items-center gap-3">
                  <span className="inline-flex items-center gap-1">
                    <Eye className="h-3.5 w-3.5" aria-hidden="true" />
                    {work.viewCount}
                  </span>
                  <span className="inline-flex items-center gap-1">
                    <Download className="h-3.5 w-3.5" aria-hidden="true" />
                    {work.downloadCount}
                  </span>
                </div>
              </div>
            </Link>
          ))}
        </div>
      )}

      {/* Pagination */}
      {result.totalPages > 1 && (
        <div className="flex items-center justify-center gap-2 pt-2">
          {result.page > 1 && (
            <Link href={buildPageHref(result.page - 1)} className="af-btn-secondary text-xs">
              Sebelumnya
            </Link>
          )}
          <span className="font-mono text-xs font-semibold text-slate-600">
            Halaman {result.page} / {result.totalPages}
          </span>
          {result.page < result.totalPages && (
            <Link href={buildPageHref(result.page + 1)} className="af-btn-secondary text-xs">
              Berikutnya
            </Link>
          )}
        </div>
      )}
    </div>
  );
}

