import { asc, count, eq, isNull, sql } from "drizzle-orm";
import { db, dbRead } from "@/db";
import { books, categories } from "@/db/schema";

export interface CategoryWithMeta {
  id: number;
  code: string;
  ddcCode: string;
  name: string;
  slug: string;
  label: string;
  description: string;
  bookCount: number;
}

export const DEFAULT_DDC_CATEGORIES = [
  {
    ddcCode: "000",
    name: "Ilmu Komputer & Informatika",
    slug: "ilmu-komputer",
    description: "Algoritma, rekayasa perangkat lunak, jaringan komputer, dan keamanan informasi.",
  },
  {
    ddcCode: "100",
    name: "Filsafat & Psikologi",
    slug: "filsafat-psikologi",
    description: "Logika, etika, sejarah filsafat klasik dan modern, serta psikologi kognitif.",
  },
  {
    ddcCode: "200",
    name: "Agama & Ilmu Keislaman",
    slug: "agama-keislaman",
    description: "Studi Al-Qur'an, hadis, fikih, pemikiran Islam, dan ilmu keagamaan.",
  },
  {
    ddcCode: "300",
    name: "Ilmu Sosial & Ekonomi",
    slug: "ilmu-sosial-ekonomi",
    description: "Ekonomi publik, sosiologi perkotaan, kebijakan negara, dan hukum.",
  },
  {
    ddcCode: "400",
    name: "Bahasa & Linguistik",
    slug: "bahasa-linguistik",
    description: "Tata bahasa, kamus, linguistik umum, bahasa Arab, Inggris, dan Nusantara.",
  },
  {
    ddcCode: "500",
    name: "Sains Murni & Matematika",
    slug: "sains-matematika",
    description: "Kalkulus, statistika terapan, fisika dasar, kimia, dan biologi lingkungan.",
  },
  {
    ddcCode: "600",
    name: "Teknologi & Rekayasa",
    slug: "teknologi-rekayasa",
    description: "Teknik elektro, energi terbarukan, manajemen rantai pasok, dan arsitektur sistem.",
  },
  {
    ddcCode: "700",
    name: "Seni, Desain & Arsitektur",
    slug: "seni-arsitektur",
    description: "Tipografi, tata ruang kota, desain antarmuka, dan sejarah arsitektur Nusantara.",
  },
  {
    ddcCode: "800",
    name: "Bahasa & Kesusastraan",
    slug: "bahasa-sastra",
    description: "Linguistik terapan, kritik sastra Indonesia, dan antologi esai kebudayaan.",
  },
  {
    ddcCode: "900",
    name: "Sejarah & Geografi",
    slug: "sejarah-geografi",
    description: "Sejarah peradaban, biografi tokoh, geografi regional, dan arkeologi.",
  },
] as const;

export function slugifyCategory(code: string, name: string): string {
  const base = `${name}`
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 64);

  const safeCode = code
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");

  if (!base) return safeCode || `kategori-${Date.now()}`;
  return base;
}

let defaultsSeededInProcess = false;

/**
 * Idempotent, non-destructive auto-seed for standard DDC categories (000..900).
 * Never overwrites or deletes existing categories.
 */
export async function ensureDefaultCategories(): Promise<void> {
  if (defaultsSeededInProcess) return;
  try {
    const existing = await dbRead
      .select({ ddcCode: categories.ddcCode, slug: categories.slug })
      .from(categories);

    const existingCodes = new Set(existing.map((c) => c.ddcCode.trim().toLowerCase()));
    const existingSlugs = new Set(existing.map((c) => c.slug.trim().toLowerCase()));

    const missing = DEFAULT_DDC_CATEGORIES.filter(
      (item) =>
        !existingCodes.has(item.ddcCode.toLowerCase()) &&
        !existingSlugs.has(item.slug.toLowerCase())
    );

    if (missing.length > 0) {
      await db
        .insert(categories)
        .values(
          missing.map((item) => ({
            ddcCode: item.ddcCode,
            name: item.name,
            slug: item.slug,
            description: item.description,
          }))
        )
        .onConflictDoNothing({ target: categories.slug });
    }

    defaultsSeededInProcess = true;
  } catch (err) {
    console.error("[ensureDefaultCategories] Non-fatal error:", err);
  }
}

export async function listCategoriesWithCounts(): Promise<CategoryWithMeta[]> {
  await ensureDefaultCategories();

  const [catRows, bookCountRows] = await Promise.all([
    dbRead
      .select()
      .from(categories)
      .orderBy(asc(categories.ddcCode), asc(categories.name)),
    dbRead
      .select({
        categoryId: books.categoryId,
        total: count(books.id),
      })
      .from(books)
      .where(isNull(books.deletedAt))
      .groupBy(books.categoryId),
  ]);

  const countMap = new Map<number, number>();
  for (const row of bookCountRows) {
    countMap.set(row.categoryId, Number(row.total) || 0);
  }

  return catRows.map((c) => ({
    id: c.id,
    code: c.ddcCode,
    ddcCode: c.ddcCode,
    name: c.name,
    slug: c.slug,
    label: `${c.ddcCode} - ${c.name}`,
    description: c.description,
    bookCount: countMap.get(c.id) ?? 0,
  }));
}

export async function countAllBooksForCategory(categoryId: number): Promise<{
  activeBooks: number;
  totalBooks: number;
}> {
  const [row] = await dbRead
    .select({
      totalBooks: sql<number>`COUNT(*)::int`,
      activeBooks: sql<number>`COUNT(*) FILTER (WHERE ${books.deletedAt} IS NULL)::int`,
    })
    .from(books)
    .where(eq(books.categoryId, categoryId));

  return {
    activeBooks: row?.activeBooks ?? 0,
    totalBooks: row?.totalBooks ?? 0,
  };
}

