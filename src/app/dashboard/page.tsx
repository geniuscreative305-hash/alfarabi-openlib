import { and, asc, desc, eq, inArray, isNull } from "drizzle-orm";
import { BookOpen, CalendarClock, CreditCard, ShieldCheck } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { MemberDashboardClient } from "@/components/dashboard/MemberDashboardClient";
import { MemberQrCard } from "@/components/dashboard/MemberQrCard";
import { StudentWorksPanel } from "@/components/dashboard/StudentWorksPanel";
import { dbRead as db } from "@/db";
import {
  academicWorkFiles,
  academicWorks,
  bookmarks,
  bookRequests,
  books,
  loans,
  roomReservations,
  suggestions,
} from "@/db/schema";
import { requireAuth } from "@/lib/auth";
import { calculateOverdueFine, formatRupiah, getJakartaParts } from "@/lib/format";

export const metadata: Metadata = {
  title: "Dasbor Anggota",
};

export const dynamic = "force-dynamic";

export default async function MemberDashboardPage() {
  const session = await requireAuth({ redirectTo: "/?auth=login&next=/dashboard" });
  const userId = session.user.id;

  const [userLoans, userBookmarks, userReservations, userRequests, userSuggestions, userWorks] =
    await Promise.all([
      db
        .select({
          id: loans.id,
          loanCode: loans.loanCode,
          bookId: loans.bookId,
          bookTitle: books.title,
          catalogCode: books.catalogCode,
          callNumber: books.callNumber,
          borrowedAt: loans.borrowedAt,
          dueAt: loans.dueAt,
          returnedAt: loans.returnedAt,
          renewCount: loans.renewCount,
          status: loans.status,
          fineAmount: loans.fineAmount,
          finePaid: loans.finePaid,
        })
        .from(loans)
        .innerJoin(books, eq(loans.bookId, books.id))
        .where(eq(loans.userId, userId))
        .orderBy(desc(loans.createdAt)),
      db
        .select({
          bookId: books.id,
          title: books.title,
          author: books.author,
          callNumber: books.callNumber,
          availableCopies: books.availableCopies,
          format: books.format,
        })
        .from(bookmarks)
        .innerJoin(books, eq(bookmarks.bookId, books.id))
        .where(and(eq(bookmarks.userId, userId), isNull(books.deletedAt)))
        .orderBy(desc(bookmarks.createdAt)),
      db
        .select()
        .from(roomReservations)
        .where(eq(roomReservations.userId, userId))
        .orderBy(desc(roomReservations.createdAt)),
      db
        .select()
        .from(bookRequests)
        .where(eq(bookRequests.userId, userId))
        .orderBy(desc(bookRequests.createdAt)),
      db
        .select()
        .from(suggestions)
        .where(eq(suggestions.userId, userId))
        .orderBy(desc(suggestions.createdAt)),
      db
        .select()
        .from(academicWorks)
        .where(and(eq(academicWorks.userId, userId), isNull(academicWorks.deletedAt)))
        .orderBy(desc(academicWorks.createdAt)),
    ]);

  // Check if any borrowed books have HOLD queue from other members
  const activeBookIds = userLoans
    .filter((l) => l.status === "BORROWED" || l.status === "OVERDUE")
    .map((l) => l.bookId);

  const booksWithHolds = new Set<string>();
  const userWorkIds = userWorks.map((w) => w.id);

  const [holdRows, workFileRows] = await Promise.all([
    activeBookIds.length > 0
      ? db
          .select({ bookId: loans.bookId })
          .from(loans)
          .where(and(inArray(loans.bookId, activeBookIds), eq(loans.status, "HOLD")))
      : Promise.resolve([]),
    userWorkIds.length > 0
      ? db
          .select()
          .from(academicWorkFiles)
          .where(inArray(academicWorkFiles.workId, userWorkIds))
          .orderBy(asc(academicWorkFiles.sortOrder))
      : Promise.resolve([]),
  ]);

  for (const r of holdRows) {
    booksWithHolds.add(r.bookId);
  }

  const workFilesMap = new Map<
    string,
    Array<{
      sectionCode: string;
      sectionLabel: string;
      fileName: string;
      fileUrl: string;
      sortOrder: number;
    }>
  >();
  for (const wf of workFileRows) {
    const arr = workFilesMap.get(wf.workId) ?? [];
    arr.push({
      sectionCode: wf.sectionCode,
      sectionLabel: wf.sectionLabel,
      fileName: wf.fileName,
      fileUrl: wf.fileUrl,
      sortOrder: wf.sortOrder,
    });
    workFilesMap.set(wf.workId, arr);
  }

  const now = new Date();
  const formattedLoans = userLoans.map((l) => {
    const isActive = l.status === "BORROWED" || l.status === "OVERDUE";
    const estimatedFineNow = isActive ? calculateOverdueFine(l.dueAt, now) : l.fineAmount;
    const isOverdueNow = isActive && l.dueAt < now;
    return {
      ...l,
      borrowedAt: l.borrowedAt.toISOString(),
      dueAt: l.dueAt.toISOString(),
      returnedAt: l.returnedAt ? l.returnedAt.toISOString() : null,
      isOverdueNow,
      estimatedFineNow,
      hasHoldQueue: booksWithHolds.has(l.bookId),
    };
  });

  const activeLoanCount = formattedLoans.filter(
    (l) => l.status === "BORROWED" || l.status === "OVERDUE"
  ).length;
  const holdCount = formattedLoans.filter((l) => l.status === "HOLD").length;
  const unpaidFineTotal = formattedLoans.reduce((sum, l) => {
    if (l.status === "BORROWED" || l.status === "OVERDUE") {
      return sum + l.estimatedFineNow;
    }
    if (l.status === "RETURNED" && !l.finePaid) {
      return sum + l.fineAmount;
    }
    return sum;
  }, 0);

  const { dateYmd } = getJakartaParts();

  return (
    <div className="space-y-6 pb-8">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-heading text-2xl font-extrabold text-slate-900 sm:text-3xl">
            Dasbor Anggota
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Kelola pinjaman aktif, kartu anggota QR, reservasi ruangan, dan layanan mandiri Anda.
          </p>
        </div>

        {(session.user.role === "ADMIN" || session.user.role === "STAFF") && (
          <Link href="/admin" className="af-btn-primary">
            <ShieldCheck className="h-4 w-4" aria-hidden="true" />
            Buka Panel Admin
          </Link>
        )}
      </div>

      {/* Top Row: QR Card + Compact 3-column KPI grid */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        <div className="lg:col-span-6">
          <MemberQrCard
            fullName={session.user.fullName}
            memberCode={session.user.memberCode}
            nim={session.user.nim}
            prodi={session.user.prodi}
            semester={session.user.semester}
            email={session.user.email}
            role={session.user.role}
          />
        </div>

        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:col-span-6 lg:content-start">
          <div className="af-card p-4">
            <div className="flex items-center gap-2 text-xs font-semibold text-slate-500">
              <BookOpen className="h-4 w-4 text-brand-deep" aria-hidden="true" />
              Pinjaman Aktif
            </div>
            <p className="mt-2 font-mono text-2xl font-extrabold text-slate-900">
              {activeLoanCount}
              <span className="ml-1 text-xs font-normal text-slate-400">/ 5</span>
            </p>
          </div>

          <div className="af-card p-4">
            <div className="flex items-center gap-2 text-xs font-semibold text-slate-500">
              <CalendarClock className="h-4 w-4 text-amber-600" aria-hidden="true" />
              Antrean HOLD
            </div>
            <p className="mt-2 font-mono text-2xl font-extrabold text-slate-900">{holdCount}</p>
          </div>

          <div className="af-card col-span-2 p-4 sm:col-span-1">
            <div className="flex items-center gap-2 text-xs font-semibold text-slate-500">
              <CreditCard
                className={`h-4 w-4 ${unpaidFineTotal > 0 ? "text-rose-600" : "text-emerald-600"}`}
                aria-hidden="true"
              />
              Total Denda
            </div>
            <p
              className={`mt-2 font-mono text-lg font-extrabold ${
                unpaidFineTotal > 0 ? "text-rose-600" : "text-emerald-700"
              }`}
            >
              {formatRupiah(unpaidFineTotal)}
            </p>
          </div>
        </div>
      </div>

      <StudentWorksPanel
        defaultAuthorName={session.user.fullName}
        defaultProdi={session.user.prodi ?? ""}
        defaultSemester={session.user.semester ?? ""}
        mustChangePassword={session.user.mustChangePassword}
        works={userWorks.map((w) => ({
          id: w.id,
          workCode: w.workCode,
          authorName: w.authorName,
          prodi: w.prodi,
          semester: w.semester,
          workType: w.workType,
          title: w.title,
          abstract: w.abstract,
          keywords: w.keywords,
          advisor: w.advisor,
          publishYear: w.publishYear,
          fileUrl: w.fileUrl,
          files: workFilesMap.get(w.id) ?? [
            {
              sectionCode: "17_FULLTEXT",
              sectionLabel: "17. Naskah Utama / Full Text",
              fileName: "naskah_utama.pdf",
              fileUrl: w.fileUrl,
              sortOrder: 17,
            },
          ],
          coverUrl: w.coverUrl,
          status: w.status,
          reviewerNote: w.reviewerNote,
          viewCount: w.viewCount,
          downloadCount: w.downloadCount,
          createdAt: w.createdAt.toISOString(),
        }))}
      />

      <MemberDashboardClient
        userName={session.user.fullName}
        todayYmd={dateYmd}
        loans={formattedLoans}
        bookmarks={userBookmarks}
        reservations={userReservations}
        bookRequests={userRequests.map((r) => ({
          id: r.id,
          bookTitle: r.bookTitle,
          author: r.author,
          status: r.status,
          createdAt: r.createdAt.toISOString(),
        }))}
        suggestions={userSuggestions.map((s) => ({
          id: s.id,
          category: s.category,
          message: s.message,
          status: s.status,
          createdAt: s.createdAt.toISOString(),
        }))}
      />
    </div>
  );
}

