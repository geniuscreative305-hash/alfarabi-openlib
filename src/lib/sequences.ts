import { like, sql } from "drizzle-orm";
import type { DbTransaction } from "@/db";
import { academicWorks, books, loans, roomReservations, users } from "@/db/schema";
import { getJakartaParts } from "./format";

function extractMaxSuffix(codes: string[], prefix: string): number {
  let max = 0;
  for (const code of codes) {
    if (!code.startsWith(prefix)) continue;
    const tail = code.slice(prefix.length);
    const parsed = Number.parseInt(tail, 10);
    if (!Number.isNaN(parsed) && parsed > max) {
      max = parsed;
    }
  }
  return max;
}

export async function generateNextMemberCode(tx: DbTransaction): Promise<string> {
  await tx.execute(sql`SELECT pg_advisory_xact_lock(910001)`);
  const { year } = getJakartaParts();
  const prefix = `AF-${year}-`;
  const rows = await tx
    .select({ code: users.memberCode })
    .from(users)
    .where(like(users.memberCode, `${prefix}%`));
  const nextNum = extractMaxSuffix(
    rows.map((r) => r.code),
    prefix
  ) + 1;
  return `${prefix}${String(nextNum).padStart(4, "0")}`;
}

export async function generateNextLoanCode(tx: DbTransaction): Promise<string> {
  await tx.execute(sql`SELECT pg_advisory_xact_lock(910002)`);
  const { year, month, day } = getJakartaParts();
  const prefix = `LOAN-${year}${month}${day}-`;
  const rows = await tx
    .select({ code: loans.loanCode })
    .from(loans)
    .where(like(loans.loanCode, `${prefix}%`));
  const nextNum = extractMaxSuffix(
    rows.map((r) => r.code),
    prefix
  ) + 1;
  return `${prefix}${String(nextNum).padStart(4, "0")}`;
}

export async function generateNextReservationCode(tx: DbTransaction): Promise<string> {
  await tx.execute(sql`SELECT pg_advisory_xact_lock(910003)`);
  const { year, month, day } = getJakartaParts();
  const prefix = `RES-${year}${month}${day}-`;
  const rows = await tx
    .select({ code: roomReservations.reservationCode })
    .from(roomReservations)
    .where(like(roomReservations.reservationCode, `${prefix}%`));
  const nextNum = extractMaxSuffix(
    rows.map((r) => r.code),
    prefix
  ) + 1;
  return `${prefix}${String(nextNum).padStart(4, "0")}`;
}

export async function generateNextCatalogCode(tx: DbTransaction): Promise<string> {
  await tx.execute(sql`SELECT pg_advisory_xact_lock(910004)`);
  const { year } = getJakartaParts();
  const prefix = `CAT-${year}-`;
  const rows = await tx
    .select({ code: books.catalogCode })
    .from(books)
    .where(like(books.catalogCode, `${prefix}%`));
  const nextNum = extractMaxSuffix(
    rows.map((r) => r.code),
    prefix
  ) + 1;
  return `${prefix}${String(nextNum).padStart(4, "0")}`;
}

export async function generateNextWorkCode(tx: DbTransaction): Promise<string> {
  await tx.execute(sql`SELECT pg_advisory_xact_lock(910005)`);
  const { year } = getJakartaParts();
  const prefix = `WORK-${year}-`;
  const rows = await tx
    .select({ code: academicWorks.workCode })
    .from(academicWorks)
    .where(like(academicWorks.workCode, `${prefix}%`));
  const nextNum = extractMaxSuffix(
    rows.map((r) => r.code),
    prefix
  ) + 1;
  return `${prefix}${String(nextNum).padStart(4, "0")}`;
}

