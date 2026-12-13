import { and, eq, isNull } from "drizzle-orm";
import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { FlipbookReaderClient } from "@/components/reader/FlipbookReaderClient";
import { db, dbRead } from "@/db";
import { books, categories, dailyVisits } from "@/db/schema";
import { getSession } from "@/lib/auth";
import { canUseFlipbookForBook, isStandardOnlyBookCategory } from "@/lib/reader-policy";

export const dynamic = "force-dynamic";

const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

interface CatalogReadPageProps {
  params: Promise<{ id: string }>;
}

export async function generateMetadata({ params }: CatalogReadPageProps): Promise<Metadata> {
  const { id } = await params;
  if (!UUID_REGEX.test(id)) return { title: "Pembaca E-Book" };

  const [book] = await dbRead
    .select({ title: books.title, author: books.author })
    .from(books)
    .where(and(eq(books.id, id), isNull(books.deletedAt)))
    .limit(1);

  if (!book) return { title: "Buku Tidak Ditemukan" };
  return {
    title: `Baca: ${book.title} — Al Farabi Open Library`,
    description: `Pembaca E-Book interaktif untuk ${book.title} oleh ${book.author}.`,
  };
}

export default async function CatalogBookReadPage({ params }: CatalogReadPageProps) {
  const { id } = await params;
  if (!UUID_REGEX.test(id)) {
    notFound();
  }

  const [session, rows] = await Promise.all([
    getSession(),
    dbRead
      .select({
        id: books.id,
        title: books.title,
        author: books.author,
        publishYear: books.publishYear,
        format: books.format,
        ebookUrl: books.ebookUrl,
        categoryName: categories.name,
        categorySlug: categories.slug,
      })
      .from(books)
      .innerJoin(categories, eq(books.categoryId, categories.id))
      .where(and(eq(books.id, id), isNull(books.deletedAt)))
      .limit(1),
  ]);

  const book = rows[0];
  if (!book) {
    notFound();
  }

  // Skripsi, Tesis, Disertasi or non-ebook collections redirect back to standard detail view
  if (
    isStandardOnlyBookCategory(book.categoryName, book.categorySlug) ||
    !canUseFlipbookForBook({
      format: book.format,
      ebookUrl: book.ebookUrl,
      categoryName: book.categoryName,
      categorySlug: book.categorySlug,
    })
  ) {
    redirect(`/catalog/${book.id}`);
  }

  // Record digital access non-blockingly for library analytics
  void db
    .insert(dailyVisits)
    .values({
      userId: session?.user.id ?? null,
      memberCode: session?.user.memberCode ?? null,
      visitType: "DIGITAL_ACCESS",
      zoneName: "Pojok Digital & Multimedia",
    })
    .catch(() => {});

  return (
    <FlipbookReaderClient
      title={book.title}
      subtitle={`${book.author} · ${book.publishYear} · ${book.categoryName}`}
      backHref={`/catalog/${book.id}`}
      backLabel="Kembali ke Detail Buku"
      pdfApiUrl={`/api/reader/pdf?type=book&id=${encodeURIComponent(book.id)}`}
      fallbackStandardPdfUrl={book.ebookUrl}
    />
  );
}

