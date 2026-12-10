import { and, desc, eq, inArray } from "drizzle-orm";
import { dbRead } from "@/db";
import { books, loans } from "@/db/schema";
import { calculateOverdueFine } from "@/lib/format";
import { getMobileAuthSession, mobileError, mobileOk } from "@/lib/mobile-api";

export async function GET(request: Request) {
  try {
    const session = await getMobileAuthSession(request);
    if (!session) {
      return mobileError(
        "UNAUTHORIZED",
        "Sesi Anda tidak valid atau telah berakhir. Silakan masuk kembali.",
        { status: 401 }
      );
    }

    const userId = session.user.id;
    const now = new Date();

    const rows = await dbRead
      .select({
        id: loans.id,
        loanCode: loans.loanCode,
        bookId: loans.bookId,
        borrowedAt: loans.borrowedAt,
        dueAt: loans.dueAt,
        returnedAt: loans.returnedAt,
        renewCount: loans.renewCount,
        status: loans.status,
        fineAmount: loans.fineAmount,
        finePaid: loans.finePaid,
        bookTitle: books.title,
        bookAuthor: books.author,
        bookCoverUrl: books.coverUrl,
        catalogCode: books.catalogCode,
        callNumber: books.callNumber,
      })
      .from(loans)
      .innerJoin(books, eq(loans.bookId, books.id))
      .where(eq(loans.userId, userId))
      .orderBy(desc(loans.borrowedAt));

    const activeBookIds = Array.from(
      new Set(
        rows
          .filter((r) => r.status === "BORROWED" || r.status === "OVERDUE")
          .map((r) => r.bookId)
      )
    );

    const holdBookIds = new Set<string>();
    if (activeBookIds.length > 0) {
      const holdRows = await dbRead
        .select({ bookId: loans.bookId })
        .from(loans)
        .where(and(inArray(loans.bookId, activeBookIds), eq(loans.status, "HOLD")));
      for (const h of holdRows) {
        holdBookIds.add(h.bookId);
      }
    }

    const activeLoans = [];
    const historyLoans = [];

    for (const row of rows) {
      const msDiff = row.dueAt.getTime() - now.getTime();
      const daysRemaining = Math.ceil(msDiff / (24 * 60 * 60 * 1000));
      const isOverdue =
        (row.status === "BORROWED" || row.status === "OVERDUE") && row.dueAt < now;
      const estimatedFine = isOverdue ? calculateOverdueFine(row.dueAt, now) : row.fineAmount;
      const hasHoldQueue = holdBookIds.has(row.bookId);

      let canRenew = false;
      let renewBlockReason: string | null = null;

      if (row.status === "BORROWED") {
        if (session.user.mustChangePassword) {
          renewBlockReason = "Ganti kata sandi bawaan terlebih dahulu.";
        } else if (row.renewCount >= 1) {
          renewBlockReason = "Sudah mencapai batas 1x perpanjangan.";
        } else if (isOverdue) {
          renewBlockReason = "Pinjaman sudah melewati jatuh tempo.";
        } else if (hasHoldQueue) {
          renewBlockReason = "Buku sedang diantre anggota lain.";
        } else {
          canRenew = true;
        }
      }

      const mapped = {
        id: row.id,
        loanCode: row.loanCode,
        bookId: row.bookId,
        bookTitle: row.bookTitle,
        bookAuthor: row.bookAuthor,
        bookCoverUrl: row.bookCoverUrl,
        catalogCode: row.catalogCode,
        callNumber: row.callNumber,
        borrowedAt: row.borrowedAt.toISOString(),
        dueAt: row.dueAt.toISOString(),
        returnedAt: row.returnedAt ? row.returnedAt.toISOString() : null,
        renewCount: row.renewCount,
        status: isOverdue ? "OVERDUE" : row.status,
        fineAmount: row.fineAmount,
        finePaid: row.finePaid,
        daysRemaining,
        isOverdue,
        estimatedFine,
        hasHoldQueue,
        canRenew,
        renewBlockReason,
      };

      if (row.status === "BORROWED" || row.status === "OVERDUE" || row.status === "HOLD") {
        activeLoans.push(mapped);
      } else {
        historyLoans.push(mapped);
      }
    }

    return mobileOk(
      {
        activeLoans,
        historyLoans,
        summary: {
          activeCount: activeLoans.length,
          historyCount: historyLoans.length,
          overdueCount: activeLoans.filter((l) => l.isOverdue).length,
        },
      },
      { noStore: true }
    );
  } catch (err) {
    console.error("[GET /api/mobile/member/loans] Error:", err);
    return mobileError("SERVER_ERROR", "Gagal memuat daftar peminjaman Anda.", { status: 500 });
  }
}

