"use server";

import { and, eq, inArray, isNull, sql } from "drizzle-orm";
import { revalidatePath, revalidateTag } from "next/cache";
import { db } from "@/db";
import { books, loans, users } from "@/db/schema";
import { requireAuth, requireRole } from "@/lib/auth";
import {
  calculateOverdueFine,
  DEFAULT_LOAN_DAYS,
  formatRupiah,
  RENEWAL_DAYS,
} from "@/lib/format";
import { CACHE_TAGS } from "@/lib/queries";
import { getClientIp, logAudit } from "@/lib/security";
import { generateNextLoanCode } from "@/lib/sequences";
import { adminCreateLoanSchema } from "@/lib/validators";
import type { ActionResult } from "./auth";

export async function borrowOrHoldBookAction(
  bookId: string
): Promise<ActionResult<{ loanCode: string; status: "BORROWED" | "HOLD" }>> {
  try {
    const session = await requireAuth();
    if (session.user.mustChangePassword) {
      return {
        ok: false,
        message:
          "Anda wajib mengganti kata sandi bawaan terlebih dahulu di Dasbor Anggota sebelum meminjam buku.",
      };
    }
    const userId = session.user.id;

    const result = await db.transaction(async (tx) => {
      const lockedBooks = await tx
        .select()
        .from(books)
        .where(and(eq(books.id, bookId), isNull(books.deletedAt)))
        .for("update");

      const book = lockedBooks[0];
      if (!book) {
        throw new Error("Buku tidak ditemukan di katalog.");
      }

      if (book.format === "EBOOK") {
        throw new Error("Koleksi khusus E-Book dapat langsung diakses tanpa peminjaman fisik.");
      }

      const existingActive = await tx
        .select({ id: loans.id, status: loans.status })
        .from(loans)
        .where(
          and(
            eq(loans.userId, userId),
            eq(loans.bookId, bookId),
            inArray(loans.status, ["BORROWED", "OVERDUE", "HOLD"])
          )
        )
        .limit(1);

      if (existingActive.length > 0) {
        throw new Error(
          existingActive[0].status === "HOLD"
            ? "Anda sudah terdaftar dalam antrean (HOLD) untuk buku ini."
            : "Anda masih memiliki pinjaman aktif untuk buku ini."
        );
      }

      const activeCountRows = await tx
        .select({ total: sql<number>`COUNT(*)::int` })
        .from(loans)
        .where(
          and(eq(loans.userId, userId), inArray(loans.status, ["BORROWED", "OVERDUE"]))
        );

      const loanCode = await generateNextLoanCode(tx);
      const now = new Date();
      const dueAt = new Date(now.getTime() + DEFAULT_LOAN_DAYS * 24 * 60 * 60 * 1000);

      if (book.availableCopies > 0) {
        if ((activeCountRows[0]?.total ?? 0) >= 5) {
          throw new Error("Batas maksimal 5 pinjaman aktif per anggota telah tercapai.");
        }

        await tx
          .update(books)
          .set({
            availableCopies: sql`${books.availableCopies} - 1`,
            updatedAt: now,
          })
          .where(eq(books.id, book.id));

        await tx.insert(loans).values({
          loanCode,
          userId,
          bookId: book.id,
          borrowedAt: now,
          dueAt,
          status: "BORROWED",
          renewCount: 0,
          fineAmount: 0,
          finePaid: false,
        });

        return { loanCode, status: "BORROWED" as const, title: book.title };
      }

      await tx.insert(loans).values({
        loanCode,
        userId,
        bookId: book.id,
        borrowedAt: now,
        dueAt,
        status: "HOLD",
        renewCount: 0,
        fineAmount: 0,
        finePaid: false,
      });

      return { loanCode, status: "HOLD" as const, title: book.title };
    });

    await logAudit({
      actorId: userId,
      action: result.status === "BORROWED" ? "LOAN_SELF_BORROW" : "LOAN_HOLD_CREATED",
      targetType: "loan",
      targetId: result.loanCode,
      metadata: { bookId, title: result.title, status: result.status },
      ipAddress: await getClientIp(),
    });

    revalidateTag(CACHE_TAGS.books);
    revalidateTag(CACHE_TAGS.analytics);
    revalidatePath(`/catalog/${bookId}`);
    revalidatePath("/dashboard");
    revalidatePath("/admin/circulation");

    return {
      ok: true,
      message:
        result.status === "BORROWED"
          ? `Peminjaman berhasil dengan kode ${result.loanCode}. Jatuh tempo dalam 14 hari.`
          : `Stok fisik sedang habis. Anda masuk antrean HOLD (${result.loanCode}).`,
      data: { loanCode: result.loanCode, status: result.status },
    };
  } catch (err) {
    return {
      ok: false,
      message: err instanceof Error ? err.message : "Gagal memproses peminjaman buku.",
    };
  }
}

export async function selfRenewLoanAction(loanId: string): Promise<ActionResult> {
  try {
    const session = await requireAuth();
    if (session.user.mustChangePassword) {
      return {
        ok: false,
        message:
          "Anda wajib mengganti kata sandi bawaan terlebih dahulu di Dasbor Anggota sebelum memperpanjang pinjaman.",
      };
    }
    const userId = session.user.id;

    const renewed = await db.transaction(async (tx) => {
      const lockedLoans = await tx
        .select()
        .from(loans)
        .where(and(eq(loans.id, loanId), eq(loans.userId, userId)))
        .for("update");

      const loan = lockedLoans[0];
      if (!loan) {
        throw new Error("Data pinjaman tidak ditemukan pada akun Anda.");
      }

      if (loan.status !== "BORROWED") {
        throw new Error("Hanya pinjaman berstatus aktif yang dapat diperpanjang.");
      }

      if (loan.renewCount >= 1) {
        throw new Error("Perpanjangan mandiri hanya berlaku 1 kali per transaksi pinjaman.");
      }

      const now = new Date();
      if (loan.dueAt < now) {
        throw new Error(
          "Pinjaman sudah melewati jatuh tempo dan tidak dapat diperpanjang secara mandiri."
        );
      }

      const holdQueue = await tx
        .select({ id: loans.id })
        .from(loans)
        .where(and(eq(loans.bookId, loan.bookId), eq(loans.status, "HOLD")))
        .limit(1);

      if (holdQueue.length > 0) {
        throw new Error(
          "Buku ini sedang diantre anggota lain (HOLD), sehingga masa pinjam tidak dapat diperpanjang."
        );
      }

      const nextDueAt = new Date(loan.dueAt.getTime() + RENEWAL_DAYS * 24 * 60 * 60 * 1000);

      await tx
        .update(loans)
        .set({
          dueAt: nextDueAt,
          renewCount: loan.renewCount + 1,
        })
        .where(eq(loans.id, loan.id));

      return { loanCode: loan.loanCode, nextDueAt };
    });

    await logAudit({
      actorId: userId,
      action: "LOAN_SELF_RENEW",
      targetType: "loan",
      targetId: renewed.loanCode,
      metadata: { nextDueAt: renewed.nextDueAt.toISOString() },
      ipAddress: await getClientIp(),
    });

    revalidatePath("/dashboard");
    revalidatePath("/admin/circulation");
    return {
      ok: true,
      message: `Masa pinjam ${renewed.loanCode} diperpanjang 7 hari.`,
    };
  } catch (err) {
    return {
      ok: false,
      message: err instanceof Error ? err.message : "Gagal memperpanjang masa pinjam.",
    };
  }
}

export async function cancelOwnHoldAction(loanId: string): Promise<ActionResult> {
  try {
    const session = await requireAuth();

    const deleted = await db
      .delete(loans)
      .where(
        and(
          eq(loans.id, loanId),
          eq(loans.userId, session.user.id),
          eq(loans.status, "HOLD")
        )
      )
      .returning({ loanCode: loans.loanCode });

    if (deleted.length === 0) {
      return { ok: false, message: "Antrean HOLD tidak ditemukan pada akun Anda." };
    }

    revalidatePath("/dashboard");
    revalidatePath("/admin/circulation");
    return {
      ok: true,
      message: `Antrean ${deleted[0].loanCode} telah dibatalkan.`,
    };
  } catch (err) {
    return {
      ok: false,
      message: err instanceof Error ? err.message : "Gagal membatalkan antrean.",
    };
  }
}

export async function adminCreateLoanAction(input: {
  memberCode: string;
  catalogCode: string;
  durationDays?: number;
}): Promise<ActionResult<{ loanCode: string }>> {
  try {
    const session = await requireRole(["ADMIN", "STAFF"]);
    const parsed = adminCreateLoanSchema.safeParse(input);
    if (!parsed.success) {
      return {
        ok: false,
        message: "Periksa kembali kode anggota dan kode katalog buku.",
        fieldErrors: parsed.error.flatten().fieldErrors,
      };
    }

    const { memberCode, catalogCode, durationDays } = parsed.data;

    const created = await db.transaction(async (tx) => {
      const targetUsers = await tx
        .select()
        .from(users)
        .where(and(eq(users.memberCode, memberCode.toUpperCase()), isNull(users.deletedAt)))
        .limit(1);

      const member = targetUsers[0];
      if (!member) {
        throw new Error(`Anggota dengan kode ${memberCode} tidak ditemukan.`);
      }
      if (member.status !== "ACTIVE") {
        throw new Error("Akun anggota sedang ditangguhkan dan tidak dapat meminjam.");
      }

      const lockedBooks = await tx
        .select()
        .from(books)
        .where(and(eq(books.catalogCode, catalogCode.toUpperCase()), isNull(books.deletedAt)))
        .for("update");

      const book = lockedBooks[0];
      if (!book) {
        throw new Error(`Buku dengan kode katalog ${catalogCode} tidak ditemukan.`);
      }
      if (book.format === "EBOOK") {
        throw new Error("Buku format E-Book tidak menggunakan transaksi pinjam fisik.");
      }
      if (book.availableCopies <= 0) {
        throw new Error("Eksemplar tersedia habis (0). Tidak dapat memproses peminjaman.");
      }

      const now = new Date();
      const dueAt = new Date(now.getTime() + durationDays * 24 * 60 * 60 * 1000);
      const loanCode = await generateNextLoanCode(tx);

      await tx
        .update(books)
        .set({
          availableCopies: sql`${books.availableCopies} - 1`,
          updatedAt: now,
        })
        .where(eq(books.id, book.id));

      await tx.insert(loans).values({
        loanCode,
        userId: member.id,
        bookId: book.id,
        borrowedAt: now,
        dueAt,
        status: "BORROWED",
        renewCount: 0,
        fineAmount: 0,
        finePaid: false,
        processedBy: session.user.id,
      });

      return { loanCode, memberId: member.id, bookId: book.id };
    });

    await logAudit({
      actorId: session.user.id,
      action: "ADMIN_LOAN_CREATE",
      targetType: "loan",
      targetId: created.loanCode,
      metadata: { memberCode, catalogCode, durationDays },
      ipAddress: await getClientIp(),
    });

    revalidateTag(CACHE_TAGS.books);
    revalidateTag(CACHE_TAGS.analytics);
    revalidatePath("/admin/circulation");
    revalidatePath("/dashboard");

    return {
      ok: true,
      message: `Transaksi peminjaman ${created.loanCode} berhasil dicatat.`,
      data: { loanCode: created.loanCode },
    };
  } catch (err) {
    return {
      ok: false,
      message: err instanceof Error ? err.message : "Gagal mencatat peminjaman.",
    };
  }
}

export async function adminReturnLoanAction(loanId: string): Promise<ActionResult> {
  try {
    const session = await requireRole(["ADMIN", "STAFF"]);

    const summary = await db.transaction(async (tx) => {
      const lockedLoans = await tx
        .select()
        .from(loans)
        .where(eq(loans.id, loanId))
        .for("update");

      const loan = lockedLoans[0];
      if (!loan) {
        throw new Error("Data transaksi peminjaman tidak ditemukan.");
      }

      if (loan.status !== "BORROWED" && loan.status !== "OVERDUE") {
        throw new Error("Transaksi ini tidak berstatus sedang dipinjam.");
      }

      const lockedBooks = await tx
        .select()
        .from(books)
        .where(eq(books.id, loan.bookId))
        .for("update");

      const book = lockedBooks[0];
      const now = new Date();
      const fineAmount = calculateOverdueFine(loan.dueAt, now);

      await tx
        .update(loans)
        .set({
          status: "RETURNED",
          returnedAt: now,
          fineAmount,
          finePaid: fineAmount === 0,
          processedBy: session.user.id,
        })
        .where(eq(loans.id, loan.id));

      if (book && book.availableCopies < book.totalCopies) {
        await tx
          .update(books)
          .set({
            availableCopies: sql`${books.availableCopies} + 1`,
            updatedAt: now,
          })
          .where(eq(books.id, book.id));
      }

      return { loanCode: loan.loanCode, fineAmount };
    });

    await logAudit({
      actorId: session.user.id,
      action: "ADMIN_LOAN_RETURN",
      targetType: "loan",
      targetId: summary.loanCode,
      metadata: { fineAmount: summary.fineAmount },
      ipAddress: await getClientIp(),
    });

    revalidateTag(CACHE_TAGS.books);
    revalidateTag(CACHE_TAGS.analytics);
    revalidatePath("/admin/circulation");
    revalidatePath("/dashboard");

    return {
      ok: true,
      message:
        summary.fineAmount > 0
          ? `Pengembalian ${summary.loanCode} selesai. Denda keterlambatan: ${formatRupiah(summary.fineAmount)}.`
          : `Pengembalian ${summary.loanCode} selesai tepat waktu tanpa denda.`,
    };
  } catch (err) {
    return {
      ok: false,
      message: err instanceof Error ? err.message : "Gagal memproses pengembalian.",
    };
  }
}

export async function adminMarkFinePaidAction(loanId: string): Promise<ActionResult> {
  try {
    const session = await requireRole(["ADMIN", "STAFF"]);

    const [updated] = await db
      .update(loans)
      .set({ finePaid: true, processedBy: session.user.id })
      .where(eq(loans.id, loanId))
      .returning({ loanCode: loans.loanCode, fineAmount: loans.fineAmount });

    if (!updated) {
      return { ok: false, message: "Transaksi denda tidak ditemukan." };
    }

    await logAudit({
      actorId: session.user.id,
      action: "ADMIN_FINE_PAID",
      targetType: "loan",
      targetId: updated.loanCode,
      metadata: { fineAmount: updated.fineAmount },
      ipAddress: await getClientIp(),
    });

    revalidatePath("/admin/circulation");
    revalidatePath("/dashboard");
    return { ok: true, message: `Denda transaksi ${updated.loanCode} ditandai lunas.` };
  } catch (err) {
    return {
      ok: false,
      message: err instanceof Error ? err.message : "Gagal memperbarui status denda.",
    };
  }
}

export async function adminFulfillHoldAction(loanId: string): Promise<ActionResult> {
  try {
    const session = await requireRole(["ADMIN", "STAFF"]);

    const fulfilled = await db.transaction(async (tx) => {
      const lockedLoans = await tx
        .select()
        .from(loans)
        .where(and(eq(loans.id, loanId), eq(loans.status, "HOLD")))
        .for("update");

      const holdLoan = lockedLoans[0];
      if (!holdLoan) {
        throw new Error("Antrean HOLD tidak ditemukan.");
      }

      const lockedBooks = await tx
        .select()
        .from(books)
        .where(eq(books.id, holdLoan.bookId))
        .for("update");

      const book = lockedBooks[0];
      if (!book || book.availableCopies <= 0) {
        throw new Error("Stok fisik buku masih 0. Proses pengembalian eksemplar terlebih dahulu.");
      }

      const now = new Date();
      const dueAt = new Date(now.getTime() + DEFAULT_LOAN_DAYS * 24 * 60 * 60 * 1000);

      await tx
        .update(books)
        .set({
          availableCopies: sql`${books.availableCopies} - 1`,
          updatedAt: now,
        })
        .where(eq(books.id, book.id));

      await tx
        .update(loans)
        .set({
          status: "BORROWED",
          borrowedAt: now,
          dueAt,
          processedBy: session.user.id,
        })
        .where(eq(loans.id, holdLoan.id));

      return { loanCode: holdLoan.loanCode };
    });

    await logAudit({
      actorId: session.user.id,
      action: "ADMIN_HOLD_FULFILLED",
      targetType: "loan",
      targetId: fulfilled.loanCode,
      ipAddress: await getClientIp(),
    });

    revalidateTag(CACHE_TAGS.books);
    revalidateTag(CACHE_TAGS.analytics);
    revalidatePath("/admin/circulation");
    revalidatePath("/dashboard");
    return {
      ok: true,
      message: `Antrean ${fulfilled.loanCode} diaktifkan menjadi pinjaman BORROWED.`,
    };
  } catch (err) {
    return {
      ok: false,
      message: err instanceof Error ? err.message : "Gagal memproses antrean HOLD.",
    };
  }
}

