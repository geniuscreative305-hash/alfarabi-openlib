import { and, desc, eq, isNull, ne } from "drizzle-orm";
import { dbRead } from "@/db";
import { books, categories } from "@/db/schema";
import { isValidUuid, mobileError, mobileOk } from "@/lib/mobile-api";

export async function GET(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    if (!isValidUuid(id)) {
      return mobileError("INVALID_ID", "ID buku tidak valid.", { status: 400 });
    }

    const rows = await dbRead
      .select({
        id: books.id,
        catalogCode: books.catalogCode,
        isbn: books.isbn,
        title: books.title,
        author: books.author,
        publisher: books.publisher,
        publishYear: books.publishYear,
        callNumber: books.callNumber,
        categoryId: books.categoryId,
        format: books.format,
        totalCopies: books.totalCopies,
        availableCopies: books.availableCopies,
        coverUrl: books.coverUrl,
        ebookUrl: books.ebookUrl,
        synopsis: books.synopsis,
        language: books.language,
        viewCount: books.viewCount,
        createdAt: books.createdAt,
        categoryName: categories.name,
        categorySlug: categories.slug,
        ddcCode: categories.ddcCode,
      })
      .from(books)
      .innerJoin(categories, eq(books.categoryId, categories.id))
      .where(and(eq(books.id, id), isNull(books.deletedAt)))
      .limit(1);

    const book = rows[0];
    if (!book) {
      return mobileError("NOT_FOUND", "Buku tidak ditemukan di katalog.", { status: 404 });
    }

    const relatedRows = await dbRead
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
        categoryName: categories.name,
        categorySlug: categories.slug,
      })
      .from(books)
      .innerJoin(categories, eq(books.categoryId, categories.id))
      .where(
        and(
          eq(books.categoryId, book.categoryId),
          ne(books.id, book.id),
          isNull(books.deletedAt)
        )
      )
      .orderBy(desc(books.viewCount), desc(books.createdAt))
      .limit(6);

    return mobileOk({
      book: {
        id: book.id,
        catalogCode: book.catalogCode,
        isbn: book.isbn,
        title: book.title,
        author: book.author,
        publisher: book.publisher,
        publishYear: book.publishYear,
        callNumber: book.callNumber,
        format: book.format,
        totalCopies: book.totalCopies,
        availableCopies: book.availableCopies,
        coverUrl: book.coverUrl,
        ebookUrl: book.ebookUrl,
        synopsis: book.synopsis,
        language: book.language,
        viewCount: book.viewCount,
        categoryName: book.categoryName,
        categorySlug: book.categorySlug,
        ddcCode: book.ddcCode,
      },
      relatedBooks: relatedRows,
    });
  } catch (err) {
    console.error("[GET /api/mobile/books/[id]] Error:", err);
    return mobileError("SERVER_ERROR", "Gagal memuat detail buku.", { status: 500 });
  }
}

