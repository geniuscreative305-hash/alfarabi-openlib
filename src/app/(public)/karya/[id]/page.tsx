import { and, asc, desc, eq, isNull, ne, sql } from "drizzle-orm";
import {
  BookOpen,
  CheckCircle2,
  ChevronRight,
  Eye,
  FileText,
  Home,
  Info,
  Tag,
  User,
} from "lucide-react";
import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import { WorkAiSection } from "@/components/works/WorkAiSection";
import { WorkCitationCard } from "@/components/works/WorkCitationCard";
import { WorkDigitalFilesCard } from "@/components/works/WorkDigitalFilesCard";
import { db, dbRead } from "@/db";
import { academicWorkFiles, academicWorks, workComparisons } from "@/db/schema";
import { getSession } from "@/lib/auth";
import { isOptimizableBlobUrl } from "@/lib/blob";
import { formatDateId } from "@/lib/format";
import { getWorkTypeLabel } from "@/lib/work-labels";

export const dynamic = "force-dynamic";

interface WorkDetailPageProps {
  params: Promise<{ id: string }>;
}

const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export async function generateMetadata({ params }: WorkDetailPageProps): Promise<Metadata> {
  const { id } = await params;
  if (!UUID_REGEX.test(id)) return { title: "Karya Tidak Ditemukan" };

  const [work] = await dbRead
    .select({ title: academicWorks.title, abstract: academicWorks.abstract })
    .from(academicWorks)
    .where(
      and(
        eq(academicWorks.id, id),
        eq(academicWorks.status, "APPROVED"),
        isNull(academicWorks.deletedAt)
      )
    )
    .limit(1);

  if (!work) return { title: "Karya Tidak Ditemukan" };
  return {
    title: work.title,
    description: work.abstract.slice(0, 160),
  };
}

export default async function AcademicWorkDetailPage({ params }: WorkDetailPageProps) {
  const { id } = await params;
  if (!UUID_REGEX.test(id)) notFound();

  const [session, workRows, fileRows, comparisonRows, otherWorks] = await Promise.all([
    getSession(),
    dbRead
      .select()
      .from(academicWorks)
      .where(
        and(
          eq(academicWorks.id, id),
          eq(academicWorks.status, "APPROVED"),
          isNull(academicWorks.deletedAt)
        )
      )
      .limit(1),
    dbRead
      .select({
        id: academicWorkFiles.id,
        sectionLabel: academicWorkFiles.sectionLabel,
        fileName: academicWorkFiles.fileName,
        downloadCount: academicWorkFiles.downloadCount,
      })
      .from(academicWorkFiles)
      .where(eq(academicWorkFiles.workId, id))
      .orderBy(asc(academicWorkFiles.sortOrder)),
    dbRead
      .select({
        id: workComparisons.id,
        targetWorkId: workComparisons.targetWorkId,
        targetTitle: academicWorks.title,
        targetAuthor: academicWorks.authorName,
        targetYear: academicWorks.publishYear,
        comparison: workComparisons.comparison,
        createdAt: workComparisons.createdAt,
      })
      .from(workComparisons)
      .innerJoin(academicWorks, eq(workComparisons.targetWorkId, academicWorks.id))
      .where(eq(workComparisons.sourceWorkId, id))
      .orderBy(desc(workComparisons.createdAt))
      .limit(10),
    dbRead
      .select({
        id: academicWorks.id,
        workCode: academicWorks.workCode,
        title: academicWorks.title,
        authorName: academicWorks.authorName,
        publishYear: academicWorks.publishYear,
        workType: academicWorks.workType,
      })
      .from(academicWorks)
      .where(
        and(
          eq(academicWorks.status, "APPROVED"),
          isNull(academicWorks.deletedAt),
          ne(academicWorks.id, id)
        )
      )
      .orderBy(desc(academicWorks.createdAt))
      .limit(30),
  ]);

  const work = workRows[0];
  if (!work) notFound();

  // Increment view counter cleanly
  void db
    .update(academicWorks)
    .set({ viewCount: sql`${academicWorks.viewCount} + 1` })
    .where(eq(academicWorks.id, id))
    .catch(() => {});

  const isLoggedIn = Boolean(session);

  // Never include fileUrl in client props!
  const publicFiles =
    fileRows.length > 0
      ? fileRows
      : [
          {
            id: null,
            sectionLabel: "01. Naskah Utama Karya Ilmiah",
            fileName: "dokumen_karya.pdf",
            downloadCount: work.downloadCount,
          },
        ];

  const keywordList = work.keywords
    .split(",")
    .map((k) => k.trim())
    .filter(Boolean);

  return (
    <div className="space-y-6 pb-12">
      {/* Breadcrumb */}
      <nav aria-label="Breadcrumb" className="flex flex-wrap items-center gap-1.5 text-xs text-slate-500">
        <Link href="/" className="inline-flex items-center gap-1 hover:text-brand-deep">
          <Home className="h-3.5 w-3.5" aria-hidden="true" />
          Beranda
        </Link>
        <ChevronRight className="h-3.5 w-3.5 text-slate-400" aria-hidden="true" />
        <Link href="/karya" className="hover:text-brand-deep">
          Karya Ilmiah
        </Link>
        <ChevronRight className="h-3.5 w-3.5 text-slate-400" aria-hidden="true" />
        <span className="font-semibold text-slate-800">Detail Karya</span>
      </nav>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* LEFT COLUMN: Cover + Availability + File Digital List */}
        <aside className="space-y-4 lg:col-span-4">
          <div className="af-card p-4 space-y-3">
            {work.coverUrl ? (
              <div className="relative aspect-[3/4] w-full overflow-hidden rounded-xl border border-slate-100 bg-slate-50">
                <Image
                  src={work.coverUrl}
                  alt={`Sampul ${work.title}`}
                  fill
                  priority
                  sizes="(max-width: 1024px) 100vw, 360px"
                  quality={80}
                  unoptimized={!isOptimizableBlobUrl(work.coverUrl)}
                  className="object-cover"
                />
              </div>
            ) : (
              <div className="flex aspect-[3/4] w-full flex-col justify-between rounded-xl bg-gradient-to-br from-brand-deep via-[#1a5fb0] to-[#134685] p-6 text-white shadow-inner">
                <div className="flex items-center justify-between text-[11px] font-semibold text-blue-100">
                  <span className="rounded-md bg-white/15 px-2 py-0.5 uppercase tracking-wider">
                    {getWorkTypeLabel(work.workType)}
                  </span>
                  <span className="font-mono">{work.publishYear}</span>
                </div>
                <div className="space-y-2">
                  <BookOpen className="h-8 w-8 text-blue-200" aria-hidden="true" />
                  <p className="line-clamp-4 font-heading text-lg font-extrabold leading-snug text-white">
                    {work.title}
                  </p>
                  <p className="text-xs font-medium text-blue-100">{work.authorName}</p>
                </div>
                <div className="border-t border-white/15 pt-3 font-mono text-[11px] text-blue-100">
                  {work.workCode} &middot; Al Farabi Open Library
                </div>
              </div>
            )}

            <div className="flex items-center justify-center gap-1.5 rounded-xl bg-emerald-50 px-3 py-2 text-xs font-bold text-emerald-700 ring-1 ring-emerald-200/80">
              <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
              Tersedia Digital ({publicFiles.length} berkas)
            </div>
          </div>

          <WorkDigitalFilesCard
            workId={work.id}
            workType={work.workType}
            isLoggedIn={isLoggedIn}
            files={publicFiles}
          />
        </aside>

        {/* RIGHT COLUMN: Title, Abstract, Metadata Grid, Citations, AI Resume & Comparison */}
        <div className="space-y-5 lg:col-span-8">
          {/* Header Title Card */}
          <header className="af-card p-6 sm:p-7 space-y-2.5">
            <h1 className="font-heading text-xl font-extrabold leading-snug text-slate-900 sm:text-2xl">
              {work.title}
            </h1>
            <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
              {work.authorName} &middot; {work.publishYear}
            </p>
            <div className="flex flex-wrap items-center gap-3 pt-1 text-xs text-slate-500">
              <span className="inline-flex items-center gap-1">
                <Eye className="h-3.5 w-3.5 text-brand-deep" aria-hidden="true" />
                Dilihat {(work.viewCount + 1).toLocaleString("id-ID")} kali
              </span>
              <span className="rounded-md bg-brand-soft px-2 py-0.5 font-semibold text-brand-deep">
                {getWorkTypeLabel(work.workType)}
              </span>
            </div>
          </header>

          {/* Abstract Card */}
          <section className="af-card p-6 sm:p-7 space-y-3">
            <div className="flex items-center gap-2 border-b border-slate-100 pb-3">
              <FileText className="h-4 w-4 text-brand-deep" aria-hidden="true" />
              <h2 className="font-heading text-base font-extrabold text-slate-900">Abstrak</h2>
            </div>
            <p className="whitespace-pre-line text-sm leading-relaxed text-slate-700">
              {work.abstract}
            </p>

            {keywordList.length > 0 && (
              <div className="flex flex-wrap items-center gap-1.5 pt-2">
                <span className="mr-1 inline-flex items-center gap-1 text-xs font-semibold text-slate-500">
                  <Tag className="h-3.5 w-3.5" aria-hidden="true" />
                  Kata Kunci:
                </span>
                {keywordList.map((kw) => (
                  <Link
                    key={kw}
                    href={`/karya?q=${encodeURIComponent(kw)}`}
                    className="rounded-full bg-brand-soft px-2.5 py-0.5 text-xs font-semibold text-brand-deep hover:bg-brand/20"
                  >
                    {kw}
                  </Link>
                ))}
              </div>
            )}
          </section>

          {/* Detail Penulis & Informasi Koleksi */}
          <section className="grid grid-cols-1 gap-4 md:grid-cols-2">
            <div className="af-card p-5 space-y-3">
              <div className="flex items-center gap-2 border-b border-slate-100 pb-2.5">
                <User className="h-4 w-4 text-brand-deep" aria-hidden="true" />
                <h2 className="font-heading text-sm font-extrabold text-slate-900">
                  Detail Penulis
                </h2>
              </div>
              <dl className="space-y-2 text-xs">
                <div className="flex justify-between gap-3">
                  <dt className="text-slate-500">Nama</dt>
                  <dd className="text-right font-semibold text-slate-900">{work.authorName}</dd>
                </div>
                <div className="flex justify-between gap-3">
                  <dt className="text-slate-500">Program Studi</dt>
                  <dd className="text-right font-semibold text-slate-900">{work.prodi || "-"}</dd>
                </div>
                {work.semester && (
                  <div className="flex justify-between gap-3">
                    <dt className="text-slate-500">Semester</dt>
                    <dd className="text-right font-semibold text-slate-900">{work.semester}</dd>
                  </div>
                )}
                <div className="flex justify-between gap-3">
                  <dt className="text-slate-500">Pembimbing</dt>
                  <dd className="text-right font-semibold text-slate-900">{work.advisor || "-"}</dd>
                </div>
                <div className="flex justify-between gap-3">
                  <dt className="text-slate-500">Tanggal Terbit</dt>
                  <dd className="text-right font-semibold text-slate-900">
                    {formatDateId(work.reviewedAt ?? work.createdAt)}
                  </dd>
                </div>
              </dl>
            </div>

            <div className="af-card p-5 space-y-3">
              <div className="flex items-center gap-2 border-b border-slate-100 pb-2.5">
                <Info className="h-4 w-4 text-brand-deep" aria-hidden="true" />
                <h2 className="font-heading text-sm font-extrabold text-slate-900">
                  Informasi Koleksi
                </h2>
              </div>
              <dl className="space-y-2 text-xs">
                <div className="flex justify-between gap-3">
                  <dt className="text-slate-500">Kode</dt>
                  <dd className="font-mono font-semibold text-slate-900">{work.workCode}</dd>
                </div>
                <div className="flex justify-between gap-3">
                  <dt className="text-slate-500">Jenis</dt>
                  <dd className="text-right font-semibold text-slate-900">
                    Karya Ilmiah · {getWorkTypeLabel(work.workType)}
                  </dd>
                </div>
                <div className="flex justify-between gap-3">
                  <dt className="text-slate-500">Tahun</dt>
                  <dd className="font-mono font-semibold text-slate-900">{work.publishYear}</dd>
                </div>
                <div className="flex justify-between gap-3">
                  <dt className="text-slate-500">Format</dt>
                  <dd>
                    <span className="rounded bg-brand-soft px-2 py-0.5 text-[11px] font-bold text-brand-deep">
                      Digital (Multi-File)
                    </span>
                  </dd>
                </div>
                <div className="flex justify-between gap-3">
                  <dt className="text-slate-500">Total Unduhan</dt>
                  <dd className="font-mono font-semibold text-slate-900">
                    {work.downloadCount} kali
                  </dd>
                </div>
              </dl>
            </div>
          </section>

          {/* Cara Sitasi + RIS & BibTeX */}
          <WorkCitationCard
            workId={work.id}
            workCode={work.workCode}
            title={work.title}
            authorName={work.authorName}
            publishYear={work.publishYear}
            workType={work.workType}
            prodi={work.prodi}
            keywords={work.keywords}
            abstract={work.abstract}
          />

          {/* Resume AI & Komparasi AI */}
          <WorkAiSection
            workId={work.id}
            workTitle={work.title}
            isLoggedIn={isLoggedIn}
            initialResume={work.aiResume ?? null}
            comparableWorks={otherWorks}
            initialComparisons={comparisonRows.map((c) => ({
              ...c,
              createdAt: c.createdAt.toISOString(),
            }))}
          />
        </div>
      </div>
    </div>
  );
}
