import { and, count, desc, eq, isNull } from "drizzle-orm";
import { dbRead } from "@/db";
import { academicWorks, books, categories } from "@/db/schema";
import { isZoneOpenNow } from "@/lib/format";
import { getMobileAuthSession, mobileError, mobileOk } from "@/lib/mobile-api";
import { getPopularTopics } from "@/lib/popular-topics";
import {
  getActiveBanners,
  getAllCategories,
  getLatestCatalogBooks,
  getOperationalHours,
  getPersonalizedRecommendations,
  getPortalStats,
  getSiteSettings,
} from "@/lib/queries";

export async function GET(request: Request) {
  try {
    const session = await getMobileAuthSession(request);

    const [
      branding,
      bannersList,
      stats,
      latestBooks,
      allCategories,
      hours,
      worksCountRows,
      recommendedResult,
      popularTopics,
    ] = await Promise.all([
      getSiteSettings(),
      getActiveBanners(),
      getPortalStats(),
      getLatestCatalogBooks(10),
      getAllCategories(),
      getOperationalHours(),
      dbRead
        .select({ total: count(academicWorks.id) })
        .from(academicWorks)
        .where(and(eq(academicWorks.status, "APPROVED"), isNull(academicWorks.deletedAt))),
      session
        ? getPersonalizedRecommendations(session.user.id, 8)
        : dbRead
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
            .orderBy(desc(books.viewCount), desc(books.createdAt))
            .limit(8)
            .then((items) => ({ items, isPersonalized: false })),
      getPopularTopics(5),
    ]);

    const operationalHours = hours.map((h) => ({
      id: h.id,
      zoneName: h.zoneName,
      locationLabel: h.locationLabel,
      dayType: h.dayType,
      openTime: h.openTime,
      closeTime: h.closeTime,
      isOpenNow: isZoneOpenNow({
        openTime: h.openTime,
        closeTime: h.closeTime,
        dayType: h.dayType,
        isOpenOverride: h.isOpenOverride,
      }),
    }));

    return mobileOk(
      {
        branding: {
          siteName: branding.siteName,
          siteTagline: branding.siteTagline,
          logoUrl: branding.logoUrl,
          footerAddress: branding.footerAddress,
          footerEmail: branding.footerEmail,
          footerPhone: branding.footerPhone,
        },
        banners: bannersList.map((b) => ({
          id: b.id,
          title: b.title,
          subtitle: b.subtitle,
          imageUrl: b.imageUrl,
          linkUrl: b.linkUrl,
        })),
        stats: {
          uniqueTitles: stats.uniqueTitles,
          totalCopies: stats.totalCopies,
          availableCopies: stats.availableCopies,
          ebookTitles: stats.ebookTitles,
          academicWorks: worksCountRows[0]?.total ?? 0,
        },
        latestBooks: latestBooks.map((b) => ({
          id: b.id,
          catalogCode: b.catalogCode,
          title: b.title,
          author: b.author,
          publisher: b.publisher,
          publishYear: b.publishYear,
          callNumber: b.callNumber,
          format: b.format,
          totalCopies: b.totalCopies,
          availableCopies: b.availableCopies,
          coverUrl: b.coverUrl,
          viewCount: b.viewCount,
          categoryName: b.categoryName,
          categorySlug: b.categorySlug,
        })),
        recommendedBooks: recommendedResult.items.map((b) => ({
          id: b.id,
          catalogCode: b.catalogCode,
          title: b.title,
          author: b.author,
          publisher: b.publisher,
          publishYear: b.publishYear,
          callNumber: b.callNumber,
          format: b.format,
          totalCopies: b.totalCopies,
          availableCopies: b.availableCopies,
          coverUrl: b.coverUrl,
          viewCount: b.viewCount,
          categoryName: b.categoryName,
          categorySlug: b.categorySlug,
        })),
        isPersonalized: recommendedResult.isPersonalized,
        categories: allCategories.map((c) => ({
          id: c.id,
          name: c.name,
          slug: c.slug,
          ddcCode: c.ddcCode,
        })),
        popularTopics,
        operationalHours,
      },
      { noStore: Boolean(session) }
    );
  } catch (err) {
    console.error("[GET /api/mobile/home] Error:", err);
    return mobileError("SERVER_ERROR", "Gagal memuat data beranda perpustakaan.", {
      status: 500,
    });
  }
}

