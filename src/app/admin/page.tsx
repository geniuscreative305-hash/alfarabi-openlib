import { and, count, desc, eq, gte, inArray, isNull, lte } from "drizzle-orm";
import {
  ArrowLeftRight,
  BookCopy,
  Building2,
  ClipboardList,
  Users,
} from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { QuickCheckInCard } from "@/components/admin/QuickCheckInCard";
import { dbRead as db } from "@/db";
import {
  bookRequests,
  books,
  dailyVisits,
  loans,
  roomReservations,
  suggestions,
  users,
} from "@/db/schema";
import { requireRole } from "@/lib/auth";
import { formatDateTimeId, getJakartaTodayRange } from "@/lib/format";

export const metadata: Metadata = {
  title: "Admin Ringkasan",
};

export const dynamic = "force-dynamic";

export default async function AdminOverviewPage() {
  await requireRole(["ADMIN", "STAFF"], { redirectTo: "/dashboard" });
  const { startUtc, endUtc, dateYmd } = getJakartaTodayRange();

  const [
    booksCount,
    usersCount,
    activeLoansCount,
    pendingResCount,
    pendingReqCount,
    newSugCount,
    todayCheckinsCount,
    recentVisits,
  ] = await Promise.all([
    db.select({ total: count(books.id) }).from(books).where(isNull(books.deletedAt)),
    db.select({ total: count(users.id) }).from(users).where(isNull(users.deletedAt)),
    db
      .select({ total: count(loans.id) })
      .from(loans)
      .where(inArray(loans.status, ["BORROWED", "OVERDUE"])),
    db
      .select({ total: count(roomReservations.id) })
      .from(roomReservations)
      .where(eq(roomReservations.status, "PENDING")),
    db
      .select({ total: count(bookRequests.id) })
      .from(bookRequests)
      .where(eq(bookRequests.status, "PENDING")),
    db
      .select({ total: count(suggestions.id) })
      .from(suggestions)
      .where(eq(suggestions.status, "NEW")),
    db
      .select({ total: count(dailyVisits.id) })
      .from(dailyVisits)
      .where(
        and(
          eq(dailyVisits.visitType, "PHYSICAL_CHECKIN"),
          gte(dailyVisits.visitedAt, startUtc),
          lte(dailyVisits.visitedAt, endUtc)
        )
      ),
    db
      .select({
        id: dailyVisits.id,
        memberCode: dailyVisits.memberCode,
        visitType: dailyVisits.visitType,
        zoneName: dailyVisits.zoneName,
        visitedAt: dailyVisits.visitedAt,
      })
      .from(dailyVisits)
      .orderBy(desc(dailyVisits.visitedAt))
      .limit(10),
  ]);

  const kpis = [
    {
      label: "Judul Aktif Katalog",
      value: booksCount[0]?.total ?? 0,
      href: "/admin/catalog",
      icon: BookCopy,
    },
    {
      label: "Pinjaman Berjalan",
      value: activeLoansCount[0]?.total ?? 0,
      href: "/admin/circulation",
      icon: ArrowLeftRight,
    },
    {
      label: "Check-In Fisik Hari Ini",
      value: todayCheckinsCount[0]?.total ?? 0,
      href: "/admin",
      icon: Users,
    },
    {
      label: "Reservasi Menunggu",
      value: pendingResCount[0]?.total ?? 0,
      href: "/admin/services",
      icon: Building2,
    },
    {
      label: "Usulan & Saran Baru",
      value: (pendingReqCount[0]?.total ?? 0) + (newSugCount[0]?.total ?? 0),
      href: "/admin/services",
      icon: ClipboardList,
    },
    {
      label: "Total Akun Terdaftar",
      value: usersCount[0]?.total ?? 0,
      href: "/admin/users",
      icon: Users,
    },
  ];

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-heading text-2xl font-extrabold text-slate-900">
          Ringkasan Operasional Perpustakaan
        </h1>
        <p className="mt-1 text-sm text-slate-600">
          Pemantauan harian ({dateYmd} WIB) dan check-in cepat pengunjung ruang baca.
        </p>
      </div>

      {/* Compact 2-3 column KPI grid */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
        {kpis.map((item) => {
          const Icon = item.icon;
          return (
            <Link
              key={item.label}
              href={item.href}
              className="af-card flex items-center justify-between p-4 transition-colors hover:border-brand"
            >
              <div>
                <p className="text-xs font-semibold text-slate-500">{item.label}</p>
                <p className="mt-1 font-mono text-2xl font-extrabold text-slate-900">
                  {item.value.toLocaleString("id-ID")}
                </p>
              </div>
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-brand-soft text-brand-deep">
                <Icon className="h-5 w-5" aria-hidden="true" />
              </span>
            </Link>
          );
        })}
      </div>

      <QuickCheckInCard />

      {/* Recent visits log */}
      <section className="af-card overflow-hidden">
        <div className="border-b border-slate-100 px-5 py-4">
          <h2 className="font-heading text-base font-extrabold text-slate-900">
            Catatan Kunjungan &amp; Akses Digital Terbaru
          </h2>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs sm:text-sm">
            <thead className="whitespace-nowrap bg-slate-50 text-slate-600">
              <tr>
                <th className="px-4 py-3 font-semibold sm:px-5">Waktu (WIB)</th>
                <th className="px-4 py-3 font-semibold sm:px-5">Jenis</th>
                <th className="px-4 py-3 font-semibold sm:px-5">Kode Anggota</th>
                <th className="px-4 py-3 font-semibold sm:px-5">Zona</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 whitespace-nowrap">
              {recentVisits.map((v) => (
                <tr key={v.id} className="hover:bg-slate-50/70">
                  <td className="px-5 py-3 font-mono text-xs text-slate-600">
                    {formatDateTimeId(v.visitedAt)}
                  </td>
                  <td className="px-5 py-3">
                    <span
                      className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold ${
                        v.visitType === "PHYSICAL_CHECKIN"
                          ? "bg-emerald-50 text-emerald-700"
                          : "bg-brand-soft text-brand-deep"
                      }`}
                    >
                      {v.visitType === "PHYSICAL_CHECKIN" ? "Fisik" : "Digital"}
                    </span>
                  </td>
                  <td className="px-5 py-3 font-mono text-xs font-semibold text-slate-800">
                    {v.memberCode ?? "Publik"}
                  </td>
                  <td className="px-5 py-3 text-slate-700">{v.zoneName}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}

