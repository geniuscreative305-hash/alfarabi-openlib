import { and, desc, eq, inArray, isNull, ne, sql } from "drizzle-orm";
import { ArrowLeft, BookOpen, Eye, Hash, Layers, MapPin } from "lucide-react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { BookCover } from "@/components/catalog/BookCover";
import { BookDetailActions } from "@/components/catalog/BookDetailActions";
import { db } from "@/db";
import { bookmarks, books, bookViews, categories, loans } from "@/db/schema";
import { getSession } from "@/lib/auth";
import { formatBookFormatLabel } from "@/lib/format";

export const dynamic = "force-dynamic";

const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export default async function BookDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  if (!UUID_REGEX.test(id)) {
    notFound();
  }

  const rows = await db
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
    notFound();
  }

  const session = await getSession();

  // Record view for analytics & personalized recommendations
  await Promise.all([
    db
      .update(books)
      .set({ viewCount: sql`${books.viewCount} + 1` })
      .where(eq(books.id, book.id)),
    db.insert(bookViews).values({
      userId: session?.user.id ?? null,
      bookId: book.id,
    }),
  ]);

  let isBookmarked = false;
  let activeLoanStatus: "BORROWED" | "OVERDUE" | "HOLD" | null = null;

  if (session) {
    const [bm, activeLoan] = await Promise.all([
      db
        .select({ id: bookmarks.id })
        .from(bookmarks)
        .where(and(eq(bookmarks.userId, session.user.id), eq(bookmarks.bookId, book.id)))
        .limit(1),
      db
        .select({ status: loans.status })
        .from(loans)
        .where(
          and(
            eq(loans.userId, session.user.id),
            eq(loans.bookId, book.id),
            inArray(loans.status, ["BORROWED", "OVERDUE", "HOLD"])
          )
        )
        .limit(1),
    ]);
    isBookmarked = bm.length > 0;
    const foundStatus = activeLoan[0]?.status;
    if (foundStatus === "BORROWED" || foundStatus === "OVERDUE" || foundStatus === "HOLD") {
      activeLoanStatus = foundStatus;
    }
  }

  const relatedBooks = await db
    .select({
      id: books.id,
      title: books.title,
      author: books.author,
      callNumber: books.callNumber,
      coverUrl: books.coverUrl,
      format: books.format,
    })
    .from(books)
    .where(
      and(
        eq(books.categoryId, book.categoryId),
        ne(books.id, book.id),
        isNull(books.deletedAt)
      )
    )
    .orderBy(desc(books.viewCount))
    .limit(4);

  const isAvailable = book.format === "EBOOK" || book.availableCopies > 0;

  return (
    <div className="space-y-8 pb-8">
      <div>
        <Link
          href="/catalog"
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-600 hover:text-brand-deep"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          Kembali ke Katalog
        </Link>
      </div>

      <article className="af-card p-6 sm:p-8">
        <div className="grid grid-cols-1 gap-8 lg:grid-cols-12">
          {/* Cover column */}
          <div className="lg:col-span-4 xl:col-span-3">
            <BookCover
              title={book.title}
              author={book.author}
              callNumber={book.callNumber}
              coverUrl={book.coverUrl}
              format={book.format}
              className="mx-auto max-w-[260px] aspect-[3/4] w-full"
            />
            <div className="mt-4 rounded-xl border border-slate-200 bg-canvas p-3.5 text-xs">
              <div className="flex items-center justify-between">
                <span className="font-medium text-slate-500">Nomor Panggil Rak</span>
                <span className="inline-flex items-center gap-1 font-mono font-bold text-brand-deep">
                  <MapPin className="h-3.5 w-3.5" aria-hidden="true" />
                  {book.callNumber}
                </span>
              </div>
              <div className="mt-2 flex items-center justify-between border-t border-slate-200/80 pt-2">
                <span className="font-medium text-slate-500">Kode Katalog</span>
                <span className="font-mono font-semibold text-slate-800">{book.catalogCode}</span>
              </div>
            </div>
          </div>

          {/* Metadata & actions */}
          <div className="space-y-6 lg:col-span-8 xl:col-span-9">
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <Link
                  href={`/catalog?category=${encodeURIComponent(book.categorySlug)}`}
                  className="rounded-full bg-brand-soft px-3 py-1 text-xs font-bold text-brand-deep hover:bg-brand/20"
                >
                  DDC {book.ddcCode} &middot; {book.categoryName}
                </Link>
                <span className="rounded-full bg-slate-100 px-3 py-1 text-xs font-semibold text-slate-700">
                  {formatBookFormatLabel(book.format)}
                </span>
                <span
                  className={`rounded-full px-3 py-1 text-xs font-bold ${
                    isAvailable
                      ? "bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200"
                      : "bg-amber-50 text-amber-700 ring-1 ring-amber-200"
                  }`}
                >
                  {book.format === "EBOOK"
                    ? "Tersedia Digital"
                    : book.availableCopies > 0
                      ? `Tersedia ${book.availableCopies} dari ${book.totalCopies} Eksemplar`
                      : "Semua Eksemplar Dipinjam"}
                </span>
              </div>

              <h1 className="mt-3 font-heading text-2xl font-extrabold leading-tight text-slate-900 sm:text-3xl">
                {book.title}
              </h1>
              <p className="mt-1.5 text-base font-medium text-slate-700">Oleh {book.author}</p>
            </div>

            {/* Key bibliography table */}
            <dl className="grid grid-cols-2 gap-3 rounded-2xl border border-slate-200 bg-canvas/60 p-4 text-xs sm:grid-cols-4">
              <div>
                <dt className="text-slate-500">Penerbit</dt>
                <dd className="mt-1 font-semibold text-slate-900">{book.publisher}</dd>
              </div>
              <div>
                <dt className="text-slate-500">Tahun Terbit</dt>
                <dd className="mt-1 font-mono font-semibold text-slate-900">{book.publishYear}</dd>
              </div>
              <div>
                <dt className="flex items-center gap-1 text-slate-500">
                  <Hash className="h-3.5 w-3.5" aria-hidden="true" /> ISBN
                </dt>
                <dd className="mt-1 font-mono font-semibold text-slate-900">
                  {book.isbn || "-"}
                </dd>
              </div>
              <div>
                <dt className="flex items-center gap-1 text-slate-500">
                  <Eye className="h-3.5 w-3.5" aria-hidden="true" /> Dilihat
                </dt>
                <dd className="mt-1 font-mono font-semibold text-slate-900">
                  {(book.viewCount + 1).toLocaleString("id-ID")} kali
                </dd>
              </div>
              <div>
                <dt className="flex items-center gap-1 text-slate-500">
                  <BookOpen className="h-3.5 w-3.5" aria-hidden="true" /> Bahasa
                </dt>
                <dd className="mt-1 font-semibold text-slate-900">{book.language}</dd>
              </div>
              <div>
                <dt className="flex items-center gap-1 text-slate-500">
                  <Layers className="h-3.5 w-3.5" aria-hidden="true" /> Stok Fisik
                </dt>
                <dd className="mt-1 font-mono font-semibold text-slate-900">
                  {book.format === "EBOOK"
                    ? "Khusus E-Book"
                    : `${book.availableCopies} / ${book.totalCopies} eks`}
                </dd>
              </div>
            </dl>

            {/* Synopsis */}
            <div>
              <h2 className="font-heading text-sm font-bold text-slate-900">Ringkasan Koleksi</h2>
              <p className="mt-2 text-sm leading-relaxed text-slate-600">
                {book.synopsis || "Ringkasan koleksi belum tersedia."}
              </p>
            </div>

            {/* Interactive actions & citation */}
            <BookDetailActions
              book={{
                id: book.id,
                title: book.title,
                author: book.author,
                publisher: book.publisher,
                publishYear: book.publishYear,
                isbn: book.isbn,
                format: book.format,
                availableCopies: book.availableCopies,
                ebookUrl: book.ebookUrl,
                categoryName: book.categoryName,
                categorySlug: book.categorySlug,
              }}
              isLoggedIn={Boolean(session)}
              initialBookmarked={isBookmarked}
              activeLoanStatus={activeLoanStatus}
            />
          </div>
        </div>
      </article>

      {/* Related books */}
      {relatedBooks.length > 0 && (
        <section className="space-y-4">
          <h2 className="font-heading text-lg font-extrabold text-slate-900">
            Koleksi Serupa dalam Kategori {book.categoryName}
          </h2>
          <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
            {relatedBooks.map((rel) => (
              <Link
                key={rel.id}
                href={`/catalog/${rel.id}`}
                className="group af-card flex flex-col p-3.5 transition-all hover:-translate-y-0.5 hover:border-brand/50"
              >
                <BookCover
                  title={rel.title}
                  author={rel.author}
                  callNumber={rel.callNumber}
                  coverUrl={rel.coverUrl}
                  format={rel.format}
                />
                <h3 className="mt-2.5 line-clamp-2 font-heading text-xs font-bold text-slate-900 group-hover:text-brand-deep">
                  {rel.title}
                </h3>
                <p className="mt-1 line-clamp-1 text-[11px] text-slate-500">{rel.author}</p>
              </Link>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}

