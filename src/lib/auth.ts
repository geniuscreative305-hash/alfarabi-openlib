import crypto from "crypto";
import bcrypt from "bcryptjs";
import { and, eq, gt, isNull } from "drizzle-orm";
import { SignJWT, jwtVerify } from "jose";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { cache } from "react";
import { db, dbRead } from "@/db";
import { sessions, users } from "@/db/schema";

export const SESSION_COOKIE_NAME = "af_session";
const SESSION_DURATION_DAYS = 7;
const BCRYPT_ROUNDS = 12;

export type UserRole = "ADMIN" | "STAFF" | "MEMBER";

export interface SessionUser {
  id: string;
  memberCode: string;
  nim: string | null;
  username: string;
  email: string;
  fullName: string;
  prodi: string | null;
  semester: string | null;
  mustChangePassword: boolean;
  role: UserRole;
  status: "ACTIVE" | "SUSPENDED";
}

export interface AuthSession {
  sessionId: string;
  user: SessionUser;
  expiresAt: Date;
}

function getAuthSecretBytes(): Uint8Array {
  const secret = (process.env.AUTH_SECRET ?? process.env.SESSION_SECRET ?? "").trim();
  if (!secret || secret.length < 32) {
    if (process.env.NODE_ENV === "production") {
      throw new Error(
        "AUTH_SECRET atau SESSION_SECRET wajib diset minimal 32 karakter di lingkungan produksi."
      );
    }
    return new TextEncoder().encode("dev-only-alfarabi-open-library-secret-key-min-32-chars");
  }
  return new TextEncoder().encode(secret);
}

export async function hashPassword(plain: string): Promise<string> {
  return bcrypt.hash(plain, BCRYPT_ROUNDS);
}

export async function verifyPassword(plain: string, hash: string): Promise<boolean> {
  return bcrypt.compare(plain, hash);
}

export function hashSessionToken(token: string): string {
  return crypto.createHash("sha256").update(token).digest("hex");
}

export async function createSession(params: {
  user: SessionUser;
  ipAddress: string;
  userAgent: string;
}): Promise<{ token: string; expiresAt: Date }> {
  const expiresAt = new Date(Date.now() + SESSION_DURATION_DAYS * 24 * 60 * 60 * 1000);
  const jti = crypto.randomUUID();

  const token = await new SignJWT({
    sub: params.user.id,
    role: params.user.role,
    memberCode: params.user.memberCode,
    jti,
  })
    .setProtectedHeader({ alg: "HS256" })
    .setIssuedAt()
    .setExpirationTime(Math.floor(expiresAt.getTime() / 1000))
    .sign(getAuthSecretBytes());

  const tokenHash = hashSessionToken(token);

  await db.insert(sessions).values({
    userId: params.user.id,
    tokenHash,
    ipAddress: params.ipAddress,
    userAgent: params.userAgent,
    expiresAt,
  });

  const cookieStore = await cookies();
  cookieStore.set(SESSION_COOKIE_NAME, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    expires: expiresAt,
  });

  return { token, expiresAt };
}

export async function clearSessionCookie(): Promise<void> {
  const cookieStore = await cookies();
  cookieStore.set(SESSION_COOKIE_NAME, "", {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: 0,
  });
}

export const getSession = cache(async (): Promise<AuthSession | null> => {
  try {
    const cookieStore = await cookies();
    const token = cookieStore.get(SESSION_COOKIE_NAME)?.value;
    if (!token) return null;

    const { payload } = await jwtVerify(token, getAuthSecretBytes(), {
      algorithms: ["HS256"],
    });

    const userId = payload.sub;
    if (!userId || typeof userId !== "string") return null;

    const tokenHash = hashSessionToken(token);
    const now = new Date();

    const rows = await dbRead
      .select({
        sessionId: sessions.id,
        expiresAt: sessions.expiresAt,
        user: {
          id: users.id,
          memberCode: users.memberCode,
          nim: users.nim,
          username: users.username,
          email: users.email,
          fullName: users.fullName,
          prodi: users.prodi,
          semester: users.semester,
          mustChangePassword: users.mustChangePassword,
          role: users.role,
          status: users.status,
        },
      })
      .from(sessions)
      .innerJoin(users, eq(sessions.userId, users.id))
      .where(
        and(
          eq(sessions.tokenHash, tokenHash),
          eq(sessions.userId, userId),
          isNull(sessions.revokedAt),
          gt(sessions.expiresAt, now),
          eq(users.status, "ACTIVE"),
          isNull(users.deletedAt)
        )
      )
      .limit(1);

    const record = rows[0];
    if (!record) return null;

    return {
      sessionId: record.sessionId,
      expiresAt: record.expiresAt,
      user: record.user,
    };
  } catch {
    return null;
  }
});

export async function revokeCurrentSession(): Promise<string | null> {
  try {
    const cookieStore = await cookies();
    const token = cookieStore.get(SESSION_COOKIE_NAME)?.value;
    if (token) {
      const tokenHash = hashSessionToken(token);
      const updated = await db
        .update(sessions)
        .set({ revokedAt: new Date() })
        .where(and(eq(sessions.tokenHash, tokenHash), isNull(sessions.revokedAt)))
        .returning({ userId: sessions.userId });
      await clearSessionCookie();
      return updated[0]?.userId ?? null;
    }
    await clearSessionCookie();
    return null;
  } catch {
    await clearSessionCookie();
    return null;
  }
}

export async function revokeAllUserSessions(targetUserId: string): Promise<number> {
  const revoked = await db
    .update(sessions)
    .set({ revokedAt: new Date() })
    .where(and(eq(sessions.userId, targetUserId), isNull(sessions.revokedAt)))
    .returning({ id: sessions.id });
  return revoked.length;
}

export async function requireAuth(options?: { redirectTo?: string }): Promise<AuthSession> {
  const session = await getSession();
  if (!session) {
    if (options?.redirectTo) {
      redirect(options.redirectTo);
    }
    throw new Error("Sesi Anda tidak valid atau telah berakhir. Silakan masuk kembali.");
  }
  return session;
}

export async function requireRole(
  allowedRoles: readonly UserRole[],
  options?: { redirectTo?: string }
): Promise<AuthSession> {
  const session = await requireAuth(options);
  if (!allowedRoles.includes(session.user.role)) {
    if (options?.redirectTo) {
      redirect(options.redirectTo);
    }
    throw new Error("Anda tidak memiliki hak akses untuk tindakan ini.");
  }
  return session;
}

