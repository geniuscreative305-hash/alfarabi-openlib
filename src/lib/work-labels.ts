export const PRODI_OPTIONS = ["PIAUD", "MPI", "BKPI", "MBS", "HKI"] as const;

export const PRODI_CODE_MAP: Record<string, string> = {
  "1": "PIAUD",
  "2": "MPI",
  "3": "BKPI",
  "4": "MBS",
  "5": "HKI",
};

export const WORK_TYPE_LABELS: Record<string, string> = {
  SKRIPSI: "Skripsi",
  TESIS: "Tesis",
  DISERTASI: "Disertasi",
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

export const THESIS_WORK_TYPES = new Set(["SKRIPSI", "TESIS", "DISERTASI", "TUGAS_AKHIR"]);

export interface WorkFilePreset {
  code: string;
  order: number;
  label: string;
  defaultFileName: string;
  requiredForThesis: boolean;
}

export const WORK_FILE_PRESETS: WorkFilePreset[] = [
  {
    code: "01_COVER",
    order: 1,
    label: "01. Cover",
    defaultFileName: "cover.pdf",
    requiredForThesis: true,
  },
  {
    code: "02_DISCLAIMER",
    order: 2,
    label: "02. Pernyataan Orisinalitas / Disclaimer",
    defaultFileName: "disclaimer.pdf",
    requiredForThesis: false,
  },
  {
    code: "03_PENGESAHAN",
    order: 3,
    label: "03. Lembar Pengesahan",
    defaultFileName: "lembar_pengesahan.pdf",
    requiredForThesis: false,
  },
  {
    code: "04_ABSTRAK_ID",
    order: 4,
    label: "04. Abstrak (Indonesia)",
    defaultFileName: "abstrak_indonesia.pdf",
    requiredForThesis: true,
  },
  {
    code: "05_ABSTRACT_EN",
    order: 5,
    label: "05. Abstract (English)",
    defaultFileName: "abstract_english.pdf",
    requiredForThesis: false,
  },
  {
    code: "06_KATA_PENGANTAR",
    order: 6,
    label: "06. Kata Pengantar",
    defaultFileName: "kata_pengantar.pdf",
    requiredForThesis: false,
  },
  {
    code: "07_DAFTAR_ISI",
    order: 7,
    label: "07. Daftar Isi",
    defaultFileName: "daftar_isi.pdf",
    requiredForThesis: true,
  },
  {
    code: "08_DAFTAR_GAMBAR_TABEL",
    order: 8,
    label: "08. Daftar Gambar, Tabel & Lampiran",
    defaultFileName: "daftar_gambar_tabel.pdf",
    requiredForThesis: false,
  },
  {
    code: "09_BAB_1",
    order: 9,
    label: "09. BAB I - Pendahuluan / Latar Belakang",
    defaultFileName: "bab1_latar_belakang.pdf",
    requiredForThesis: true,
  },
  {
    code: "10_BAB_2",
    order: 10,
    label: "10. BAB II - Tinjauan Pustaka",
    defaultFileName: "bab2.pdf",
    requiredForThesis: false,
  },
  {
    code: "11_BAB_3",
    order: 11,
    label: "11. BAB III - Metodologi Penelitian",
    defaultFileName: "bab3.pdf",
    requiredForThesis: false,
  },
  {
    code: "12_BAB_4",
    order: 12,
    label: "12. BAB IV - Hasil & Pembahasan",
    defaultFileName: "bab4.pdf",
    requiredForThesis: false,
  },
  {
    code: "13_BAB_5",
    order: 13,
    label: "13. BAB V - Penutup / Kesimpulan",
    defaultFileName: "bab5.pdf",
    requiredForThesis: false,
  },
  {
    code: "14_DAFTAR_PUSTAKA",
    order: 14,
    label: "14. Daftar Pustaka",
    defaultFileName: "daftar_pustaka.pdf",
    requiredForThesis: false,
  },
  {
    code: "15_LAMPIRAN",
    order: 15,
    label: "15. Lampiran",
    defaultFileName: "lampiran.pdf",
    requiredForThesis: false,
  },
  {
    code: "16_JURNAL_PRESENTASI",
    order: 16,
    label: "16. Jurnal / Materi Presentasi",
    defaultFileName: "jurnal_presentasi.pdf",
    requiredForThesis: false,
  },
  {
    code: "17_FULLTEXT",
    order: 17,
    label: "17. Naskah Utama / Full Text",
    defaultFileName: "naskah_utama.pdf",
    requiredForThesis: false,
  },
];

export const REQUIRED_THESIS_SECTION_CODES = WORK_FILE_PRESETS.filter(
  (p) => p.requiredForThesis
).map((p) => p.code);

export function isThesisWorkType(workType: string): boolean {
  return THESIS_WORK_TYPES.has(workType);
}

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
