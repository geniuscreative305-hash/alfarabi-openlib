import { and, eq, isNull, sql } from "drizzle-orm";
import { ArrowLeft, Calendar, Download, Eye, FileText, GraduationCap, Tag, User } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { WorkDetailActions } from "@/components/works/WorkDownloadButton";
import { db } from "@/db";
import { academicWorks } from "@/db/schema";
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

  const [work] = await db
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

  const [work] = await db
    .select()
    .from(academicWorks)
    .where(
      and(
        eq(academicWorks.id, id),
        eq(academicWorks.status, "APPROVED"),
        isNull(academicWorks.deletedAt)
      )
    )
    .limit(1);

  if (!work) notFound();

  await db
    .update(academicWorks)
    .set({ viewCount: sql`${academicWorks.viewCount} + 1` })
    .where(eq(academicWorks.id, id));

  const keywordList = work.keywords
    .split(",")
    .map((k) => k.trim())
    .filter(Boolean);

  return (
    <div className="space-y-6 pb-10">
      <Link
        href="/karya"
        className="inline-flex items-center gap-1.5 text-sm font-semibold text-brand-deep hover:underline"
      >
        <ArrowLeft className="h-4 w-4" aria-hidden="true" />
        Kembali ke Repositori Karya Ilmiah
      </Link>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <article className="af-card p-6 sm:p-8 lg:col-span-8 space-y-5">
          <div className="flex flex-wrap items-center gap-2">
            <span className="rounded-md bg-brand-soft px-2.5 py-1 text-xs font-bold text-brand-deep">
              {getWorkTypeLabel(work.workType)}
            </span>
            <span className="font-mono text-xs font-semibold text-slate-500">
              {work.workCode}
            </span>
            <span className="inline-flex items-center gap-1 text-xs text-slate-500">
              <Eye className="h-3.5 w-3.5" aria-hidden="true" />
              {work.viewCount + 1} dilihat
            </span>
            <span className="inline-flex items-center gap-1 text-xs text-slate-500">
              <Download className="h-3.5 w-3.5" aria-hidden="true" />
              {work.downloadCount} unduhan
            </span>
          </div>

          <h1 className="font-heading text-2xl font-extrabold leading-tight text-slate-900 sm:text-3xl">
            {work.title}
          </h1>

          <div className="grid grid-cols-1 gap-3 rounded-xl border border-slate-100 bg-slate-50/70 p-4 text-xs sm:grid-cols-2 sm:text-sm">
            <div className="flex items-start gap-2">
              <User className="mt-0.5 h-4 w-4 shrink-0 text-brand-deep" aria-hidden="true" />
              <div>
                <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">
                  Penulis
                </p>
                <p className="font-semibold text-slate-900">{work.authorName}</p>
              </div>
            </div>

            <div className="flex items-start gap-2">
              <GraduationCap className="mt-0.5 h-4 w-4 shrink-0 text-brand-deep" aria-hidden="true" />
              <div>
                <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">
                  Program Studi
                </p>
                <p className="font-semibold text-slate-900">
                  {work.prodi || "-"}
                  {work.semester ? ` (${work.semester})` : ""}
                </p>
              </div>
            </div>

            <div className="flex items-start gap-2">
              <Calendar className="mt-0.5 h-4 w-4 shrink-0 text-brand-deep" aria-hidden="true" />
              <div>
                <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">
                  Tahun &amp; Tanggal Terbit
                </p>
                <p className="font-semibold text-slate-900">
                  {work.publishYear} &middot; {formatDateId(work.reviewedAt ?? work.createdAt)}
                </p>
              </div>
            </div>

            {work.advisor && (
              <div className="flex items-start gap-2">
                <FileText className="mt-0.5 h-4 w-4 shrink-0 text-brand-deep" aria-hidden="true" />
                <div>
                  <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">
                    Pembimbing
                  </p>
                  <p className="font-semibold text-slate-900">{work.advisor}</p>
                </div>
              </div>
            )}
          </div>

          <div className="space-y-2">
            <h2 className="font-heading text-base font-bold text-slate-900">Abstrak</h2>
            <p className="whitespace-pre-line text-sm leading-relaxed text-slate-700">
              {work.abstract}
            </p>
          </div>

          {keywordList.length > 0 && (
            <div className="space-y-2 pt-2">
              <h3 className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wide text-slate-500">
                <Tag className="h-3.5 w-3.5" aria-hidden="true" />
                Kata Kunci
              </h3>
              <div className="flex flex-wrap gap-1.5">
                {keywordList.map((kw) => (
                  <Link
                    key={kw}
                    href={`/karya?q=${encodeURIComponent(kw)}`}
                    className="rounded-full bg-brand-soft px-3 py-1 text-xs font-semibold text-brand-deep hover:bg-brand/20"
                  >
                    {kw}
                  </Link>
                ))}
              </div>
            </div>
          )}
        </article>

        <aside className="space-y-4 lg:col-span-4">
          {work.coverUrl && (
            <div className="af-card overflow-hidden p-3">
              <img
                src={work.coverUrl}
                alt={`Sampul ${work.title}`}
                className="h-64 w-full rounded-xl object-cover"
              />
            </div>
          )}

          <div className="af-card p-5">
            <WorkDetailActions
              workId={work.id}
              title={work.title}
              authorName={work.authorName}
              publishYear={work.publishYear}
              workType={work.workType}
              prodi={work.prodi}
            />
          </div>
        </aside>
      </div>
    </div>
  );
}

