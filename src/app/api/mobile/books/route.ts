import { mobileError, mobileOk } from "@/lib/mobile-api";
import { getAllCategories, searchCatalogBooks } from "@/lib/queries";

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const q = searchParams.get("q") ?? undefined;
    const category = searchParams.get("category") ?? undefined;
    const format = searchParams.get("format") ?? undefined;
    const year = searchParams.get("year") ?? undefined;
    const sort = searchParams.get("sort") ?? undefined;
    const availableOnlyParam = searchParams.get("availableOnly");
    const availableOnly = availableOnlyParam === "true" || availableOnlyParam === "1";

    const rawPage = Number.parseInt(searchParams.get("page") ?? "1", 10);
    const rawLimit = Number.parseInt(searchParams.get("limit") ?? "12", 10);
    const page = Number.isNaN(rawPage) ? 1 : Math.max(1, rawPage);
    const limit = Number.isNaN(rawLimit) ? 12 : Math.min(24, Math.max(6, rawLimit));

    const [result, allCategories] = await Promise.all([
      searchCatalogBooks({
        q,
        category,
        format,
        year,
        availableOnly,
        sort,
        page,
        pageSize: limit,
      }),
      getAllCategories(),
    ]);

    return mobileOk(
      {
        items: result.items.map((b) => ({
          id: b.id,
          catalogCode: b.catalogCode,
          isbn: b.isbn,
          title: b.title,
          author: b.author,
          publisher: b.publisher,
          publishYear: b.publishYear,
          callNumber: b.callNumber,
          format: b.format,
          totalCopies: b.totalCopies,
          availableCopies: b.availableCopies,
          coverUrl: b.coverUrl,
          ebookUrl: b.ebookUrl,
          viewCount: b.viewCount,
          categoryName: b.categoryName,
          categorySlug: b.categorySlug,
        })),
        categories: allCategories.map((c) => ({
          id: c.id,
          name: c.name,
          slug: c.slug,
          ddcCode: c.ddcCode,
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
    console.error("[GET /api/mobile/books] Error:", err);
    return mobileError("SERVER_ERROR", "Gagal memuat daftar katalog buku.", { status: 500 });
  }
}

