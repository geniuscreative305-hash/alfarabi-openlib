import { and, eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { db } from "@/db";
import { loans } from "@/db/schema";
import { RENEWAL_DAYS } from "@/lib/format";
import {
  getMobileAuthSession,
  getRequestIp,
  isValidUuid,
  mobileError,
  mobileOk,
} from "@/lib/mobile-api";
import { logAudit } from "@/lib/security";

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const session = await getMobileAuthSession(request);
    if (!session) {
      return mobileError(
        "UNAUTHORIZED",
        "Sesi Anda tidak valid atau telah berakhir. Silakan masuk kembali.",
        { status: 401 }
      );
    }

    if (session.user.mustChangePassword) {
      return mobileError(
        "PASSWORD_CHANGE_REQUIRED",
        "Anda wajib mengganti kata sandi bawaan terlebih dahulu sebelum memperpanjang pinjaman.",
        { status: 403 }
      );
    }

    const { id: loanId } = await context.params;
    if (!isValidUuid(loanId)) {
      return mobileError("INVALID_ID", "ID pinjaman tidak valid.", { status: 400 });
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
        throw Object.assign(new Error("Data pinjaman tidak ditemukan pada akun Anda."), {
          code: "NOT_FOUND",
          status: 404,
        });
      }

      if (loan.status !== "BORROWED") {
        throw Object.assign(new Error("Hanya pinjaman berstatus aktif yang dapat diperpanjang."), {
          code: "INVALID_STATE",
          status: 409,
        });
      }

      if (loan.renewCount >= 1) {
        throw Object.assign(
          new Error("Perpanjangan mandiri hanya berlaku 1 kali per transaksi pinjaman."),
          { code: "RENEW_LIMIT_REACHED", status: 409 }
        );
      }

      const now = new Date();
      if (loan.dueAt < now) {
        throw Object.assign(
          new Error(
            "Pinjaman sudah melewati jatuh tempo dan tidak dapat diperpanjang secara mandiri."
          ),
          { code: "LOAN_OVERDUE", status: 409 }
        );
      }

      const holdQueue = await tx
        .select({ id: loans.id })
        .from(loans)
        .where(and(eq(loans.bookId, loan.bookId), eq(loans.status, "HOLD")))
        .limit(1);

      if (holdQueue.length > 0) {
        throw Object.assign(
          new Error(
            "Buku ini sedang diantre anggota lain (HOLD), sehingga masa pinjam tidak dapat diperpanjang."
          ),
          { code: "BOOK_ON_HOLD", status: 409 }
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

      return {
        id: loan.id,
        loanCode: loan.loanCode,
        dueAt: nextDueAt.toISOString(),
        renewCount: loan.renewCount + 1,
      };
    });

    await logAudit({
      actorId: userId,
      action: "LOAN_SELF_RENEW_MOBILE",
      targetType: "loan",
      targetId: renewed.loanCode,
      metadata: { nextDueAt: renewed.dueAt, client: "mobile" },
      ipAddress: getRequestIp(request),
    });

    revalidatePath("/dashboard");
    revalidatePath("/admin/circulation");

    return mobileOk(
      {
        ...renewed,
        message: `Masa pinjam ${renewed.loanCode} diperpanjang ${RENEWAL_DAYS} hari.`,
      },
      { noStore: true }
    );
  } catch (err) {
    const typed = err as { code?: string; status?: number; message?: string };
    if (typed.code && typed.status) {
      return mobileError(typed.code, typed.message ?? "Gagal memperpanjang masa pinjam.", {
        status: typed.status,
      });
    }
    console.error("[POST /api/mobile/member/loans/[id]/renew] Error:", err);
    return mobileError("SERVER_ERROR", "Gagal memperpanjang masa pinjam.", { status: 500 });
  }
}

