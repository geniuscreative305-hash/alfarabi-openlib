import { desc, eq, isNull } from "drizzle-orm";
import type { Metadata } from "next";
import { CatalogManager } from "@/components/admin/CatalogManager";
import { dbRead as db } from "@/db";
import { books, categories } from "@/db/schema";
import { requireRole } from "@/lib/auth";
import { listCategoriesWithCounts } from "@/lib/categories";

export const metadata: Metadata = {
  title: "Admin Katalog",
};

export const dynamic = "force-dynamic";

export default async function AdminCatalogPage() {
  await requireRole(["ADMIN", "STAFF"], { redirectTo: "/dashboard" });

  const [allBooks, allCategories] = await Promise.all([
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
        categoryId: books.categoryId,
        categoryName: categories.name,
        format: books.format,
        totalCopies: books.totalCopies,
        availableCopies: books.availableCopies,
        coverUrl: books.coverUrl,
        ebookUrl: books.ebookUrl,
        synopsis: books.synopsis,
        language: books.language,
      })
      .from(books)
      .innerJoin(categories, eq(books.categoryId, categories.id))
      .where(isNull(books.deletedAt))
      .orderBy(desc(books.createdAt)),
    listCategoriesWithCounts(),
  ]);

  return (
    <div className="space-y-5">
      <div>
        <h1 className="font-heading text-2xl font-extrabold text-slate-900">
          Manajemen Katalog Koleksi
        </h1>
        <p className="mt-1 text-sm text-slate-600">
          Tambah, ubah, kelola kategori klasifikasi, atau arsipkan buku dengan soft delete agar
          riwayat sirkulasi tetap utuh.
        </p>
      </div>

      <CatalogManager books={allBooks} categories={allCategories} />
    </div>
  );
}
