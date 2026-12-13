import { and, eq, isNull } from "drizzle-orm";
import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { FlipbookReaderClient } from "@/components/reader/FlipbookReaderClient";
import { dbRead } from "@/db";
import { academicWorkFiles, academicWorks } from "@/db/schema";
import { getSession } from "@/lib/auth";
import { isThesisAcademicWork } from "@/lib/reader-policy";
import { getWorkTypeLabel } from "@/lib/work-labels";

export const dynamic = "force-dynamic";

const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

interface KaryaReadPageProps {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ fileId?: string }>;
}

export async function generateMetadata({ params }: KaryaReadPageProps): Promise<Metadata> {
  const { id } = await params;
  if (!UUID_REGEX.test(id)) return { title: "Pembaca Dokumen" };

  const [work] = await dbRead
    .select({ title: academicWorks.title })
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
    title: `Baca: ${work.title} — Al Farabi Open Library`,
  };
}

export default async function KaryaReadPage({ params, searchParams }: KaryaReadPageProps) {
  const { id } = await params;
  const { fileId } = await searchParams;

  if (!UUID_REGEX.test(id)) {
    notFound();
  }

  const [session, workRows] = await Promise.all([
    getSession(),
    dbRead
      .select({
        id: academicWorks.id,
        title: academicWorks.title,
        authorName: academicWorks.authorName,
        publishYear: academicWorks.publishYear,
        workType: academicWorks.workType,
      })
      .from(academicWorks)
      .where(
        and(
          eq(academicWorks.id, id),
          eq(academicWorks.status, "APPROVED"),
          isNull(academicWorks.deletedAt)
        )
      )
      .limit(1),
  ]);

  const work = workRows[0];
  if (!work) {
    notFound();
  }

  // Strictly redirect Skripsi, Tesis, and Disertasi back to the standard PDF viewer page
  if (isThesisAcademicWork(work.workType)) {
    redirect(`/karya/${work.id}`);
  }

  if (!session) {
    redirect(`/?auth=login&next=${encodeURIComponent(`/karya/${work.id}/read`)}`);
  }

  let validFileId: string | null = null;
  let sectionTitle: string | null = null;

  if (fileId && UUID_REGEX.test(fileId)) {
    const [fileRow] = await dbRead
      .select({ id: academicWorkFiles.id, sectionLabel: academicWorkFiles.sectionLabel })
      .from(academicWorkFiles)
      .where(and(eq(academicWorkFiles.id, fileId), eq(academicWorkFiles.workId, work.id)))
      .limit(1);
    if (fileRow) {
      validFileId = fileRow.id;
      sectionTitle = fileRow.sectionLabel;
    }
  }

  const pdfApiUrl = validFileId
    ? `/api/reader/pdf?type=work&id=${encodeURIComponent(work.id)}&fileId=${encodeURIComponent(validFileId)}`
    : `/api/reader/pdf?type=work&id=${encodeURIComponent(work.id)}`;

  return (
    <FlipbookReaderClient
      title={work.title}
      subtitle={`${work.authorName} · ${work.publishYear} · ${getWorkTypeLabel(work.workType)}${
        sectionTitle ? ` · ${sectionTitle}` : ""
      }`}
      backHref={`/karya/${work.id}`}
      backLabel="Kembali ke Detail Karya"
      pdfApiUrl={pdfApiUrl}
      fallbackStandardPdfUrl={pdfApiUrl}
    />
  );
}

