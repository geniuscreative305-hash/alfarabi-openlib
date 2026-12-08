import { z } from "zod";
import { isSafeLinkUrl, isStrictHttpsUrl } from "./security";

const optionalHttpsSchema = z
  .string()
  .trim()
  .optional()
  .nullable()
  .refine((v) => !v || isStrictHttpsUrl(v), {
    message: "URL eksternal wajib diawali https:// yang valid.",
  });

const optionalLinkSchema = z
  .string()
  .trim()
  .optional()
  .nullable()
  .refine((v) => !v || isSafeLinkUrl(v), {
    message: "Tautan wajib berupa path internal (/...) atau URL https:// yang valid.",
  });

const timeHHmmSchema = z
  .string()
  .trim()
  .regex(/^([01]\d|2[0-3]):[0-5]\d$/, "Format jam wajib HH:mm (contoh 09:00).");

export const loginSchema = z.object({
  identifier: z
    .string()
    .trim()
    .min(3, "Masukkan NIM, email, atau username Anda.")
    .max(120, "Pengenal akun terlalu panjang."),
  password: z.string().min(1, "Kata sandi wajib diisi.").max(128),
});

export const changePasswordSchema = z
  .object({
    currentPassword: z.string().min(1, "Kata sandi saat ini wajib diisi.").max(128),
    newPassword: z
      .string()
      .min(10, "Kata sandi baru minimal 10 karakter.")
      .max(128, "Kata sandi baru maksimal 128 karakter.")
      .regex(/[A-Z]/, "Kata sandi baru wajib mengandung minimal 1 huruf besar.")
      .regex(/[a-z]/, "Kata sandi baru wajib mengandung minimal 1 huruf kecil.")
      .regex(/[0-9]/, "Kata sandi baru wajib mengandung minimal 1 angka.")
      .refine((v) => v !== "12345678", "Kata sandi baru tidak boleh sama dengan kata sandi bawaan."),
    confirmPassword: z.string(),
  })
  .refine((data) => data.newPassword === data.confirmPassword, {
    message: "Konfirmasi kata sandi baru tidak cocok.",
    path: ["confirmPassword"],
  })
  .refine((data) => data.newPassword !== data.currentPassword, {
    message: "Kata sandi baru harus berbeda dari kata sandi saat ini.",
    path: ["newPassword"],
  });

export const signupSchema = z
  .object({
    fullName: z
      .string()
      .trim()
      .min(3, "Nama lengkap minimal 3 karakter.")
      .max(100, "Nama lengkap maksimal 100 karakter."),
    username: z
      .string()
      .trim()
      .toLowerCase()
      .min(4, "Username minimal 4 karakter.")
      .max(32, "Username maksimal 32 karakter.")
      .regex(/^[a-z0-9._-]+$/, "Username hanya boleh huruf kecil, angka, titik, garis bawah, atau strip."),
    email: z.string().trim().toLowerCase().email("Format email tidak valid.").max(120),
    password: z
      .string()
      .min(10, "Kata sandi minimal 10 karakter.")
      .max(128, "Kata sandi maksimal 128 karakter.")
      .regex(/[A-Z]/, "Kata sandi wajib mengandung minimal 1 huruf besar.")
      .regex(/[a-z]/, "Kata sandi wajib mengandung minimal 1 huruf kecil.")
      .regex(/[0-9]/, "Kata sandi wajib mengandung minimal 1 angka."),
    confirmPassword: z.string(),
  })
  .refine((data) => data.password === data.confirmPassword, {
    message: "Konfirmasi kata sandi tidak cocok.",
    path: ["confirmPassword"],
  });

export const bookFormSchema = z
  .object({
    id: z.string().uuid().optional(),
    catalogCode: z.string().trim().max(40).optional(),
    isbn: z.string().trim().max(32).default(""),
    title: z.string().trim().min(2, "Judul buku wajib diisi.").max(220),
    author: z.string().trim().min(2, "Nama penulis wajib diisi.").max(160),
    publisher: z.string().trim().min(2, "Nama penerbit wajib diisi.").max(160),
    publishYear: z.coerce
      .number()
      .int()
      .min(1800, "Tahun terbit tidak valid.")
      .max(new Date().getFullYear() + 1, "Tahun terbit melebihi batas wajar."),
    callNumber: z.string().trim().min(2, "Nomor panggil (Call Number) wajib diisi.").max(64),
    categoryId: z.coerce.number().int().positive("Pilih kategori koleksi."),
    format: z.enum(["PHYSICAL", "EBOOK", "HYBRID"]),
    totalCopies: z.coerce.number().int().min(0, "Jumlah eksemplar tidak boleh negatif.").max(500),
    availableCopies: z.coerce.number().int().min(0, "Eksemplar tersedia tidak boleh negatif.").max(500),
    coverUrl: optionalHttpsSchema,
    ebookUrl: optionalHttpsSchema,
    synopsis: z.string().trim().max(3000).default(""),
    language: z.string().trim().min(2).max(50).default("Indonesia"),
  })
  .refine((data) => data.availableCopies <= data.totalCopies, {
    message: "Jumlah tersedia tidak boleh melebihi total eksemplar.",
    path: ["availableCopies"],
  })
  .refine((data) => data.format === "PHYSICAL" || Boolean(data.ebookUrl), {
    message: "Koleksi E-Book atau Hybrid wajib menyertakan tautan e-book https://.",
    path: ["ebookUrl"],
  });

export const adminCreateLoanSchema = z.object({
  memberCode: z.string().trim().min(4, "Masukkan kode anggota (contoh: AF-2026-0003).").max(32),
  catalogCode: z.string().trim().min(4, "Masukkan kode katalog buku.").max(40),
  durationDays: z.coerce.number().int().min(1).max(30).default(14),
});

export const roomReservationSchema = z
  .object({
    roomName: z.string().trim().min(3, "Pilih ruangan yang akan dipesan.").max(100),
    reservationDate: z
      .string()
      .trim()
      .regex(/^\d{4}-\d{2}-\d{2}$/, "Format tanggal wajib YYYY-MM-DD."),
    startTime: timeHHmmSchema,
    endTime: timeHHmmSchema,
    purpose: z
      .string()
      .trim()
      .min(10, "Jelaskan keperluan reservasi minimal 10 karakter.")
      .max(500),
  })
  .refine((data) => data.endTime > data.startTime, {
    message: "Jam selesai harus lebih akhir daripada jam mulai.",
    path: ["endTime"],
  });

export const bookRequestSchema = z.object({
  requesterName: z.string().trim().min(2, "Nama pengusul wajib diisi.").max(100),
  bookTitle: z.string().trim().min(2, "Judul buku usulan wajib diisi.").max(220),
  author: z.string().trim().min(2, "Nama penulis wajib diisi.").max(160),
  publisher: z.string().trim().max(160).default(""),
  reason: z
    .string()
    .trim()
    .min(10, "Tuliskan alasan usulan minimal 10 karakter.")
    .max(1000),
});

export const suggestionSchema = z.object({
  senderName: z.string().trim().min(2, "Nama pengirim wajib diisi.").max(100),
  category: z.string().trim().min(2, "Pilih kategori masukan.").max(80),
  message: z
    .string()
    .trim()
    .min(10, "Isi pesan saran minimal 10 karakter.")
    .max(1500),
});

export const visitorCheckInSchema = z.object({
  memberCode: z.string().trim().min(3, "Masukkan kode anggota atau nomor pengunjung.").max(40),
  zoneName: z.string().trim().min(2, "Pilih zona ruang baca.").max(100),
});

export const bannerSchema = z.object({
  id: z.coerce.number().int().positive().optional(),
  title: z.string().trim().min(3, "Judul banner wajib diisi.").max(160),
  subtitle: z.string().trim().max(400).default(""),
  imageUrl: optionalHttpsSchema,
  linkUrl: optionalLinkSchema,
  displayOrder: z.coerce.number().int().min(0).max(999).default(0),
  isActive: z.boolean().default(true),
});

export const eventSchema = z.object({
  id: z.coerce.number().int().positive().optional(),
  title: z.string().trim().min(3, "Judul agenda wajib diisi.").max(180),
  slug: z
    .string()
    .trim()
    .toLowerCase()
    .min(3, "Slug minimal 3 karakter.")
    .max(120)
    .regex(/^[a-z0-9-]+$/, "Slug hanya boleh huruf kecil, angka, dan tanda hubung."),
  description: z.string().trim().min(10, "Deskripsi agenda minimal 10 karakter.").max(2000),
  posterUrl: optionalHttpsSchema,
  eventDate: z.string().trim().min(10, "Tanggal dan jam acara wajib diisi."),
  location: z.string().trim().min(3, "Lokasi acara wajib diisi.").max(180),
  status: z.enum(["OPEN", "CLOSED"]).default("OPEN"),
  registrationUrl: optionalHttpsSchema,
});

export const newsSchema = z.object({
  id: z.coerce.number().int().positive().optional(),
  title: z.string().trim().min(3, "Judul berita wajib diisi.").max(180),
  slug: z
    .string()
    .trim()
    .toLowerCase()
    .min(3, "Slug minimal 3 karakter.")
    .max(120)
    .regex(/^[a-z0-9-]+$/, "Slug hanya boleh huruf kecil, angka, dan tanda hubung."),
  excerpt: z.string().trim().min(10, "Ringkasan berita minimal 10 karakter.").max(360),
  content: z.string().trim().min(20, "Isi berita minimal 20 karakter.").max(10000),
  imageUrl: optionalHttpsSchema,
  isPublished: z.boolean().default(true),
});

export const eResourceSchema = z.object({
  id: z.coerce.number().int().positive().optional(),
  name: z.string().trim().min(2, "Nama sumber digital wajib diisi.").max(100),
  category: z.string().trim().min(2, "Kategori wajib diisi.").max(80),
  description: z.string().trim().max(300).default(""),
  logoText: z.string().trim().min(2, "Inisial logo 2-6 huruf.").max(6),
  logoUrl: optionalHttpsSchema,
  url: z
    .string()
    .trim()
    .refine((v) => isStrictHttpsUrl(v), "URL e-resource wajib menggunakan https:// yang valid."),
  isActive: z.boolean().default(true),
  displayOrder: z.coerce.number().int().min(0).max(999).default(0),
});

export const operationalHourSchema = z.object({
  id: z.coerce.number().int().positive().optional(),
  zoneName: z.string().trim().min(2, "Nama zona wajib diisi.").max(100),
  locationLabel: z.string().trim().min(2, "Label lokasi wajib diisi.").max(120),
  dayType: z.string().trim().min(2, "Hari operasional wajib diisi.").max(60),
  openTime: timeHHmmSchema,
  closeTime: timeHHmmSchema,
  isOpenOverride: z.boolean().nullable().optional(),
  displayOrder: z.coerce.number().int().min(0).max(999).default(0),
});

export const userStatusUpdateSchema = z.object({
  userId: z.string().uuid(),
  status: z.enum(["ACTIVE", "SUSPENDED"]),
});

export const userRoleUpdateSchema = z.object({
  userId: z.string().uuid(),
  role: z.enum(["ADMIN", "STAFF", "MEMBER"]),
});

export const academicWorkTypeValues = [
  "SKRIPSI",
  "TESIS",
  "DISERTASI",
  "TUGAS_AKHIR",
  "MAKALAH",
  "ARTIKEL_JURNAL",
  "PROSIDING",
  "MODUL",
  "LAINNYA",
] as const;

export const academicWorkStatusValues = [
  "PENDING",
  "REVISION",
  "APPROVED",
  "REJECTED",
] as const;

export const workFileInputSchema = z.object({
  sectionCode: z.string().trim().min(2).max(60),
  sectionLabel: z.string().trim().min(2, "Label bagian dokumen wajib diisi.").max(140),
  fileName: z.string().trim().min(2, "Nama berkas wajib diisi.").max(160),
  fileUrl: z
    .string()
    .trim()
    .refine((v) => isStrictHttpsUrl(v), "URL berkas wajib berupa https:// yang valid."),
  sortOrder: z.coerce.number().int().min(0).max(999).default(0),
});

const REQUIRED_THESIS_CODES = ["01_COVER", "04_ABSTRAK_ID", "07_DAFTAR_ISI", "09_BAB_1"];
const THESIS_TYPES = new Set<string>(["SKRIPSI", "TESIS", "DISERTASI", "TUGAS_AKHIR"]);

const studentWorkBaseSchema = z.object({
  id: z.string().uuid().optional(),
  authorName: z.string().trim().min(3, "Nama penulis minimal 3 karakter.").max(140),
  prodi: z.string().trim().min(2, "Program studi wajib diisi.").max(100),
  semester: z.string().trim().max(40).default(""),
  workType: z.enum(academicWorkTypeValues),
  title: z.string().trim().min(5, "Judul karya minimal 5 karakter.").max(260),
  abstract: z.string().trim().min(30, "Abstrak minimal 30 karakter.").max(5000),
  keywords: z.string().trim().max(300).default(""),
  advisor: z.string().trim().max(160).default(""),
  publishYear: z.coerce
    .number()
    .int()
    .min(2000, "Tahun karya tidak valid.")
    .max(new Date().getFullYear() + 1, "Tahun karya melebihi batas wajar."),
  files: z.array(workFileInputSchema).min(1, "Unggah minimal 1 berkas PDF dokumen karya.").max(30),
  coverUrl: optionalHttpsSchema,
});

export const studentWorkSchema = studentWorkBaseSchema.superRefine((data, ctx) => {
  if (THESIS_TYPES.has(data.workType)) {
    const present = new Set(data.files.map((f) => f.sectionCode));
    const missing = REQUIRED_THESIS_CODES.filter((code) => !present.has(code));
    if (missing.length > 0) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["files"],
        message:
          "Untuk Skripsi/Tesis/Disertasi/Tugas Akhir, wajib mengunggah bagian: Cover, Abstrak (Indonesia), Daftar Isi, dan BAB I - Pendahuluan / Latar Belakang.",
      });
    }
  }
});

export const adminWorkSchema = studentWorkBaseSchema.extend({
  authorNim: z.string().trim().max(40).optional().nullable(),
  status: z.enum(academicWorkStatusValues).default("APPROVED"),
  reviewerNote: z.string().trim().max(1000).default(""),
});

export const moderateWorkSchema = z
  .object({
    workId: z.string().uuid(),
    status: z.enum(academicWorkStatusValues),
    reviewerNote: z.string().trim().max(1000).default(""),
  })
  .refine(
    (d) =>
      (d.status !== "REVISION" && d.status !== "REJECTED") || d.reviewerNote.trim().length >= 5,
    {
      message: "Catatan revisi atau alasan penolakan wajib diisi minimal 5 karakter.",
      path: ["reviewerNote"],
    }
  );

export const siteSettingsSchema = z.object({
  siteName: z.string().trim().min(2, "Nama situs minimal 2 karakter.").max(120),
  logoUrl: optionalHttpsSchema,
  faviconUrl: optionalHttpsSchema,
  footerTagline: z.string().trim().max(160).default(""),
  footerDescription: z.string().trim().max(600).default(""),
  footerAddress: z.string().trim().max(260).default(""),
  footerEmail: z
    .string()
    .trim()
    .max(120)
    .refine((v) => !v || /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v), "Format email footer tidak valid.")
    .default(""),
  footerPhone: z.string().trim().max(80).default(""),
  footerCopyright: z.string().trim().max(180).default(""),
  footerNote: z.string().trim().max(120).default(""),
});

