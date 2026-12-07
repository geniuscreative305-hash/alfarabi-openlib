"use server";

import { and, eq, gt, inArray, lt, sql } from "drizzle-orm";
import { revalidatePath, revalidateTag } from "next/cache";
import { db } from "@/db";
import {
  bookRequests,
  dailyVisits,
  roomReservations,
  suggestions,
  users,
} from "@/db/schema";
import { getSession, requireAuth, requireRole } from "@/lib/auth";
import { CACHE_TAGS } from "@/lib/queries";
import { checkRateLimit, getClientIp, logAudit } from "@/lib/security";
import { generateNextReservationCode } from "@/lib/sequences";
import {
  bookRequestSchema,
  roomReservationSchema,
  suggestionSchema,
  visitorCheckInSchema,
} from "@/lib/validators";
import type { ActionResult } from "./auth";

export async function createRoomReservationAction(input: {
  roomName: string;
  reservationDate: string;
  startTime: string;
  endTime: string;
  purpose: string;
}): Promise<ActionResult<{ reservationCode: string }>> {
  try {
    const session = await requireAuth();
    if (session.user.mustChangePassword) {
      return {
        ok: false,
        message:
          "Anda wajib mengganti kata sandi bawaan terlebih dahulu di Dasbor Anggota sebelum memesan ruangan.",
      };
    }
    const parsed = roomReservationSchema.safeParse(input);
    if (!parsed.success) {
      return {
        ok: false,
        message: "Data reservasi ruangan belum lengkap atau format jam tidak sesuai.",
        fieldErrors: parsed.error.flatten().fieldErrors,
      };
    }

    const { roomName, reservationDate, startTime, endTime, purpose } = parsed.data;
    const lockSeed = `${roomName}:${reservationDate}`;

    const created = await db.transaction(async (tx) => {
      await tx.execute(sql`SELECT pg_advisory_xact_lock(hashtext(${lockSeed}))`);

      const conflicts = await tx
        .select({ id: roomReservations.id, startTime: roomReservations.startTime, endTime: roomReservations.endTime })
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
        throw new Error(
          `Slot ${startTime}-${endTime} di ${roomName} pada ${reservationDate} bentrok dengan reservasi lain (${conflicts[0].startTime}-${conflicts[0].endTime}).`
        );
      }

      const reservationCode = await generateNextReservationCode(tx);

      await tx.insert(roomReservations).values({
        reservationCode,
        userId: session.user.id,
        roomName,
        reservationDate,
        startTime,
        endTime,
        purpose,
        status: "PENDING",
      });

      return { reservationCode };
    });

    await logAudit({
      actorId: session.user.id,
      action: "RESERVATION_CREATE",
      targetType: "room_reservation",
      targetId: created.reservationCode,
      metadata: { roomName, reservationDate, startTime, endTime },
      ipAddress: await getClientIp(),
    });

    revalidateTag(CACHE_TAGS.analytics);
    revalidatePath("/dashboard");
    revalidatePath("/admin/services");

    return {
      ok: true,
      message: `Reservasi ruangan diajukan dengan kode ${created.reservationCode}. Menunggu persetujuan pustakawan.`,
      data: created,
    };
  } catch (err) {
    return {
      ok: false,
      message: err instanceof Error ? err.message : "Gagal mengajukan reservasi ruangan.",
    };
  }
}

export async function cancelOwnReservationAction(reservationId: string): Promise<ActionResult> {
  try {
    const session = await requireAuth();

    const updated = await db
      .update(roomReservations)
      .set({ status: "CANCELLED" })
      .where(
        and(
          eq(roomReservations.id, reservationId),
          eq(roomReservations.userId, session.user.id),
          inArray(roomReservations.status, ["PENDING", "APPROVED"])
        )
      )
      .returning({ reservationCode: roomReservations.reservationCode });

    if (updated.length === 0) {
      return { ok: false, message: "Reservasi tidak ditemukan atau sudah tidak dapat dibatalkan." };
    }

    revalidateTag(CACHE_TAGS.analytics);
    revalidatePath("/dashboard");
    revalidatePath("/admin/services");
    return {
      ok: true,
      message: `Reservasi ${updated[0].reservationCode} berhasil dibatalkan.`,
    };
  } catch (err) {
    return {
      ok: false,
      message: err instanceof Error ? err.message : "Gagal membatalkan reservasi.",
    };
  }
}

export async function createBookRequestAction(input: {
  requesterName: string;
  bookTitle: string;
  author: string;
  publisher?: string;
  reason: string;
}): Promise<ActionResult> {
  try {
    const session = await getSession();
    const ip = await getClientIp();
    const rate = await checkRateLimit(`book-request:${ip}`, 6, 30);
    if (!rate.allowed) {
      return {
        ok: false,
        message: "Batas pengiriman usulan sementara tercapai. Coba lagi beberapa saat.",
      };
    }

    const parsed = bookRequestSchema.safeParse(input);
    if (!parsed.success) {
      return {
        ok: false,
        message: "Periksa kembali formulir usulan bahan pustaka Anda.",
        fieldErrors: parsed.error.flatten().fieldErrors,
      };
    }

    await db.insert(bookRequests).values({
      userId: session?.user.id ?? null,
      requesterName: session?.user.fullName ?? parsed.data.requesterName,
      bookTitle: parsed.data.bookTitle,
      author: parsed.data.author,
      publisher: parsed.data.publisher,
      reason: parsed.data.reason,
      status: "PENDING",
    });

    revalidatePath("/dashboard");
    revalidatePath("/admin/services");
    return {
      ok: true,
      message: "Usulan bahan pustaka berhasil dikirim ke tim pengadaan koleksi.",
    };
  } catch {
    return { ok: false, message: "Gagal mengirim usulan bahan pustaka." };
  }
}

export async function createSuggestionAction(input: {
  senderName: string;
  category: string;
  message: string;
}): Promise<ActionResult> {
  try {
    const session = await getSession();
    const ip = await getClientIp();
    const rate = await checkRateLimit(`suggestion:${ip}`, 6, 30);
    if (!rate.allowed) {
      return {
        ok: false,
        message: "Batas pengiriman kotak saran sementara tercapai. Coba lagi beberapa saat.",
      };
    }

    const parsed = suggestionSchema.safeParse(input);
    if (!parsed.success) {
      return {
        ok: false,
        message: "Periksa kembali isi kotak saran Anda.",
        fieldErrors: parsed.error.flatten().fieldErrors,
      };
    }

    await db.insert(suggestions).values({
      userId: session?.user.id ?? null,
      senderName: session?.user.fullName ?? parsed.data.senderName,
      category: parsed.data.category,
      message: parsed.data.message,
      status: "NEW",
    });

    revalidatePath("/dashboard");
    revalidatePath("/admin/services");
    return {
      ok: true,
      message: "Masukan Anda telah diterima oleh pengelola Al Farabi Open Library.",
    };
  } catch {
    return { ok: false, message: "Gagal mengirim saran." };
  }
}

export async function adminModerateReservationAction(
  reservationId: string,
  status: "APPROVED" | "REJECTED"
): Promise<ActionResult> {
  try {
    const session = await requireRole(["ADMIN", "STAFF"]);

    const [updated] = await db
      .update(roomReservations)
      .set({ status })
      .where(eq(roomReservations.id, reservationId))
      .returning({ reservationCode: roomReservations.reservationCode });

    if (!updated) {
      return { ok: false, message: "Data reservasi tidak ditemukan." };
    }

    await logAudit({
      actorId: session.user.id,
      action: `RESERVATION_${status}`,
      targetType: "room_reservation",
      targetId: updated.reservationCode,
      ipAddress: await getClientIp(),
    });

    revalidateTag(CACHE_TAGS.analytics);
    revalidatePath("/admin/services");
    revalidatePath("/dashboard");
    return {
      ok: true,
      message: `Status reservasi ${updated.reservationCode} diperbarui menjadi ${status}.`,
    };
  } catch (err) {
    return {
      ok: false,
      message: err instanceof Error ? err.message : "Gagal memoderasi reservasi.",
    };
  }
}

export async function adminModerateBookRequestAction(
  requestId: string,
  status: "PENDING" | "REVIEWED" | "APPROVED" | "REJECTED"
): Promise<ActionResult> {
  try {
    const session = await requireRole(["ADMIN", "STAFF"]);

    const [updated] = await db
      .update(bookRequests)
      .set({ status })
      .where(eq(bookRequests.id, requestId))
      .returning({ id: bookRequests.id, bookTitle: bookRequests.bookTitle });

    if (!updated) {
      return { ok: false, message: "Data usulan buku tidak ditemukan." };
    }

    await logAudit({
      actorId: session.user.id,
      action: "BOOK_REQUEST_STATUS_UPDATE",
      targetType: "book_request",
      targetId: updated.id,
      metadata: { status, bookTitle: updated.bookTitle },
      ipAddress: await getClientIp(),
    });

    revalidatePath("/admin/services");
    revalidatePath("/dashboard");
    return { ok: true, message: `Status usulan "${updated.bookTitle}" diperbarui menjadi ${status}.` };
  } catch (err) {
    return {
      ok: false,
      message: err instanceof Error ? err.message : "Gagal memperbarui status usulan.",
    };
  }
}

export async function adminModerateSuggestionAction(
  suggestionId: string,
  status: "NEW" | "READ" | "RESOLVED"
): Promise<ActionResult> {
  try {
    const session = await requireRole(["ADMIN", "STAFF"]);

    const [updated] = await db
      .update(suggestions)
      .set({ status })
      .where(eq(suggestions.id, suggestionId))
      .returning({ id: suggestions.id });

    if (!updated) {
      return { ok: false, message: "Data saran tidak ditemukan." };
    }

    await logAudit({
      actorId: session.user.id,
      action: "SUGGESTION_STATUS_UPDATE",
      targetType: "suggestion",
      targetId: updated.id,
      metadata: { status },
      ipAddress: await getClientIp(),
    });

    revalidatePath("/admin/services");
    revalidatePath("/dashboard");
    return { ok: true, message: `Status saran diperbarui menjadi ${status}.` };
  } catch (err) {
    return {
      ok: false,
      message: err instanceof Error ? err.message : "Gagal memperbarui status saran.",
    };
  }
}

export async function adminCheckInVisitorAction(input: {
  memberCode: string;
  zoneName: string;
}): Promise<ActionResult> {
  try {
    const session = await requireRole(["ADMIN", "STAFF"]);
    const parsed = visitorCheckInSchema.safeParse(input);
    if (!parsed.success) {
      return {
        ok: false,
        message: "Masukkan kode anggota dan pilih zona kunjungan.",
        fieldErrors: parsed.error.flatten().fieldErrors,
      };
    }

    const code = parsed.data.memberCode.toUpperCase();
    const matched = await db
      .select({ id: users.id, fullName: users.fullName, memberCode: users.memberCode })
      .from(users)
      .where(eq(users.memberCode, code))
      .limit(1);

    const member = matched[0];

    await db.insert(dailyVisits).values({
      userId: member?.id ?? null,
      memberCode: code,
      visitType: "PHYSICAL_CHECKIN",
      zoneName: parsed.data.zoneName,
    });

    await logAudit({
      actorId: session.user.id,
      action: "VISITOR_CHECKIN",
      targetType: "daily_visit",
      targetId: code,
      metadata: { zoneName: parsed.data.zoneName, matchedUser: member?.fullName ?? null },
      ipAddress: await getClientIp(),
    });

    revalidateTag(CACHE_TAGS.analytics);
    revalidatePath("/");
    revalidatePath("/admin");

    return {
      ok: true,
      message: member
        ? `Check-in tercatat untuk ${member.fullName} (${member.memberCode}) di ${parsed.data.zoneName}.`
        : `Check-in tamu (${code}) tercatat di ${parsed.data.zoneName}.`,
    };
  } catch (err) {
    return {
      ok: false,
      message: err instanceof Error ? err.message : "Gagal mencatat kunjungan fisik.",
    };
  }
}

