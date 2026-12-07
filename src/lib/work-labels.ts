export const WORK_TYPE_LABELS: Record<string, string> = {
  SKRIPSI: "Skripsi",
  TUGAS_AKHIR: "Tugas Akhir",
  MAKALAH: "Makalah",
  ARTIKEL_JURNAL: "Artikel Jurnal",
  PROSIDING: "Prosiding",
  MODUL: "Modul Ajar",
  LAINNYA: "Karya Ilmiah Lainnya",
};

export const WORK_STATUS_LABELS: Record<string, string> = {
  PENDING: "Menunggu Kurasi",
  REVISION: "Perlu Revisi",
  APPROVED: "Disetujui & Terbit",
  REJECTED: "Ditolak",
};

export function getWorkTypeLabel(type: string): string {
  return WORK_TYPE_LABELS[type] ?? type;
}

export function getWorkStatusLabel(status: string): string {
  return WORK_STATUS_LABELS[status] ?? status;
}

export function getWorkStatusBadgeClass(status: string): string {
  switch (status) {
    case "APPROVED":
      return "bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200";
    case "PENDING":
      return "bg-amber-50 text-amber-700 ring-1 ring-amber-200";
    case "REVISION":
      return "bg-sky-50 text-sky-700 ring-1 ring-sky-200";
    default:
      return "bg-rose-50 text-rose-700 ring-1 ring-rose-200";
  }
}

