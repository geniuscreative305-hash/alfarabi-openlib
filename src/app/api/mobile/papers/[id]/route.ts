import { and, asc, desc, eq, isNull, ne } from "drizzle-orm";
import { dbRead } from "@/db";
import { academicWorkFiles, academicWorks } from "@/db/schema";
import { isValidUuid, mobileError, mobileOk } from "@/lib/mobile-api";

const WORK_TYPE_LABELS: Record<string, string> = {
  SKRIPSI: "Skripsi",
  TESIS: "Tesis",
  DISERTASI: "Disertasi",
  TUGAS_AKHIR: "Tugas Akhir",
  MAKALAH: "Makalah",
  ARTIKEL_JURNAL: "Artikel Jurnal",
  PROSIDING: "Prosiding",
  MODUL: "Modul",
  LAINNYA: "Lainnya",
};

export async function GET(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    if (!isValidUuid(id)) {
      return mobileError("INVALID_ID", "ID karya ilmiah tidak valid.", { status: 400 });
    }

    const rows = await dbRead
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

    const work = rows[0];
    if (!work) {
      return mobileError("NOT_FOUND", "Karya ilmiah tidak ditemukan.", { status: 404 });
    }

    const [files, related] = await Promise.all([
      dbRead
        .select({
          id: academicWorkFiles.id,
          sectionCode: academicWorkFiles.sectionCode,
          sectionLabel: academicWorkFiles.sectionLabel,
          fileName: academicWorkFiles.fileName,
          fileUrl: academicWorkFiles.fileUrl,
          sortOrder: academicWorkFiles.sortOrder,
        })
        .from(academicWorkFiles)
        .where(eq(academicWorkFiles.workId, work.id))
        .orderBy(asc(academicWorkFiles.sortOrder), asc(academicWorkFiles.createdAt)),
      dbRead
        .select({
          id: academicWorks.id,
          workCode: academicWorks.workCode,
          title: academicWorks.title,
          authorName: academicWorks.authorName,
          prodi: academicWorks.prodi,
          workType: academicWorks.workType,
          publishYear: academicWorks.publishYear,
        })
        .from(academicWorks)
        .where(
          and(
            eq(academicWorks.status, "APPROVED"),
            isNull(academicWorks.deletedAt),
            eq(academicWorks.workType, work.workType),
            ne(academicWorks.id, work.id)
          )
        )
        .orderBy(desc(academicWorks.publishYear), desc(academicWorks.createdAt))
        .limit(5),
    ]);

    return mobileOk({
      paper: {
        id: work.id,
        workCode: work.workCode,
        title: work.title,
        authorName: work.authorName,
        authorNim: work.authorNim,
        prodi: work.prodi,
        semester: work.semester,
        workType: work.workType,
        workTypeLabel: WORK_TYPE_LABELS[work.workType] ?? work.workType,
        publishYear: work.publishYear,
        advisor: work.advisor,
        keywords: work.keywords,
        abstract: work.abstract,
        fileUrl: work.fileUrl,
        coverUrl: work.coverUrl,
        viewCount: work.viewCount,
        downloadCount: work.downloadCount,
        aiResume: work.aiResume,
        files,
      },
      relatedPapers: related.map((r) => ({
        ...r,
        workTypeLabel: WORK_TYPE_LABELS[r.workType] ?? r.workType,
      })),
    });
  } catch (err) {
    console.error("[GET /api/mobile/papers/[id]] Error:", err);
    return mobileError("SERVER_ERROR", "Gagal memuat detail karya ilmiah.", { status: 500 });
  }
}

