import { and, eq, inArray } from "drizzle-orm";
import { revalidatePath, revalidateTag } from "next/cache";
import { db } from "@/db";
import { roomReservations } from "@/db/schema";
import { getJakartaParts } from "@/lib/format";
import {
  getMobileAuthSession,
  getRequestIp,
  isValidUuid,
  mobileError,
  mobileOk,
} from "@/lib/mobile-api";
import { CACHE_TAGS } from "@/lib/queries";
import { logAudit } from "@/lib/security";

export async function DELETE(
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

    const { id: reservationId } = await context.params;
    if (!isValidUuid(reservationId)) {
      return mobileError("INVALID_ID", "ID reservasi tidak valid.", { status: 400 });
    }

    const { dateYmd: todayYmd, timeHHmm } = getJakartaParts(new Date());

    const existing = await db
      .select()
      .from(roomReservations)
      .where(
        and(
          eq(roomReservations.id, reservationId),
          eq(roomReservations.userId, session.user.id),
          inArray(roomReservations.status, ["PENDING", "APPROVED"])
        )
      )
      .limit(1);

    const record = existing[0];
    if (!record) {
      return mobileError(
        "NOT_FOUND",
        "Reservasi tidak ditemukan atau sudah tidak dapat dibatalkan.",
        { status: 404 }
      );
    }

    if (
      record.reservationDate < todayYmd ||
      (record.reservationDate === todayYmd && record.startTime <= timeHHmm)
    ) {
      return mobileError(
        "ALREADY_STARTED",
        "Reservasi yang sudah dimulai atau terlewat tidak dapat dibatalkan.",
        { status: 409 }
      );
    }

    await db
      .update(roomReservations)
      .set({ status: "CANCELLED" })
      .where(eq(roomReservations.id, record.id));

    await logAudit({
      actorId: session.user.id,
      action: "RESERVATION_CANCEL_MOBILE",
      targetType: "room_reservation",
      targetId: record.reservationCode,
      metadata: { client: "mobile" },
      ipAddress: getRequestIp(request),
    });

    revalidateTag(CACHE_TAGS.analytics);
    revalidatePath("/dashboard");
    revalidatePath("/admin/services");

    return mobileOk(
      {
        id: record.id,
        reservationCode: record.reservationCode,
        status: "CANCELLED",
        message: `Reservasi ${record.reservationCode} berhasil dibatalkan.`,
      },
      { noStore: true }
    );
  } catch (err) {
    console.error("[DELETE /api/mobile/member/reservations/[id]] Error:", err);
    return mobileError("SERVER_ERROR", "Gagal membatalkan reservasi ruangan.", { status: 500 });
  }
}

