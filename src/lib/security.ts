import { eq } from "drizzle-orm";
import { headers } from "next/headers";
import { db } from "@/db";
import { auditLogs, rateLimits } from "@/db/schema";

export async function getClientIp(): Promise<string> {
  try {
    const hdrs = await headers();
    const forwardedFor = hdrs.get("x-forwarded-for");
    if (forwardedFor) {
      const firstIp = forwardedFor.split(",")[0]?.trim();
      if (firstIp) return firstIp.slice(0, 64);
    }
    const realIp = hdrs.get("x-real-ip")?.trim();
    if (realIp) return realIp.slice(0, 64);
    return "127.0.0.1";
  } catch {
    return "127.0.0.1";
  }
}

export async function getUserAgent(): Promise<string> {
  try {
    const hdrs = await headers();
    return (hdrs.get("user-agent") ?? "unknown").slice(0, 255);
  } catch {
    return "unknown";
  }
}

export function isStrictHttpsUrl(value: string): boolean {
  const trimmed = value.trim();
  if (!trimmed) return false;
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === "https:" && Boolean(parsed.hostname);
  } catch {
    return false;
  }
}

export function isSafeLinkUrl(value: string): boolean {
  const trimmed = value.trim();
  if (!trimmed) return false;
  if (trimmed.startsWith("/") && !trimmed.startsWith("//")) {
    return true;
  }
  return isStrictHttpsUrl(trimmed);
}

export function normalizeOptionalHttpsUrl(value: string | null | undefined): string | null {
  const trimmed = (value ?? "").trim();
  if (!trimmed) return null;
  if (!isStrictHttpsUrl(trimmed)) {
    throw new Error("URL eksternal wajib menggunakan protokol https:// yang valid.");
  }
  return trimmed;
}

export function normalizeOptionalLinkUrl(value: string | null | undefined): string | null {
  const trimmed = (value ?? "").trim();
  if (!trimmed) return null;
  if (!isSafeLinkUrl(trimmed)) {
    throw new Error("Tautan wajib berupa path internal (/...) atau URL https:// yang valid.");
  }
  return trimmed;
}

export function sanitizeCsvCell(rawValue: unknown): string {
  const str = rawValue === null || rawValue === undefined ? "" : String(rawValue);
  const needsFormulaGuard = /^[=+\-@\t\r]/.test(str);
  const guarded = needsFormulaGuard ? `'${str}` : str;
  const escaped = guarded.replace(/"/g, '""');
  return `"${escaped}"`;
}

export interface RateLimitResult {
  allowed: boolean;
  retryAfterSeconds: number;
  remaining: number;
}

export async function checkRateLimit(
  key: string,
  maxAttempts: number,
  windowMinutes: number,
  lockMinutes = windowMinutes
): Promise<RateLimitResult> {
  const now = new Date();
  const windowMs = windowMinutes * 60 * 1000;
  const lockMs = lockMinutes * 60 * 1000;

  const existing = await db.query.rateLimits.findFirst({
    where: eq(rateLimits.key, key),
  });

  if (existing?.lockedUntil && existing.lockedUntil > now) {
    const retryAfterSeconds = Math.max(
      1,
      Math.ceil((existing.lockedUntil.getTime() - now.getTime()) / 1000)
    );
    return { allowed: false, retryAfterSeconds, remaining: 0 };
  }

  if (!existing || now.getTime() - existing.windowStart.getTime() > windowMs) {
    await db
      .insert(rateLimits)
      .values({
        key,
        attempts: 1,
        windowStart: now,
        lockedUntil: null,
      })
      .onConflictDoUpdate({
        target: rateLimits.key,
        set: {
          attempts: 1,
          windowStart: now,
          lockedUntil: null,
        },
      });
    return { allowed: true, retryAfterSeconds: 0, remaining: Math.max(0, maxAttempts - 1) };
  }

  const nextAttempts = existing.attempts + 1;
  const lockedUntil = nextAttempts > maxAttempts ? new Date(now.getTime() + lockMs) : null;

  await db
    .update(rateLimits)
    .set({
      attempts: nextAttempts,
      lockedUntil,
    })
    .where(eq(rateLimits.key, key));

  if (nextAttempts > maxAttempts) {
    return {
      allowed: false,
      retryAfterSeconds: Math.ceil(lockMs / 1000),
      remaining: 0,
    };
  }

  return {
    allowed: true,
    retryAfterSeconds: 0,
    remaining: Math.max(0, maxAttempts - nextAttempts),
  };
}

export async function assertRateLimitNotLocked(
  key: string,
  maxAttempts: number,
  windowMinutes: number
): Promise<RateLimitResult> {
  const now = new Date();
  const windowMs = windowMinutes * 60 * 1000;
  const existing = await db.query.rateLimits.findFirst({
    where: eq(rateLimits.key, key),
  });

  if (!existing) {
    return { allowed: true, retryAfterSeconds: 0, remaining: maxAttempts };
  }

  if (existing.lockedUntil && existing.lockedUntil > now) {
    const retryAfterSeconds = Math.max(
      1,
      Math.ceil((existing.lockedUntil.getTime() - now.getTime()) / 1000)
    );
    return { allowed: false, retryAfterSeconds, remaining: 0 };
  }

  if (now.getTime() - existing.windowStart.getTime() > windowMs) {
    return { allowed: true, retryAfterSeconds: 0, remaining: maxAttempts };
  }

  return {
    allowed: existing.attempts < maxAttempts,
    retryAfterSeconds: existing.attempts >= maxAttempts ? windowMinutes * 60 : 0,
    remaining: Math.max(0, maxAttempts - existing.attempts),
  };
}

export async function recordRateLimitFailure(
  key: string,
  maxAttempts: number,
  windowMinutes: number
): Promise<void> {
  const now = new Date();
  const windowMs = windowMinutes * 60 * 1000;
  const existing = await db.query.rateLimits.findFirst({
    where: eq(rateLimits.key, key),
  });

  if (!existing || now.getTime() - existing.windowStart.getTime() > windowMs) {
    await db
      .insert(rateLimits)
      .values({
        key,
        attempts: 1,
        windowStart: now,
        lockedUntil: null,
      })
      .onConflictDoUpdate({
        target: rateLimits.key,
        set: {
          attempts: 1,
          windowStart: now,
          lockedUntil: null,
        },
      });
    return;
  }

  const nextAttempts = existing.attempts + 1;
  const lockedUntil = nextAttempts >= maxAttempts ? new Date(now.getTime() + windowMs) : null;

  await db
    .update(rateLimits)
    .set({
      attempts: nextAttempts,
      lockedUntil,
    })
    .where(eq(rateLimits.key, key));
}

export async function resetRateLimit(key: string): Promise<void> {
  await db.delete(rateLimits).where(eq(rateLimits.key, key));
}

export async function logAudit(params: {
  actorId: string | null;
  action: string;
  targetType: string;
  targetId: string;
  metadata?: Record<string, unknown>;
  ipAddress?: string | null;
}): Promise<void> {
  try {
    const ip = params.ipAddress ?? (await getClientIp());
    await db.insert(auditLogs).values({
      actorId: params.actorId,
      action: params.action,
      targetType: params.targetType,
      targetId: params.targetId,
      metadata: params.metadata ?? {},
      ipAddress: ip,
    });
  } catch (err) {
    console.error("Audit log gagal ditulis:", err);
  }
}

