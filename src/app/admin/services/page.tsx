import { desc, eq } from "drizzle-orm";
import type { Metadata } from "next";
import { ServiceModerationManager } from "@/components/admin/ServiceModerationManager";
import { db } from "@/db";
import { bookRequests, roomReservations, suggestions, users } from "@/db/schema";
import { requireRole } from "@/lib/auth";

export const metadata: Metadata = {
  title: "Moderasi Layanan",
};

export const dynamic = "force-dynamic";

export default async function AdminServicesPage() {
  await requireRole(["ADMIN", "STAFF"], { redirectTo: "/dashboard" });

  const [resRows, reqRows, sugRows] = await Promise.all([
    db
      .select({
        id: roomReservations.id,
        reservationCode: roomReservations.reservationCode,
        memberName: users.fullName,
        memberCode: users.memberCode,
        roomName: roomReservations.roomName,
        reservationDate: roomReservations.reservationDate,
        startTime: roomReservations.startTime,
        endTime: roomReservations.endTime,
        purpose: roomReservations.purpose,
        status: roomReservations.status,
      })
      .from(roomReservations)
      .innerJoin(users, eq(roomReservations.userId, users.id))
      .orderBy(desc(roomReservations.createdAt))
      .limit(100),
    db.select().from(bookRequests).orderBy(desc(bookRequests.createdAt)).limit(100),
    db.select().from(suggestions).orderBy(desc(suggestions.createdAt)).limit(100),
  ]);

  return (
    <div className="space-y-5">
      <div>
        <h1 className="font-heading text-2xl font-extrabold text-slate-900">
          Moderasi Layanan Pengunjung
        </h1>
        <p className="mt-1 text-sm text-slate-600">
          Setujui atau tolak reservasi ruang diskusi, tindak lanjuti usulan buku, dan kelola kotak
          saran.
        </p>
      </div>

      <ServiceModerationManager
        reservations={resRows}
        bookRequests={reqRows.map((r) => ({ ...r, createdAt: r.createdAt.toISOString() }))}
        suggestions={sugRows.map((s) => ({ ...s, createdAt: s.createdAt.toISOString() }))}
      />
    </div>
  );
}

