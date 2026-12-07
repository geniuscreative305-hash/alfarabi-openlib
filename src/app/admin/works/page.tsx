import { desc, eq, isNull } from "drizzle-orm";
import type { Metadata } from "next";
import { WorksManager } from "@/components/admin/WorksManager";
import { dbRead as db } from "@/db";
import { academicWorks, users } from "@/db/schema";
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

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-heading text-2xl font-extrabold text-slate-900">
          Karya Ilmiah &amp; Moderasi Repositori
        </h1>
        <p className="mt-1 text-sm text-slate-600">
          Kurasi karya yang diunggah mahasiswa (setujui, minta revisi, atau tolak) serta unggah atau sunting karya ilmiah secara langsung.
        </p>
      </div>

      <WorksManager
        works={rows.map((r) => ({
          ...r,
          createdAt: r.createdAt.toISOString(),
        }))}
      />
    </div>
  );
}

