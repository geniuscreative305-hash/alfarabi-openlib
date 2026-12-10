import crypto from "crypto";
import { and, eq, gt, isNull } from "drizzle-orm";
import { SignJWT, jwtVerify } from "jose";
import { NextResponse } from "next/server";
import { db, dbRead } from "@/db";
import { sessions, users } from "@/db/schema";
import { type AuthSession, hashSessionToken, type SessionUser } from "@/lib/auth";

const MOBILE_SESSION_DURATION_DAYS = 30;

export const MOBILE_ROOMS = [
  {
    name: "Ruang Diskusi Kelompok A",
    floor: "Lantai 2",
    capacity: "6-8 Orang",
    facilities: "Papan tulis, layar presentasi, Wi-Fi",
  },
  {
    name: "Ruang Diskusi Kelompok B",
    floor: "Lantai 2",
    capacity: "6-8 Orang",
    facilities: "Papan tulis, stopkontak meja, Wi-Fi",
  },
  {
    name: "Studio Riset & Seminar Lantai 2",
    floor: "Lantai 2",
    capacity: "12-16 Orang",
    facilities: "Proyektor, audio, meja seminar",
  },
  {
    name: "Pojok Kolaborasi Multimedia",
    floor: "Lantai 3",
    capacity: "4-6 Orang",
    facilities: "Monitor kolaborasi, meja kerja, Wi-Fi",
  },
] as const;

export interface PaginationMeta {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
}

function getMobileAuthSecretBytes(): Uint8Array {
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

export function mobileOk<T>(
  data: T,
  options?: {
    meta?: PaginationMeta;
    status?: number;
    noStore?: boolean;
  }
) {
  const body: { success: true; data: T; meta?: PaginationMeta } = {
    success: true,
    data,
  };
  if (options?.meta) {
    body.meta = options.meta;
  }

  const headers: Record<string, string> = {};
  if (options?.noStore) {
    headers["Cache-Control"] = "no-store";
  }

  return NextResponse.json(body, {
    status: options?.status ?? 200,
    headers,
  });
}

export function mobileError(
  code: string,
  message: string,
  options?: {
    status?: number;
    fieldErrors?: Record<string, string[] | undefined>;
    noStore?: boolean;
  }
) {
  const errorPayload: {
    code: string;
    message: string;
    fieldErrors?: Record<string, string[] | undefined>;
  } = {
    code,
    message,
  };
  if (options?.fieldErrors) {
    errorPayload.fieldErrors = options.fieldErrors;
  }

  const headers: Record<string, string> = {};
  if (options?.noStore !== false) {
    headers["Cache-Control"] = "no-store";
  }

  return NextResponse.json(
    {
      success: false,
      error: errorPayload,
    },
    {
      status: options?.status ?? 400,
      headers,
    }
  );
}

export function extractBearerToken(request: Request): string | null {
  const header = request.headers.get("authorization") ?? request.headers.get("Authorization");
  if (!header) return null;
  const match = header.match(/^Bearer\s+(.+)$/i);
  if (!match) return null;
  const token = match[1]?.trim();
  return token && token.length > 0 ? token : null;
}

export function getRequestIp(request: Request): string {
  const forwarded = request.headers.get("x-forwarded-for");
  if (forwarded) {
    const first = forwarded.split(",")[0]?.trim();
    if (first) return first.slice(0, 64);
  }
  const realIp = request.headers.get("x-real-ip")?.trim();
  if (realIp) return realIp.slice(0, 64);
  return "127.0.0.1";
}

export function getRequestUserAgent(request: Request): string {
  return (request.headers.get("user-agent") ?? "mobile-openlib").slice(0, 255);
}

export async function createMobileSession(params: {
  user: SessionUser;
  ipAddress: string;
  userAgent: string;
}): Promise<{ token: string; expiresAt: Date }> {
  const expiresAt = new Date(
    Date.now() + MOBILE_SESSION_DURATION_DAYS * 24 * 60 * 60 * 1000
  );
  const jti = crypto.randomUUID();

  const token = await new SignJWT({
    sub: params.user.id,
    role: params.user.role,
    memberCode: params.user.memberCode,
    jti,
    client: "mobile",
  })
    .setProtectedHeader({ alg: "HS256" })
    .setIssuedAt()
    .setExpirationTime(Math.floor(expiresAt.getTime() / 1000))
    .sign(getMobileAuthSecretBytes());

  const tokenHash = hashSessionToken(token);

  await db.insert(sessions).values({
    userId: params.user.id,
    tokenHash,
    ipAddress: params.ipAddress,
    userAgent: params.userAgent,
    expiresAt,
  });

  return { token, expiresAt };
}

export async function getMobileAuthSession(request: Request): Promise<AuthSession | null> {
  try {
    const token = extractBearerToken(request);
    if (!token) return null;

    const { payload } = await jwtVerify(token, getMobileAuthSecretBytes(), {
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
}

export async function revokeMobileSession(request: Request): Promise<string | null> {
  try {
    const token = extractBearerToken(request);
    if (!token) return null;
    const tokenHash = hashSessionToken(token);
    const updated = await db
      .update(sessions)
      .set({ revokedAt: new Date() })
      .where(and(eq(sessions.tokenHash, tokenHash), isNull(sessions.revokedAt)))
      .returning({ userId: sessions.userId });
    return updated[0]?.userId ?? null;
  } catch {
    return null;
  }
}

export function isValidUuid(value: string): boolean {
  return /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(value);
}

