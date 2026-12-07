import { desc, eq } from "drizzle-orm";
import type { Metadata } from "next";
import { CirculationManager } from "@/components/admin/CirculationManager";
import { db } from "@/db";
import { books, loans, users } from "@/db/schema";
import { requireRole } from "@/lib/auth";
import { calculateOverdueFine } from "@/lib/format";

export const metadata: Metadata = {
  title: "Meja Sirkulasi",
};

export const dynamic = "force-dynamic";

export default async function AdminCirculationPage() {
  await requireRole(["ADMIN", "STAFF"], { redirectTo: "/dashboard" });

  const rows = await db
    .select({
      id: loans.id,
      loanCode: loans.loanCode,
      memberCode: users.memberCode,
      memberName: users.fullName,
      catalogCode: books.catalogCode,
      bookTitle: books.title,
      borrowedAt: loans.borrowedAt,
      dueAt: loans.dueAt,
      returnedAt: loans.returnedAt,
      status: loans.status,
      fineAmount: loans.fineAmount,
      finePaid: loans.finePaid,
    })
    .from(loans)
    .innerJoin(users, eq(loans.userId, users.id))
    .innerJoin(books, eq(loans.bookId, books.id))
    .orderBy(desc(loans.createdAt))
    .limit(200);

  const now = new Date();
  const formatted = rows.map((r) => ({
    ...r,
    borrowedAt: r.borrowedAt.toISOString(),
    dueAt: r.dueAt.toISOString(),
    returnedAt: r.returnedAt ? r.returnedAt.toISOString() : null,
    estimatedFineNow:
      r.status === "BORROWED" || r.status === "OVERDUE"
        ? calculateOverdueFine(r.dueAt, now)
        : r.fineAmount,
  }));

  return (
    <div className="space-y-5">
      <div>
        <h1 className="font-heading text-2xl font-extrabold text-slate-900">
          Meja Sirkulasi &amp; Pengembalian
        </h1>
        <p className="mt-1 text-sm text-slate-600">
          Kelola peminjaman baru, pengembalian dengan hitung denda otomatis Rp 1.000/hari, antrean
          HOLD, dan ekspor CSV aman.
        </p>
      </div>

      <CirculationManager loans={formatted} />
    </div>
  );
}

