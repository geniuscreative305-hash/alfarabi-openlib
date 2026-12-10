import { and, asc, desc, eq, gt, inArray, lt, sql } from "drizzle-orm";
import { revalidatePath, revalidateTag } from "next/cache";
import { db, dbRead } from "@/db";
import { roomReservations } from "@/db/schema";
import { getJakartaParts } from "@/lib/format";
import {
  getMobileAuthSession,
  getRequestIp,
  MOBILE_ROOMS,
  mobileError,
  mobileOk,
} from "@/lib/mobile-api";
import { CACHE_TAGS } from "@/lib/queries";
import { logAudit } from "@/lib/security";
import { generateNextReservationCode } from "@/lib/sequences";
import { roomReservationSchema } from "@/lib/validators";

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

    const { searchParams } = new URL(request.url);
    const { dateYmd: todayYmd } = getJakartaParts(new Date());
    const dateParam = searchParams.get("date")?.trim();
    const targetDate =
      dateParam && /^\d{4}-\d{2}-\d{2}$/.test(dateParam) ? dateParam : todayYmd;

    const [myReservations, bookedSlots] = await Promise.all([
      dbRead
        .select()
        .from(roomReservations)
        .where(eq(roomReservations.userId, session.user.id))
        .orderBy(desc(roomReservations.reservationDate), desc(roomReservations.createdAt)),
      dbRead
        .select({
          roomName: roomReservations.roomName,
          reservationDate: roomReservations.reservationDate,
          startTime: roomReservations.startTime,
          endTime: roomReservations.endTime,
          status: roomReservations.status,
        })
        .from(roomReservations)
        .where(
          and(
            eq(roomReservations.reservationDate, targetDate),
            inArray(roomReservations.status, ["PENDING", "APPROVED"])
          )
        )
        .orderBy(asc(roomReservations.roomName), asc(roomReservations.startTime)),
    ]);

    return mobileOk(
      {
        todayYmd,
        selectedDate: targetDate,
        rooms: MOBILE_ROOMS,
        bookedSlots,
        myReservations: myReservations.map((r) => ({
          id: r.id,
          reservationCode: r.reservationCode,
          roomName: r.roomName,
          reservationDate: r.reservationDate,
          startTime: r.startTime,
          endTime: r.endTime,
          purpose: r.purpose,
          status: r.status,
          createdAt: r.createdAt.toISOString(),
          canCancel:
            (r.status === "PENDING" || r.status === "APPROVED") &&
            r.reservationDate >= todayYmd,
        })),
      },
      { noStore: true }
    );
  } catch (err) {
    console.error("[GET /api/mobile/member/reservations] Error:", err);
    return mobileError("SERVER_ERROR", "Gagal memuat data reservasi ruang.", { status: 500 });
  }
}

export async function POST(request: Request) {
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
        "Anda wajib mengganti kata sandi bawaan terlebih dahulu sebelum memesan ruangan.",
        { status: 403 }
      );
    }

    const body = await request.json().catch(() => null);
    if (!body || typeof body !== "object") {
      return mobileError("INVALID_JSON", "Format permintaan tidak valid.", { status: 400 });
    }

    const parsed = roomReservationSchema.safeParse(body);
    if (!parsed.success) {
      return mobileError(
        "VALIDATION_ERROR",
        "Data reservasi ruangan belum lengkap atau format jam tidak sesuai.",
        {
          status: 422,
          fieldErrors: parsed.error.flatten().fieldErrors,
        }
      );
    }

    const { roomName, reservationDate, startTime, endTime, purpose } = parsed.data;
    const { dateYmd: todayYmd } = getJakartaParts(new Date());
    if (reservationDate < todayYmd) {
      return mobileError(
        "INVALID_DATE",
        "Tanggal reservasi tidak boleh di masa lalu.",
        { status: 422 }
      );
    }

    const lockSeed = `${roomName}:${reservationDate}`;

    const created = await db.transaction(async (tx) => {
      await tx.execute(sql`SELECT pg_advisory_xact_lock(hashtext(${lockSeed}))`);

      const conflicts = await tx
        .select({
          id: roomReservations.id,
          startTime: roomReservations.startTime,
          endTime: roomReservations.endTime,
        })
        .from(roomReservations)
        .where(
          and(
            eq(roomReservations.roomName, roomName),
            eq(roomReservations.reservationDate, reservationDate),
            inArray(roomReservations.status, ["PENDING", "APPROVED"]),
            lt(roomReservations.startTime, endTime),
            gt(roomReservations.endTime, startTime)
          )
        )
        .for("update");

      if (conflicts.length > 0) {
        throw Object.assign(
          new Error(
            `Slot ${startTime}-${endTime} di ${roomName} pada ${reservationDate} bentrok dengan reservasi lain (${conflicts[0].startTime}-${conflicts[0].endTime}).`
          ),
          { code: "SCHEDULE_CONFLICT", status: 409 }
        );
      }

      const reservationCode = await generateNextReservationCode(tx);

      const [inserted] = await tx
        .insert(roomReservations)
        .values({
          reservationCode,
          userId: session.user.id,
          roomName,
          reservationDate,
          startTime,
          endTime,
          purpose,
          status: "PENDING",
        })
        .returning();

      return inserted;
    });

    await logAudit({
      actorId: session.user.id,
      action: "RESERVATION_CREATE_MOBILE",
      targetType: "room_reservation",
      targetId: created.reservationCode,
      metadata: { roomName, reservationDate, startTime, endTime, client: "mobile" },
      ipAddress: getRequestIp(request),
    });

    revalidateTag(CACHE_TAGS.analytics);
    revalidatePath("/dashboard");
    revalidatePath("/admin/services");

    return mobileOk(
      {
        reservation: {
          id: created.id,
          reservationCode: created.reservationCode,
          roomName: created.roomName,
          reservationDate: created.reservationDate,
          startTime: created.startTime,
          endTime: created.endTime,
          purpose: created.purpose,
          status: created.status,
          createdAt: created.createdAt.toISOString(),
          canCancel: true,
        },
        message: `Reservasi ${created.reservationCode} berhasil diajukan. Menunggu persetujuan pustakawan.`,
      },
      { status: 201, noStore: true }
    );
  } catch (err) {
    const typed = err as { code?: string; status?: number; message?: string };
    if (typed.code && typed.status) {
      return mobileError(typed.code, typed.message ?? "Gagal mengajukan reservasi ruangan.", {
        status: typed.status,
      });
    }
    console.error("[POST /api/mobile/member/reservations] Error:", err);
    return mobileError("SERVER_ERROR", "Gagal mengajukan reservasi ruangan.", { status: 500 });
  }
}

