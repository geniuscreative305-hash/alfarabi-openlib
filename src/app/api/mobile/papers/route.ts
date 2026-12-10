import { mobileError, mobileOk } from "@/lib/mobile-api";
import { searchApprovedWorks } from "@/lib/queries";
import { academicWorkTypeValues } from "@/lib/validators";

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

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const q = searchParams.get("q") ?? undefined;
    const type = searchParams.get("type") ?? searchParams.get("category") ?? undefined;
    const prodi = searchParams.get("prodi") ?? undefined;
    const year = searchParams.get("year") ?? undefined;

    const rawPage = Number.parseInt(searchParams.get("page") ?? "1", 10);
    const rawLimit = Number.parseInt(searchParams.get("limit") ?? "12", 10);
    const page = Number.isNaN(rawPage) ? 1 : Math.max(1, rawPage);
    const limit = Number.isNaN(rawLimit) ? 12 : Math.min(24, Math.max(6, rawLimit));

    const result = await searchApprovedWorks({
      q,
      type,
      prodi,
      year,
      page,
      pageSize: limit,
    });

    return mobileOk(
      {
        items: result.items.map((w) => ({
          id: w.id,
          workCode: w.workCode,
          title: w.title,
          authorName: w.authorName,
          authorNim: w.authorNim,
          prodi: w.prodi,
          semester: w.semester,
          workType: w.workType,
          workTypeLabel: WORK_TYPE_LABELS[w.workType] ?? w.workType,
          publishYear: w.publishYear,
          advisor: w.advisor,
          keywords: w.keywords,
          abstract: w.abstract,
          fileUrl: w.fileUrl,
          coverUrl: w.coverUrl,
          viewCount: w.viewCount,
          downloadCount: w.downloadCount,
        })),
        types: academicWorkTypeValues.map((value) => ({
          value,
          label: WORK_TYPE_LABELS[value] ?? value,
        })),
      },
      {
        meta: {
          page: result.page,
          limit: result.pageSize,
          total: result.totalItems,
          totalPages: result.totalPages,
        },
      }
    );
  } catch (err) {
    console.error("[GET /api/mobile/papers] Error:", err);
    return mobileError("SERVER_ERROR", "Gagal memuat daftar karya ilmiah.", { status: 500 });
  }
}

