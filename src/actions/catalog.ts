"use server";

import { and, eq, isNull } from "drizzle-orm";
import { revalidatePath, revalidateTag } from "next/cache";
import { db } from "@/db";
import { bookmarks, books, dailyVisits } from "@/db/schema";
import { getSession, requireAuth, requireRole } from "@/lib/auth";
import { CACHE_TAGS } from "@/lib/queries";
import {
  getClientIp,
  isStrictHttpsUrl,
  logAudit,
  normalizeOptionalHttpsUrl,
} from "@/lib/security";
import { generateNextCatalogCode } from "@/lib/sequences";
import { bookFormSchema } from "@/lib/validators";
import type { ActionResult } from "./auth";

export async function toggleBookmarkAction(
  bookId: string
): Promise<ActionResult<{ bookmarked: boolean }>> {
  try {
    const session = await requireAuth();

    const targetBook = await db
      .select({ id: books.id })
      .from(books)
      .where(and(eq(books.id, bookId), isNull(books.deletedAt)))
      .limit(1);

    if (targetBook.length === 0) {
      return { ok: false, message: "Koleksi buku tidak ditemukan." };
    }

    const existing = await db
      .select({ id: bookmarks.id })
      .from(bookmarks)
      .where(and(eq(bookmarks.userId, session.user.id), eq(bookmarks.bookId, bookId)))
      .limit(1);

    if (existing.length > 0) {
      await db
        .delete(bookmarks)
        .where(and(eq(bookmarks.userId, session.user.id), eq(bookmarks.bookId, bookId)));
      revalidatePath(`/catalog/${bookId}`);
      revalidatePath("/dashboard");
      return {
        ok: true,
        message: "Buku dihapus dari daftar simpanan Anda.",
        data: { bookmarked: false },
      };
    }

    await db.insert(bookmarks).values({
      userId: session.user.id,
      bookId,
    });
    revalidatePath(`/catalog/${bookId}`);
    revalidatePath("/dashboard");
    return {
      ok: true,
      message: "Buku ditambahkan ke daftar simpanan Anda.",
      data: { bookmarked: true },
    };
  } catch (err) {
    return {
      ok: false,
      message: err instanceof Error ? err.message : "Gagal memperbarui bookmark.",
    };
  }
}

export async function recordEbookAccessAction(
  bookId: string
): Promise<ActionResult<{ ebookUrl: string }>> {
  try {
    const session = await getSession();

    const found = await db
      .select({
        id: books.id,
        title: books.title,
        ebookUrl: books.ebookUrl,
        format: books.format,
      })
      .from(books)
      .where(and(eq(books.id, bookId), isNull(books.deletedAt)))
      .limit(1);

    const book = found[0];
    if (!book || !book.ebookUrl || !isStrictHttpsUrl(book.ebookUrl)) {
      return { ok: false, message: "Tautan e-book tidak tersedia atau tidak valid." };
    }

    await db.insert(dailyVisits).values({
      userId: session?.user.id ?? null,
      memberCode: session?.user.memberCode ?? null,
      visitType: "DIGITAL_ACCESS",
      zoneName: "Pojok Digital & Multimedia",
    });

    revalidateTag(CACHE_TAGS.analytics);
    return {
      ok: true,
      message: "Akses koleksi digital tercatat.",
      data: { ebookUrl: book.ebookUrl },
    };
  } catch {
    return { ok: false, message: "Gagal membuka akses koleksi digital." };
  }
}

export async function createBookAction(
  input: Record<string, unknown>
): Promise<ActionResult<{ id: string; catalogCode: string }>> {
  try {
    const session = await requireRole(["ADMIN", "STAFF"]);
    const parsed = bookFormSchema.safeParse(input);
    if (!parsed.success) {
      return {
        ok: false,
        message: "Data koleksi buku belum valid.",
        fieldErrors: parsed.error.flatten().fieldErrors,
      };
    }

    const data = parsed.data;
    const coverUrl = normalizeOptionalHttpsUrl(data.coverUrl);
    const ebookUrl = normalizeOptionalHttpsUrl(data.ebookUrl);

    const created = await db.transaction(async (tx) => {
      const catalogCode =
        data.catalogCode && data.catalogCode.length >= 4
          ? data.catalogCode
          : await generateNextCatalogCode(tx);

      const [inserted] = await tx
        .insert(books)
        .values({
          catalogCode,
          isbn: data.isbn,
          title: data.title,
          author: data.author,
          publisher: data.publisher,
          publishYear: data.publishYear,
          callNumber: data.callNumber,
          categoryId: data.categoryId,
          format: data.format,
          totalCopies: data.format === "EBOOK" ? 0 : data.totalCopies,
          availableCopies: data.format === "EBOOK" ? 0 : data.availableCopies,
          coverUrl,
          ebookUrl,
          synopsis: data.synopsis,
          language: data.language,
        })
        .returning({ id: books.id, catalogCode: books.catalogCode });

      return inserted;
    });

    await logAudit({
      actorId: session.user.id,
      action: "CATALOG_CREATE",
      targetType: "book",
      targetId: created.id,
      metadata: { catalogCode: created.catalogCode, title: data.title },
      ipAddress: await getClientIp(),
    });

    revalidateTag(CACHE_TAGS.books);
    revalidatePath("/");
    revalidatePath("/catalog");
    revalidatePath("/admin/catalog");

    return {
      ok: true,
      message: `Koleksi baru berhasil ditambahkan (${created.catalogCode}).`,
      data: created,
    };
  } catch (err) {
    return {
      ok: false,
      message: err instanceof Error ? err.message : "Gagal menambahkan koleksi buku.",
    };
  }
}

export async function updateBookAction(
  bookId: string,
  input: Record<string, unknown>
): Promise<ActionResult> {
  try {
    const session = await requireRole(["ADMIN", "STAFF"]);
    const parsed = bookFormSchema.safeParse(input);
    if (!parsed.success) {
      return {
        ok: false,
        message: "Data perubahan buku belum valid.",
        fieldErrors: parsed.error.flatten().fieldErrors,
      };
    }

    const data = parsed.data;
    const coverUrl = normalizeOptionalHttpsUrl(data.coverUrl);
    const ebookUrl = normalizeOptionalHttpsUrl(data.ebookUrl);

    const [updated] = await db
      .update(books)
      .set({
        isbn: data.isbn,
        title: data.title,
        author: data.author,
        publisher: data.publisher,
        publishYear: data.publishYear,
        callNumber: data.callNumber,
        categoryId: data.categoryId,
        format: data.format,
        totalCopies: data.format === "EBOOK" ? 0 : data.totalCopies,
        availableCopies: data.format === "EBOOK" ? 0 : data.availableCopies,
        coverUrl,
        ebookUrl,
        synopsis: data.synopsis,
        language: data.language,
        updatedAt: new Date(),
      })
      .where(and(eq(books.id, bookId), isNull(books.deletedAt)))
      .returning({ id: books.id, catalogCode: books.catalogCode });

    if (!updated) {
      return { ok: false, message: "Buku tidak ditemukan atau sudah diarsipkan." };
    }

    await logAudit({
      actorId: session.user.id,
      action: "CATALOG_UPDATE",
      targetType: "book",
      targetId: updated.id,
      metadata: { catalogCode: updated.catalogCode, title: data.title },
      ipAddress: await getClientIp(),
    });

    revalidateTag(CACHE_TAGS.books);
    revalidatePath("/");
    revalidatePath("/catalog");
    revalidatePath(`/catalog/${bookId}`);
    revalidatePath("/admin/catalog");

    return { ok: true, message: "Data koleksi buku berhasil diperbarui." };
  } catch (err) {
    return {
      ok: false,
      message: err instanceof Error ? err.message : "Gagal memperbarui data buku.",
    };
  }
}

export async function softDeleteBookAction(bookId: string): Promise<ActionResult> {
  try {
    const session = await requireRole(["ADMIN", "STAFF"]);

    const [archived] = await db
      .update(books)
      .set({ deletedAt: new Date(), updatedAt: new Date() })
      .where(and(eq(books.id, bookId), isNull(books.deletedAt)))
      .returning({ id: books.id, title: books.title, catalogCode: books.catalogCode });

    if (!archived) {
      return { ok: false, message: "Buku tidak ditemukan atau sudah diarsipkan." };
    }

    await logAudit({
      actorId: session.user.id,
      action: "CATALOG_SOFT_DELETE",
      targetType: "book",
      targetId: archived.id,
      metadata: { catalogCode: archived.catalogCode, title: archived.title },
      ipAddress: await getClientIp(),
    });

    revalidateTag(CACHE_TAGS.books);
    revalidatePath("/");
    revalidatePath("/catalog");
    revalidatePath("/admin/catalog");

    return {
      ok: true,
      message: `Koleksi "${archived.title}" diarsipkan (soft delete) tanpa menghapus riwayat sirkulasi.`,
    };
  } catch (err) {
    return {
      ok: false,
      message: err instanceof Error ? err.message : "Gagal mengarsipkan buku.",
    };
  }
}

