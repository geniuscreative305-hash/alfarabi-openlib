"use server";

import { eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { db } from "@/db";
import { users } from "@/db/schema";
import { hashPassword, requireRole, revokeAllUserSessions } from "@/lib/auth";
import { getClientIp, logAudit } from "@/lib/security";
import { userRoleUpdateSchema, userStatusUpdateSchema } from "@/lib/validators";
import type { ActionResult } from "./auth";

export async function adminUpdateUserStatusAction(input: {
  userId: string;
  status: "ACTIVE" | "SUSPENDED";
}): Promise<ActionResult> {
  try {
    const session = await requireRole(["ADMIN"]);
    const parsed = userStatusUpdateSchema.safeParse(input);
    if (!parsed.success) {
      return { ok: false, message: "Parameter status pengguna tidak valid." };
    }

    if (parsed.data.userId === session.user.id && parsed.data.status === "SUSPENDED") {
      return { ok: false, message: "Anda tidak dapat menangguhkan akun Anda sendiri." };
    }

    const [updated] = await db
      .update(users)
      .set({ status: parsed.data.status, updatedAt: new Date() })
      .where(eq(users.id, parsed.data.userId))
      .returning({ id: users.id, memberCode: users.memberCode, fullName: users.fullName });

    if (!updated) {
      return { ok: false, message: "Pengguna tidak ditemukan." };
    }

    if (parsed.data.status === "SUSPENDED") {
      await revokeAllUserSessions(updated.id);
    }

    await logAudit({
      actorId: session.user.id,
      action: "ADMIN_USER_STATUS_UPDATE",
      targetType: "user",
      targetId: updated.id,
      metadata: { memberCode: updated.memberCode, status: parsed.data.status },
      ipAddress: await getClientIp(),
    });

    revalidatePath("/admin/users");
    return {
      ok: true,
      message: `Status akun ${updated.fullName} diubah menjadi ${parsed.data.status}.`,
    };
  } catch (err) {
    return {
      ok: false,
      message: err instanceof Error ? err.message : "Gagal mengubah status pengguna.",
    };
  }
}

export async function adminUpdateUserRoleAction(input: {
  userId: string;
  role: "ADMIN" | "STAFF" | "MEMBER";
}): Promise<ActionResult> {
  try {
    const session = await requireRole(["ADMIN"]);
    const parsed = userRoleUpdateSchema.safeParse(input);
    if (!parsed.success) {
      return { ok: false, message: "Parameter peran pengguna tidak valid." };
    }

    if (parsed.data.userId === session.user.id && parsed.data.role !== "ADMIN") {
      return { ok: false, message: "Anda tidak dapat menurunkan peran ADMIN Anda sendiri." };
    }

    const [updated] = await db
      .update(users)
      .set({ role: parsed.data.role, updatedAt: new Date() })
      .where(eq(users.id, parsed.data.userId))
      .returning({ id: users.id, memberCode: users.memberCode, fullName: users.fullName });

    if (!updated) {
      return { ok: false, message: "Pengguna tidak ditemukan." };
    }

    await logAudit({
      actorId: session.user.id,
      action: "ADMIN_USER_ROLE_UPDATE",
      targetType: "user",
      targetId: updated.id,
      metadata: { memberCode: updated.memberCode, role: parsed.data.role },
      ipAddress: await getClientIp(),
    });

    revalidatePath("/admin/users");
    return {
      ok: true,
      message: `Peran ${updated.fullName} diperbarui menjadi ${parsed.data.role}.`,
    };
  } catch (err) {
    return {
      ok: false,
      message: err instanceof Error ? err.message : "Gagal mengubah peran pengguna.",
    };
  }
}

export async function adminForceLogoutUserAction(targetUserId: string): Promise<ActionResult> {
  try {
    const session = await requireRole(["ADMIN"]);
    if (targetUserId === session.user.id) {
      return { ok: false, message: "Gunakan tombol Keluar untuk menutup sesi Anda sendiri." };
    }

    const revokedCount = await revokeAllUserSessions(targetUserId);

    await logAudit({
      actorId: session.user.id,
      action: "ADMIN_FORCE_LOGOUT",
      targetType: "user",
      targetId: targetUserId,
      metadata: { revokedSessions: revokedCount },
      ipAddress: await getClientIp(),
    });

    revalidatePath("/admin/users");
    return {
      ok: true,
      message: `${revokedCount} sesi aktif pengguna telah dicabut paksa.`,
    };
  } catch (err) {
    return {
      ok: false,
      message: err instanceof Error ? err.message : "Gagal mencabut sesi pengguna.",
    };
  }
}

export async function adminResetPasswordToDefaultAction(
  targetUserId: string
): Promise<ActionResult> {
  try {
    const session = await requireRole(["ADMIN"]);
    if (targetUserId === session.user.id) {
      return { ok: false, message: "Anda tidak dapat mereset sandi akun Anda sendiri ke default." };
    }

    const defaultHash = await hashPassword("12345678");
    const [updated] = await db
      .update(users)
      .set({
        passwordHash: defaultHash,
        mustChangePassword: true,
        updatedAt: new Date(),
      })
      .where(eq(users.id, targetUserId))
      .returning({ id: users.id, memberCode: users.memberCode, fullName: users.fullName });

    if (!updated) {
      return { ok: false, message: "Pengguna tidak ditemukan." };
    }

    await revokeAllUserSessions(updated.id);

    await logAudit({
      actorId: session.user.id,
      action: "ADMIN_RESET_PASSWORD_DEFAULT",
      targetType: "user",
      targetId: updated.id,
      metadata: { memberCode: updated.memberCode },
      ipAddress: await getClientIp(),
    });

    revalidatePath("/admin/users");
    return {
      ok: true,
      message: `Kata sandi ${updated.fullName} (${updated.memberCode}) direset ke "12345678" dan wajib diganti saat login berikutnya.`,
    };
  } catch (err) {
    return {
      ok: false,
      message: err instanceof Error ? err.message : "Gagal mereset kata sandi pengguna.",
    };
  }
}

