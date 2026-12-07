import { asc, desc, eq, inArray, isNull } from "drizzle-orm";
import type { Metadata } from "next";
import { WorksManager } from "@/components/admin/WorksManager";
import { dbRead as db } from "@/db";
import { academicWorkFiles, academicWorks, users } from "@/db/schema";
import { requireRole } from "@/lib/auth";

export const metadata: Metadata = {
  title: "Moderasi Karya Mahasiswa",
};

export const dynamic = "force-dynamic";

export default async function AdminWorksPage() {
  await requireRole(["ADMIN", "STAFF"], { redirectTo: "/dashboard" });

  const rows = await db
    .select({
      id: academicWorks.id,
      workCode: academicWorks.workCode,
      authorName: academicWorks.authorName,
      authorNim: academicWorks.authorNim,
      prodi: academicWorks.prodi,
      semester: academicWorks.semester,
      workType: academicWorks.workType,
      title: academicWorks.title,
      abstract: academicWorks.abstract,
      keywords: academicWorks.keywords,
      advisor: academicWorks.advisor,
      publishYear: academicWorks.publishYear,
      fileUrl: academicWorks.fileUrl,
      coverUrl: academicWorks.coverUrl,
      status: academicWorks.status,
      reviewerNote: academicWorks.reviewerNote,
      viewCount: academicWorks.viewCount,
      downloadCount: academicWorks.downloadCount,
      createdAt: academicWorks.createdAt,
      submitterCode: users.memberCode,
    })
    .from(academicWorks)
    .innerJoin(users, eq(academicWorks.userId, users.id))
    .where(isNull(academicWorks.deletedAt))
    .orderBy(desc(academicWorks.createdAt));

  const workIds = rows.map((r) => r.id);
  const allFiles =
    workIds.length > 0
      ? await db
          .select()
          .from(academicWorkFiles)
          .where(inArray(academicWorkFiles.workId, workIds))
          .orderBy(asc(academicWorkFiles.sortOrder))
      : [];

  const filesMap = new Map<
    string,
    Array<{
      sectionCode: string;
      sectionLabel: string;
      fileName: string;
      fileUrl: string;
      sortOrder: number;
    }>
  >();
  for (const f of allFiles) {
    const arr = filesMap.get(f.workId) ?? [];
    arr.push({
      sectionCode: f.sectionCode,
      sectionLabel: f.sectionLabel,
      fileName: f.fileName,
      fileUrl: f.fileUrl,
      sortOrder: f.sortOrder,
    });
    filesMap.set(f.workId, arr);
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-heading text-2xl font-extrabold text-slate-900">
          Karya Ilmiah &amp; Moderasi Repositori
        </h1>
        <p className="mt-1 text-sm text-slate-600">
          Kurasi karya yang diunggah mahasiswa (setujui, minta revisi, atau tolak) serta unggah atau sunting berkas karya ilmiah per bagian secara langsung.
        </p>
      </div>

      <WorksManager
        works={rows.map((r) => ({
          ...r,
          files: filesMap.get(r.id) ?? [
            {
              sectionCode: "17_FULLTEXT",
              sectionLabel: "17. Naskah Utama / Full Text",
              fileName: "naskah_utama.pdf",
              fileUrl: r.fileUrl,
              sortOrder: 17,
            },
          ],
          createdAt: r.createdAt.toISOString(),
        }))}
      />
    </div>
  );
}
