"use server";

import { and, eq, isNull, or } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { db } from "@/db";
import { users } from "@/db/schema";
import {
  createSession,
  getSession,
  hashPassword,
  requireAuth,
  revokeCurrentSession,
  verifyPassword,
} from "@/lib/auth";
import {
  assertRateLimitNotLocked,
  checkRateLimit,
  getClientIp,
  getUserAgent,
  logAudit,
  recordRateLimitFailure,
  resetRateLimit,
} from "@/lib/security";
import { generateNextMemberCode } from "@/lib/sequences";
import { changePasswordSchema, loginSchema, signupSchema } from "@/lib/validators";

export interface ActionResult<T = undefined> {
  ok: boolean;
  message: string;
  data?: T;
  fieldErrors?: Record<string, string[]>;
}

const GENERIC_LOGIN_ERROR = "NIM/email/username atau kata sandi tidak sesuai.";

export async function loginAction(input: {
  identifier: string;
  password: string;
}): Promise<ActionResult<{ role: string; fullName: string; mustChangePassword: boolean }>> {
  try {
    const parsed = loginSchema.safeParse(input);
    if (!parsed.success) {
      return {
        ok: false,
        message: "Periksa kembali data masuk Anda.",
        fieldErrors: parsed.error.flatten().fieldErrors,
      };
    }

    const { identifier, password } = parsed.data;
    const trimmedId = identifier.trim();
    const normalizedId = trimmedId.toLowerCase();
    const ip = await getClientIp();
    const userAgent = await getUserAgent();
    const rateKey = `login:${ip}:${normalizedId}`;

    const lockState = await assertRateLimitNotLocked(rateKey, 5, 15);
    if (!lockState.allowed) {
      const minutes = Math.ceil(lockState.retryAfterSeconds / 60);
      return {
        ok: false,
        message: `Terlalu banyak percobaan masuk yang gagal. Coba lagi dalam ${minutes} menit.`,
      };
    }

    const found = await db
      .select()
      .from(users)
      .where(
        and(
          isNull(users.deletedAt),
          or(
            eq(users.nim, trimmedId),
            eq(users.email, normalizedId),
            eq(users.username, normalizedId)
          )
        )
      )
      .limit(1);

    const user = found[0];
    if (!user) {
      await recordRateLimitFailure(rateKey, 5, 15);
      return { ok: false, message: GENERIC_LOGIN_ERROR };
    }

    const isPasswordValid = await verifyPassword(password, user.passwordHash);
    if (!isPasswordValid) {
      await recordRateLimitFailure(rateKey, 5, 15);
      return { ok: false, message: GENERIC_LOGIN_ERROR };
    }

    if (user.status !== "ACTIVE") {
      return {
        ok: false,
        message: "Akun Anda sedang ditangguhkan. Hubungi pustakawan di meja layanan.",
      };
    }

    await resetRateLimit(rateKey);

    await createSession({
      user: {
        id: user.id,
        memberCode: user.memberCode,
        nim: user.nim,
        username: user.username,
        email: user.email,
        fullName: user.fullName,
        prodi: user.prodi,
        semester: user.semester,
        mustChangePassword: user.mustChangePassword,
        role: user.role,
        status: user.status,
      },
      ipAddress: ip,
      userAgent,
    });

    await logAudit({
      actorId: user.id,
      action: "AUTH_LOGIN",
      targetType: "user",
      targetId: user.id,
      metadata: { role: user.role, nim: user.nim ?? null },
      ipAddress: ip,
    });

    revalidatePath("/");
    return {
      ok: true,
      message: user.mustChangePassword
        ? "Berhasil masuk. Silakan ganti kata sandi bawaan Anda terlebih dahulu."
        : `Selamat datang kembali, ${user.fullName}.`,
      data: {
        role: user.role,
        fullName: user.fullName,
        mustChangePassword: user.mustChangePassword,
      },
    };
  } catch (err) {
    console.error("[loginAction] Error:", err);
    const rawMsg = err instanceof Error ? err.message : "";
    if (rawMsg.includes("AUTH_SECRET") || rawMsg.includes("SESSION_SECRET")) {
      return {
        ok: false,
        message:
          "Konfigurasi autentikasi server belum lengkap (AUTH_SECRET minimal 32 karakter). Hubungi administrator.",
      };
    }
    return {
      ok: false,
      message: "Terjadi gangguan pada server saat memproses masuk. Silakan coba lagi sebentar lagi.",
    };
  }
}

export async function signupAction(input: {
  fullName: string;
  username: string;
  email: string;
  password: string;
  confirmPassword: string;
}): Promise<ActionResult<{ memberCode: string }>> {
  try {
    const ip = await getClientIp();
    const userAgent = await getUserAgent();
    const limit = await checkRateLimit(`signup:${ip}`, 5, 30);
    if (!limit.allowed) {
      return {
        ok: false,
        message: "Terlalu banyak percobaan pendaftaran dari alamat ini. Coba lagi nanti.",
      };
    }

    const parsed = signupSchema.safeParse(input);
    if (!parsed.success) {
      return {
        ok: false,
        message: "Data pendaftaran belum memenuhi ketentuan.",
        fieldErrors: parsed.error.flatten().fieldErrors,
      };
    }

    const { fullName, username, email, password } = parsed.data;

    const existing = await db
      .select({ id: users.id, email: users.email, username: users.username })
      .from(users)
      .where(or(eq(users.email, email), eq(users.username, username)))
      .limit(1);

    if (existing.length > 0) {
      return {
        ok: false,
        message: "Email atau username sudah terdaftar. Gunakan kombinasi lain.",
      };
    }

    const passwordHash = await hashPassword(password);

    const created = await db.transaction(async (tx) => {
      const memberCode = await generateNextMemberCode(tx);
      const [inserted] = await tx
        .insert(users)
        .values({
          memberCode,
          username,
          email,
          fullName,
          passwordHash,
          role: "MEMBER",
          status: "ACTIVE",
        })
        .returning();
      return inserted;
    });

    await createSession({
      user: {
        id: created.id,
        memberCode: created.memberCode,
        nim: created.nim,
        username: created.username,
        email: created.email,
        fullName: created.fullName,
        prodi: created.prodi,
        semester: created.semester,
        mustChangePassword: created.mustChangePassword,
        role: created.role,
        status: created.status,
      },
      ipAddress: ip,
      userAgent,
    });

    await logAudit({
      actorId: created.id,
      action: "AUTH_SIGNUP",
      targetType: "user",
      targetId: created.id,
      metadata: { memberCode: created.memberCode },
      ipAddress: ip,
    });

    revalidatePath("/");
    return {
      ok: true,
      message: `Pendaftaran berhasil. Nomor anggota Anda: ${created.memberCode}.`,
      data: { memberCode: created.memberCode },
    };
  } catch (err) {
    console.error("[signupAction] Error:", err);
    const rawMsg = err instanceof Error ? err.message : "";
    if (rawMsg.includes("AUTH_SECRET") || rawMsg.includes("SESSION_SECRET")) {
      return {
        ok: false,
        message:
          "Konfigurasi autentikasi server belum lengkap (AUTH_SECRET minimal 32 karakter). Hubungi administrator.",
      };
    }
    return {
      ok: false,
      message: "Terjadi gangguan pada server saat mendaftar. Silakan coba lagi sebentar lagi.",
    };
  }
}

export async function logoutAction(): Promise<ActionResult> {
  const ip = await getClientIp();
  const userId = await revokeCurrentSession();
  if (userId) {
    await logAudit({
      actorId: userId,
      action: "AUTH_LOGOUT",
      targetType: "user",
      targetId: userId,
      ipAddress: ip,
    });
  }
  revalidatePath("/");
  return { ok: true, message: "Anda telah keluar dari akun." };
}

export async function changePasswordAction(input: {
  currentPassword: string;
  newPassword: string;
  confirmPassword: string;
}): Promise<ActionResult> {
  try {
    const session = await requireAuth();
    const parsed = changePasswordSchema.safeParse(input);
    if (!parsed.success) {
      return {
        ok: false,
        message: "Periksa kembali ketentuan kata sandi baru Anda.",
        fieldErrors: parsed.error.flatten().fieldErrors,
      };
    }

    const found = await db
      .select({ id: users.id, passwordHash: users.passwordHash })
      .from(users)
      .where(and(eq(users.id, session.user.id), isNull(users.deletedAt)))
      .limit(1);

    const record = found[0];
    if (!record) {
      return { ok: false, message: "Akun tidak ditemukan." };
    }

    const validCurrent = await verifyPassword(parsed.data.currentPassword, record.passwordHash);
    if (!validCurrent) {
      return {
        ok: false,
        message: "Kata sandi saat ini tidak sesuai.",
        fieldErrors: { currentPassword: ["Kata sandi saat ini tidak sesuai."] },
      };
    }

    const newHash = await hashPassword(parsed.data.newPassword);
    await db
      .update(users)
      .set({
        passwordHash: newHash,
        mustChangePassword: false,
        updatedAt: new Date(),
      })
      .where(eq(users.id, session.user.id));

    await logAudit({
      actorId: session.user.id,
      action: "AUTH_PASSWORD_CHANGED",
      targetType: "user",
      targetId: session.user.id,
      ipAddress: await getClientIp(),
    });

    revalidatePath("/");
    revalidatePath("/dashboard");
    return {
      ok: true,
      message: "Kata sandi berhasil diperbarui. Seluruh layanan anggota kini aktif.",
    };
  } catch (err) {
    return {
      ok: false,
      message: err instanceof Error ? err.message : "Gagal memperbarui kata sandi.",
    };
  }
}

export async function getMeAction() {
  const session = await getSession();
  return session?.user ?? null;
}

