import { desc, eq } from "drizzle-orm";
import { NextResponse } from "next/server";
import { db } from "@/db";
import { books, loans, users } from "@/db/schema";
import { getSession } from "@/lib/auth";
import { formatDateTimeId, getJakartaParts } from "@/lib/format";
import { getClientIp, logAudit, sanitizeCsvCell } from "@/lib/security";

export async function GET() {
  const session = await getSession();
  if (!session || (session.user.role !== "ADMIN" && session.user.role !== "STAFF")) {
    return NextResponse.json({ error: "Akses ditolak." }, { status: 403 });
  }

  const rows = await db
    .select({
      loanCode: loans.loanCode,
      memberCode: users.memberCode,
      memberName: users.fullName,
      catalogCode: books.catalogCode,
      bookTitle: books.title,
      status: loans.status,
      borrowedAt: loans.borrowedAt,
      dueAt: loans.dueAt,
      returnedAt: loans.returnedAt,
      renewCount: loans.renewCount,
      fineAmount: loans.fineAmount,
      finePaid: loans.finePaid,
    })
    .from(loans)
    .innerJoin(users, eq(loans.userId, users.id))
    .innerJoin(books, eq(loans.bookId, books.id))
    .orderBy(desc(loans.createdAt))
    .limit(5000);

  const headers = [
    "Kode Transaksi",
    "Kode Anggota",
    "Nama Anggota",
    "Kode Katalog",
    "Judul Buku",
    "Status",
    "Tanggal Pinjam",
    "Jatuh Tempo",
    "Tanggal Kembali",
    "Perpanjangan",
    "Denda (IDR)",
    "Status Denda",
  ];

  const csvLines = [
    headers.map(sanitizeCsvCell).join(","),
    ...rows.map((r) =>
      [
        r.loanCode,
        r.memberCode,
        r.memberName,
        r.catalogCode,
        r.bookTitle,
        r.status,
        formatDateTimeId(r.borrowedAt),
        formatDateTimeId(r.dueAt),
        r.returnedAt ? formatDateTimeId(r.returnedAt) : "-",
        r.renewCount,
        r.fineAmount,
        r.fineAmount === 0 ? "Tidak Ada" : r.finePaid ? "Lunas" : "Belum Lunas",
      ]
        .map(sanitizeCsvCell)
        .join(",")
    ),
  ];

  await logAudit({
    actorId: session.user.id,
    action: "ADMIN_CIRCULATION_EXPORT_CSV",
    targetType: "loan",
    targetId: "bulk",
    metadata: { exportedRows: rows.length },
    ipAddress: await getClientIp(),
  });

  const { dateYmd } = getJakartaParts();
  const bom = "\uFEFF";

  return new NextResponse(bom + csvLines.join("\r\n"), {
    status: 200,
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="sirkulasi-alfarabi-${dateYmd}.csv"`,
      "Cache-Control": "no-store",
    },
  });
}

