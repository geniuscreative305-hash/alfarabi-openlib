import {
  and,
  asc,
  count,
  desc,
  eq,
  gte,
  ilike,
  inArray,
  isNull,
  lte,
  notInArray,
  or,
  sql,
} from "drizzle-orm";
import { unstable_cache } from "next/cache";
import { cache } from "react";
import { dbRead as db } from "@/db";
import {
  academicWorks,
  banners,
  books,
  bookViews,
  categories,
  dailyVisits,
  eResources,
  events,
  loans,
  news,
  operationalHours,
  roomReservations,
  siteSettings,
} from "@/db/schema";
import { ensureDefaultCategories } from "./categories";
import { getJakartaTodayRange } from "./format";

export const CACHE_TAGS = {
  banners: "portal:banners",
  events: "portal:events",
  news: "portal:news",
  eResources: "portal:eresources",
  hours: "portal:hours",
  books: "portal:books",
  analytics: "portal:analytics",
  works: "portal:works",
  siteSettings: "portal:site-settings",
} as const;

export interface SiteBranding {
  siteName: string;
  siteTagline: string;
  siteDescription: string;
  logoUrl: string | null;
  faviconUrl: string | null;
  footerTagline: string;
  footerDescription: string;
  footerAddress: string;
  footerEmail: string;
  footerPhone: string;
  footerCopyright: string;
  footerNote: string;
}

export const DEFAULT_SITE_BRANDING: SiteBranding = {
  siteName: "Al Farabi Open Library",
  siteTagline: "Open Library",
  siteDescription:
    "Katalog terbuka, repositori buku digital, layanan sirkulasi mandiri, dan reservasi ruang baca Al Farabi Open Library.",
  logoUrl: null,
  faviconUrl: null,
  footerTagline: "Perpustakaan Terbuka & Repositori Pengetahuan Digital",
  footerDescription:
    "Menyediakan akses koleksi tercetak, buku elektronik, jurnal terbuka, serta ruang baca dan diskusi bagi mahasiswa, peneliti, dan masyarakat umum.",
  footerAddress: "Jl. Cendekia No. 42, Gedung Perpustakaan Pusat, Jakarta",
  footerEmail: "layanan@alfarabi.lib",
  footerPhone: "(021) 5082-4190",
  footerCopyright: "Al Farabi Open Library. Seluruh hak cipta dilindungi.",
  footerNote: "Open Library & Digital Repository Portal",
};

const fetchSiteSettingsCached = unstable_cache(
  async (): Promise<SiteBranding> => {
    try {
      const [row] = await db
        .select({
          siteName: siteSettings.siteName,
          siteTagline: siteSettings.siteTagline,
          siteDescription: siteSettings.siteDescription,
          logoUrl: siteSettings.logoUrl,
          faviconUrl: siteSettings.faviconUrl,
          footerTagline: siteSettings.footerTagline,
          footerDescription: siteSettings.footerDescription,
          footerAddress: siteSettings.footerAddress,
          footerEmail: siteSettings.footerEmail,
          footerPhone: siteSettings.footerPhone,
          footerCopyright: siteSettings.footerCopyright,
          footerNote: siteSettings.footerNote,
        })
        .from(siteSettings)
        .where(eq(siteSettings.id, 1))
        .limit(1);

      return row ?? DEFAULT_SITE_BRANDING;
    } catch {
      return DEFAULT_SITE_BRANDING;
    }
  },
  ["site-settings"],
  { revalidate: 300, tags: [CACHE_TAGS.siteSettings] }
);

export const getSiteSettings = cache(fetchSiteSettingsCached);

export const getLatestApprovedWorks = unstable_cache(
  async (limitCount = 6) => {
    return db
      .select()
      .from(academicWorks)
      .where(and(eq(academicWorks.status, "APPROVED"), isNull(academicWorks.deletedAt)))
      .orderBy(desc(academicWorks.reviewedAt), desc(academicWorks.createdAt))
      .limit(limitCount);
  },
  ["latest-approved-works"],
  { revalidate: 90, tags: [CACHE_TAGS.works] }
);

export interface WorksQueryParams {
  q?: string;
  type?: string;
  prodi?: string;
  year?: string;
  page?: number;
  pageSize?: number;
}

export async function searchApprovedWorks(params: WorksQueryParams) {
  const page = Math.max(1, params.page ?? 1);
  const pageSize = Math.min(24, Math.max(6, params.pageSize ?? 12));
  const offset = (page - 1) * pageSize;

  const conditions = [eq(academicWorks.status, "APPROVED"), isNull(academicWorks.deletedAt)];

  const q = params.q?.trim();
  if (q) {
    const pattern = `%${q}%`;
    const searchCond = or(
      ilike(academicWorks.title, pattern),
      ilike(academicWorks.authorName, pattern),
      ilike(academicWorks.keywords, pattern),
      ilike(academicWorks.abstract, pattern),
      ilike(academicWorks.workCode, pattern),
      ilike(academicWorks.advisor, pattern)
    );
    if (searchCond) conditions.push(searchCond);
  }

  if (
    params.type &&
    [
      "SKRIPSI",
      "TESIS",
      "DISERTASI",
      "TUGAS_AKHIR",
      "MAKALAH",
      "ARTIKEL_JURNAL",
      "PROSIDING",
      "MODUL",
      "LAINNYA",
    ].includes(params.type)
  ) {
    conditions.push(
      eq(
        academicWorks.workType,
        params.type as
          | "SKRIPSI"
          | "TESIS"
          | "DISERTASI"
          | "TUGAS_AKHIR"
          | "MAKALAH"
          | "ARTIKEL_JURNAL"
          | "PROSIDING"
          | "MODUL"
          | "LAINNYA"
      )
    );
  }

  if (params.prodi && params.prodi !== "all") {
    conditions.push(eq(academicWorks.prodi, params.prodi));
  }

  if (params.year) {
    const parsedYear = Number.parseInt(params.year, 10);
    if (!Number.isNaN(parsedYear) && parsedYear >= 2000 && parsedYear <= 2100) {
      conditions.push(eq(academicWorks.publishYear, parsedYear));
    }
  }

  const whereExpr = and(...conditions);

  const [countResult, items] = await Promise.all([
    db.select({ total: count(academicWorks.id) }).from(academicWorks).where(whereExpr),
    db
      .select()
      .from(academicWorks)
      .where(whereExpr)
      .orderBy(desc(academicWorks.reviewedAt), desc(academicWorks.createdAt))
      .limit(pageSize)
      .offset(offset),
  ]);

  const totalItems = countResult[0]?.total ?? 0;
  const totalPages = Math.max(1, Math.ceil(totalItems / pageSize));

  return { items, totalItems, page, pageSize, totalPages };
}

export const getPortalStats = unstable_cache(
  async () => {
    const [row] = await db
      .select({
        uniqueTitles: count(books.id),
        totalCopies: sql<number>`COALESCE(SUM(${books.totalCopies}), 0)::int`,
        availableCopies: sql<number>`COALESCE(SUM(${books.availableCopies}), 0)::int`,
        ebookTitles: sql<number>`COUNT(*) FILTER (WHERE ${books.format} IN ('EBOOK', 'HYBRID'))::int`,
      })
      .from(books)
      .where(isNull(books.deletedAt));

    return (
      row ?? {
        uniqueTitles: 0,
        totalCopies: 0,
        availableCopies: 0,
        ebookTitles: 0,
      }
    );
  },
  ["portal-stats"],
  { revalidate: 300, tags: [CACHE_TAGS.books] }
);

export const getActiveBanners = unstable_cache(
  async () => {
    return db
      .select()
      .from(banners)
      .where(eq(banners.isActive, true))
      .orderBy(asc(banners.displayOrder), desc(banners.createdAt));
  },
  ["active-banners"],
  { revalidate: 300, tags: [CACHE_TAGS.banners] }
);

export const getLatestCatalogBooks = unstable_cache(
  async (limitCount = 10) => {
    return db
      .select({
        id: books.id,
        catalogCode: books.catalogCode,
        title: books.title,
        author: books.author,
        publisher: books.publisher,
        publishYear: books.publishYear,
        callNumber: books.callNumber,
        format: books.format,
        totalCopies: books.totalCopies,
        availableCopies: books.availableCopies,
        coverUrl: books.coverUrl,
        viewCount: books.viewCount,
        createdAt: books.createdAt,
        categoryName: categories.name,
        categorySlug: categories.slug,
      })
      .from(books)
      .innerJoin(categories, eq(books.categoryId, categories.id))
      .where(isNull(books.deletedAt))
      .orderBy(desc(books.createdAt))
      .limit(limitCount);
  },
  ["latest-catalog-books"],
  { revalidate: 180, tags: [CACHE_TAGS.books] }
);

export const getLatestEvents = unstable_cache(
  async (limitCount = 8) => {
    return db
      .select()
      .from(events)
      .orderBy(desc(events.eventDate))
      .limit(limitCount);
  },
  ["latest-events"],
  { revalidate: 300, tags: [CACHE_TAGS.events] }
);

export const getOperationalHours = unstable_cache(
  async () => {
    return db
      .select()
      .from(operationalHours)
      .orderBy(asc(operationalHours.displayOrder), asc(operationalHours.id));
  },
  ["operational-hours"],
  { revalidate: 300, tags: [CACHE_TAGS.hours] }
);

export const getLatestNews = unstable_cache(
  async (limitCount = 5) => {
    return db
      .select()
      .from(news)
      .where(eq(news.isPublished, true))
      .orderBy(desc(news.publishedAt))
      .limit(limitCount);
  },
  ["latest-news"],
  { revalidate: 300, tags: [CACHE_TAGS.news] }
);

export const getActiveEResources = unstable_cache(
  async () => {
    return db
      .select()
      .from(eResources)
      .where(eq(eResources.isActive, true))
      .orderBy(asc(eResources.displayOrder), asc(eResources.id));
  },
  ["active-e-resources"],
  { revalidate: 300, tags: [CACHE_TAGS.eResources] }
);

export const getAllCategories = unstable_cache(
  async () => {
    await ensureDefaultCategories();
    return db.select().from(categories).orderBy(asc(categories.ddcCode), asc(categories.name));
  },
  ["all-categories"],
  { revalidate: 600, tags: [CACHE_TAGS.books] }
);

export const getTodayAnalytics = unstable_cache(
  async () => {
    const { startUtc, endUtc, dateYmd } = getJakartaTodayRange();

    const [
      physicalRow,
      digitalRow,
      borrowedRow,
      returnedRow,
      reservationRow,
      zoneBreakdown,
    ] = await Promise.all([
      db
        .select({ total: count(dailyVisits.id) })
        .from(dailyVisits)
        .where(
          and(
            eq(dailyVisits.visitType, "PHYSICAL_CHECKIN"),
            gte(dailyVisits.visitedAt, startUtc),
            lte(dailyVisits.visitedAt, endUtc)
          )
        ),
      db
        .select({ total: count(dailyVisits.id) })
        .from(dailyVisits)
        .where(
          and(
            eq(dailyVisits.visitType, "DIGITAL_ACCESS"),
            gte(dailyVisits.visitedAt, startUtc),
            lte(dailyVisits.visitedAt, endUtc)
          )
        ),
      db
        .select({ total: count(loans.id) })
        .from(loans)
        .where(
          and(
            inArray(loans.status, ["BORROWED", "RETURNED", "OVERDUE"]),
            gte(loans.borrowedAt, startUtc),
            lte(loans.borrowedAt, endUtc)
          )
        ),
      db
        .select({ total: count(loans.id) })
        .from(loans)
        .where(
          and(
            eq(loans.status, "RETURNED"),
            gte(loans.returnedAt, startUtc),
            lte(loans.returnedAt, endUtc)
          )
        ),
      db
        .select({ total: count(roomReservations.id) })
        .from(roomReservations)
        .where(
          and(
            eq(roomReservations.reservationDate, dateYmd),
            inArray(roomReservations.status, ["PENDING", "APPROVED"])
          )
        ),
      db
        .select({
          zoneName: dailyVisits.zoneName,
          total: count(dailyVisits.id),
        })
        .from(dailyVisits)
        .where(and(gte(dailyVisits.visitedAt, startUtc), lte(dailyVisits.visitedAt, endUtc)))
        .groupBy(dailyVisits.zoneName)
        .orderBy(desc(count(dailyVisits.id))),
    ]);

    return {
      dateYmd,
      physicalVisitors: physicalRow[0]?.total ?? 0,
      loansToday: borrowedRow[0]?.total ?? 0,
      returnsToday: returnedRow[0]?.total ?? 0,
      roomReservationsToday: reservationRow[0]?.total ?? 0,
      digitalAccessToday: digitalRow[0]?.total ?? 0,
      zoneBreakdown,
    };
  },
  ["today-analytics"],
  { revalidate: 60, tags: [CACHE_TAGS.analytics] }
);

export async function getPersonalizedRecommendations(userId: string, limitCount = 6) {
  const [recentViewCats, recentLoanCats] = await Promise.all([
    db
      .select({ categoryId: books.categoryId, bookId: books.id })
      .from(bookViews)
      .innerJoin(books, eq(bookViews.bookId, books.id))
      .where(and(eq(bookViews.userId, userId), isNull(books.deletedAt)))
      .orderBy(desc(bookViews.viewedAt))
      .limit(12),
    db
      .select({ categoryId: books.categoryId, bookId: books.id })
      .from(loans)
      .innerJoin(books, eq(loans.bookId, books.id))
      .where(and(eq(loans.userId, userId), isNull(books.deletedAt)))
      .orderBy(desc(loans.createdAt))
      .limit(12),
  ]);

  const categoryCounts = new Map<number, number>();
  const alreadyInteracted = new Set<string>();

  for (const row of recentViewCats) {
    categoryCounts.set(row.categoryId, (categoryCounts.get(row.categoryId) ?? 0) + 1);
  }
  for (const row of recentLoanCats) {
    categoryCounts.set(row.categoryId, (categoryCounts.get(row.categoryId) ?? 0) + 2);
    alreadyInteracted.add(row.bookId);
  }

  const topCategories = Array.from(categoryCounts.entries())
    .sort((a, b) => b[1] - a[1])
    .slice(0, 3)
    .map(([catId]) => catId);

  const selectFields = {
    id: books.id,
    catalogCode: books.catalogCode,
    title: books.title,
    author: books.author,
    publisher: books.publisher,
    publishYear: books.publishYear,
    callNumber: books.callNumber,
    format: books.format,
    totalCopies: books.totalCopies,
    availableCopies: books.availableCopies,
    coverUrl: books.coverUrl,
    viewCount: books.viewCount,
    createdAt: books.createdAt,
    categoryName: categories.name,
    categorySlug: categories.slug,
  };

  let results: Array<typeof selectFields extends Record<string, unknown> ? {
    id: string;
    catalogCode: string;
    title: string;
    author: string;
    publisher: string;
    publishYear: number;
    callNumber: string;
    format: "PHYSICAL" | "EBOOK" | "HYBRID";
    totalCopies: number;
    availableCopies: number;
    coverUrl: string | null;
    viewCount: number;
    createdAt: Date;
    categoryName: string;
    categorySlug: string;
  } : never> = [];

  if (topCategories.length > 0) {
    const excludeIds = Array.from(alreadyInteracted);
    const conditions = [isNull(books.deletedAt), inArray(books.categoryId, topCategories)];
    if (excludeIds.length > 0) {
      conditions.push(notInArray(books.id, excludeIds));
    }

    results = await db
      .select(selectFields)
      .from(books)
      .innerJoin(categories, eq(books.categoryId, categories.id))
      .where(and(...conditions))
      .orderBy(desc(books.viewCount), desc(books.createdAt))
      .limit(limitCount);
  }

  if (results.length < limitCount) {
    const existingIds = results.map((r) => r.id);
    const fallbackConditions = [isNull(books.deletedAt)];
    if (existingIds.length > 0) {
      fallbackConditions.push(notInArray(books.id, existingIds));
    }

    const fallback = await db
      .select(selectFields)
      .from(books)
      .innerJoin(categories, eq(books.categoryId, categories.id))
      .where(and(...fallbackConditions))
      .orderBy(desc(books.viewCount), desc(books.createdAt))
      .limit(limitCount - results.length);

    results = [...results, ...fallback];
  }

  return {
    items: results,
    isPersonalized: topCategories.length > 0,
  };
}

export interface CatalogQueryParams {
  q?: string;
  category?: string;
  format?: string;
  year?: string;
  availableOnly?: boolean;
  sort?: string;
  page?: number;
  pageSize?: number;
}

export async function searchCatalogBooks(params: CatalogQueryParams) {
  const page = Math.max(1, params.page ?? 1);
  const pageSize = Math.min(24, Math.max(6, params.pageSize ?? 12));
  const offset = (page - 1) * pageSize;

  const conditions = [isNull(books.deletedAt)];

  const q = params.q?.trim();
  if (q) {
    const pattern = `%${q}%`;
    const searchCond = or(
      ilike(books.title, pattern),
      ilike(books.author, pattern),
      ilike(books.publisher, pattern),
      ilike(books.catalogCode, pattern),
      ilike(books.isbn, pattern),
      ilike(books.callNumber, pattern)
    );
    if (searchCond) conditions.push(searchCond);
  }

  if (params.category && params.category !== "all") {
    conditions.push(eq(categories.slug, params.category));
  }

  if (params.format && ["PHYSICAL", "EBOOK", "HYBRID"].includes(params.format)) {
    conditions.push(eq(books.format, params.format as "PHYSICAL" | "EBOOK" | "HYBRID"));
  }

  if (params.year) {
    const parsedYear = Number.parseInt(params.year, 10);
    if (!Number.isNaN(parsedYear) && parsedYear >= 1800 && parsedYear <= 2100) {
      conditions.push(eq(books.publishYear, parsedYear));
    }
  }

  if (params.availableOnly) {
    const availCond = or(sql`${books.availableCopies} > 0`, eq(books.format, "EBOOK"));
    if (availCond) conditions.push(availCond);
  }

  let orderByClause = desc(books.createdAt);
  switch (params.sort) {
    case "popular":
      orderByClause = desc(books.viewCount);
      break;
    case "title_asc":
      orderByClause = asc(books.title);
      break;
    case "year_desc":
      orderByClause = desc(books.publishYear);
      break;
    default:
      orderByClause = desc(books.createdAt);
      break;
  }

  const whereExpr = and(...conditions);

  const [countResult, items] = await Promise.all([
    db
      .select({ total: count(books.id) })
      .from(books)
      .innerJoin(categories, eq(books.categoryId, categories.id))
      .where(whereExpr),
    db
      .select({
        id: books.id,
        catalogCode: books.catalogCode,
        isbn: books.isbn,
        title: books.title,
        author: books.author,
        publisher: books.publisher,
        publishYear: books.publishYear,
        callNumber: books.callNumber,
        format: books.format,
        totalCopies: books.totalCopies,
        availableCopies: books.availableCopies,
        coverUrl: books.coverUrl,
        ebookUrl: books.ebookUrl,
        viewCount: books.viewCount,
        createdAt: books.createdAt,
        categoryName: categories.name,
        categorySlug: categories.slug,
      })
      .from(books)
      .innerJoin(categories, eq(books.categoryId, categories.id))
      .where(whereExpr)
      .orderBy(orderByClause)
      .limit(pageSize)
      .offset(offset),
  ]);

  const totalItems = countResult[0]?.total ?? 0;
  const totalPages = Math.max(1, Math.ceil(totalItems / pageSize));

  return {
    items,
    totalItems,
    page,
    pageSize,
    totalPages,
  };
}

