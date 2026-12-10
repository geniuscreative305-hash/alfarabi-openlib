import { and, eq, isNull, or } from "drizzle-orm";
import { db } from "@/db";
import { users } from "@/db/schema";
import { verifyPassword } from "@/lib/auth";
import {
  createMobileSession,
  getRequestIp,
  getRequestUserAgent,
  mobileError,
  mobileOk,
} from "@/lib/mobile-api";
import {
  assertRateLimitNotLocked,
  logAudit,
  recordRateLimitFailure,
  resetRateLimit,
} from "@/lib/security";
import { loginSchema } from "@/lib/validators";

const GENERIC_LOGIN_ERROR = "NIM, email, nomor anggota, atau kata sandi tidak sesuai.";

export async function POST(request: Request) {
  try {
    const body = await request.json().catch(() => null);
    if (!body || typeof body !== "object") {
      return mobileError("INVALID_JSON", "Format permintaan tidak valid.", { status: 400 });
    }

    const parsed = loginSchema.safeParse(body);
    if (!parsed.success) {
      return mobileError("VALIDATION_ERROR", "Periksa kembali data masuk Anda.", {
        status: 422,
        fieldErrors: parsed.error.flatten().fieldErrors,
      });
    }

    const { identifier, password } = parsed.data;
    const trimmedId = identifier.trim();
    const normalizedId = trimmedId.toLowerCase();
    const upperId = trimmedId.toUpperCase();
    const ip = getRequestIp(request);
    const userAgent = getRequestUserAgent(request);
    const rateKey = `login:${ip}:${normalizedId}`;

    const lockState = await assertRateLimitNotLocked(rateKey, 5, 15);
    if (!lockState.allowed) {
      const minutes = Math.ceil(lockState.retryAfterSeconds / 60);
      return mobileError(
        "RATE_LIMITED",
        `Terlalu banyak percobaan masuk yang gagal. Coba lagi dalam ${minutes} menit.`,
        { status: 429 }
      );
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
            eq(users.username, normalizedId),
            eq(users.memberCode, upperId)
          )
        )
      )
      .limit(1);

    const user = found[0];
    if (!user) {
      await recordRateLimitFailure(rateKey, 5, 15);
      return mobileError("INVALID_CREDENTIALS", GENERIC_LOGIN_ERROR, { status: 401 });
    }

    const isPasswordValid = await verifyPassword(password, user.passwordHash);
    if (!isPasswordValid) {
      await recordRateLimitFailure(rateKey, 5, 15);
      return mobileError("INVALID_CREDENTIALS", GENERIC_LOGIN_ERROR, { status: 401 });
    }

    if (user.status !== "ACTIVE") {
      return mobileError(
        "ACCOUNT_SUSPENDED",
        "Akun Anda sedang ditangguhkan. Hubungi pustakawan di meja layanan.",
        { status: 403 }
      );
    }

    await resetRateLimit(rateKey);

    const sessionUser = {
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
    };

    const { token, expiresAt } = await createMobileSession({
      user: sessionUser,
      ipAddress: ip,
      userAgent,
    });

    await logAudit({
      actorId: user.id,
      action: "AUTH_LOGIN_MOBILE",
      targetType: "user",
      targetId: user.id,
      metadata: { role: user.role, nim: user.nim ?? null, client: "mobile" },
      ipAddress: ip,
    });

    return mobileOk(
      {
        token,
        expiresAt: expiresAt.toISOString(),
        user: sessionUser,
      },
      { noStore: true }
    );
  } catch (err) {
    console.error("[POST /api/mobile/auth/login] Error:", err);
    return mobileError(
      "SERVER_ERROR",
      "Terjadi gangguan pada server saat memproses masuk. Silakan coba lagi.",
      { status: 500 }
    );
  }
}

