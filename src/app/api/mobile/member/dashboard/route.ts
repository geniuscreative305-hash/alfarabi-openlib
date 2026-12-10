import { and, desc, eq, inArray } from "drizzle-orm";
import { dbRead } from "@/db";
import { loans, roomReservations } from "@/db/schema";
import { calculateOverdueFine, getJakartaParts, isZoneOpenNow } from "@/lib/format";
import { getMobileAuthSession, mobileError, mobileOk } from "@/lib/mobile-api";
import { getOperationalHours } from "@/lib/queries";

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
    const { dateYmd } = getJakartaParts(now);

    const [userLoans, userReservations, hours] = await Promise.all([
      dbRead
        .select({
          id: loans.id,
          status: loans.status,
          dueAt: loans.dueAt,
          fineAmount: loans.fineAmount,
          finePaid: loans.finePaid,
        })
        .from(loans)
        .where(eq(loans.userId, userId)),
      dbRead
        .select({
          id: roomReservations.id,
          status: roomReservations.status,
          reservationDate: roomReservations.reservationDate,
        })
        .from(roomReservations)
        .where(
          and(
            eq(roomReservations.userId, userId),
            inArray(roomReservations.status, ["PENDING", "APPROVED"])
          )
        )
        .orderBy(desc(roomReservations.reservationDate)),
      getOperationalHours(),
    ]);

    let activeLoansCount = 0;
    let overdueLoansCount = 0;
    let totalUnpaidFine = 0;

    for (const loan of userLoans) {
      if (loan.status === "BORROWED" || loan.status === "OVERDUE") {
        activeLoansCount++;
        if (loan.dueAt < now || loan.status === "OVERDUE") {
          overdueLoansCount++;
          totalUnpaidFine += calculateOverdueFine(loan.dueAt, now);
        }
      } else if (loan.status === "RETURNED" && !loan.finePaid && loan.fineAmount > 0) {
        totalUnpaidFine += loan.fineAmount;
      }
    }

    const activeReservationsCount = userReservations.filter(
      (r) => r.reservationDate >= dateYmd
    ).length;

    return mobileOk(
      {
        user: session.user,
        qrPayload: session.user.memberCode,
        summary: {
          activeLoansCount,
          overdueLoansCount,
          totalUnpaidFine,
          activeReservationsCount,
        },
        operationalHours: hours.map((h) => ({
          id: h.id,
          zoneName: h.zoneName,
          locationLabel: h.locationLabel,
          dayType: h.dayType,
          openTime: h.openTime,
          closeTime: h.closeTime,
          isOpenNow: isZoneOpenNow({
            openTime: h.openTime,
            closeTime: h.closeTime,
            dayType: h.dayType,
            isOpenOverride: h.isOpenOverride,
          }),
        })),
      },
      { noStore: true }
    );
  } catch (err) {
    console.error("[GET /api/mobile/member/dashboard] Error:", err);
    return mobileError("SERVER_ERROR", "Gagal memuat ringkasan akun anggota.", { status: 500 });
  }
}

