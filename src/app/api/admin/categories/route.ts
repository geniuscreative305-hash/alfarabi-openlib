import { eq, or, sql } from "drizzle-orm";
import { revalidatePath, revalidateTag } from "next/cache";
import { NextResponse } from "next/server";
import { z } from "zod";
import { db } from "@/db";
import { categories } from "@/db/schema";
import { getSession } from "@/lib/auth";
import { listCategoriesWithCounts, slugifyCategory } from "@/lib/categories";
import { CACHE_TAGS } from "@/lib/queries";
import { getClientIp, logAudit } from "@/lib/security";

export const dynamic = "force-dynamic";

const createCategorySchema = z.object({
  code: z
    .string()
    .trim()
    .min(1, "Kode klasifikasi wajib diisi.")
    .max(20, "Kode klasifikasi maksimal 20 karakter.")
    .regex(
      /^[A-Za-z0-9.\-_/ ]+$/,
      "Kode klasifikasi hanya boleh berisi huruf, angka, titik, atau tanda hubung."
    ),
  name: z
    .string()
    .trim()
    .min(2, "Nama kategori minimal 2 karakter.")
    .max(150, "Nama kategori maksimal 150 karakter."),
  description: z.string().trim().max(400).optional().default(""),
});

async function requireAdminApiSession() {
  const session = await getSession();
  if (!session) {
    return {
      ok: false as const,
      response: NextResponse.json(
        { ok: false, message: "Sesi Anda telah berakhir. Silakan masuk kembali." },
        { status: 401, headers: { "Cache-Control": "no-store" } }
      ),
    };
  }
  if (session.user.role !== "ADMIN" && session.user.role !== "STAFF") {
    return {
      ok: false as const,
      response: NextResponse.json(
        { ok: false, message: "Anda tidak memiliki hak akses untuk mengelola kategori." },
        { status: 403, headers: { "Cache-Control": "no-store" } }
      ),
    };
  }
  return { ok: true as const, session };
}

export async function GET() {
  try {
    const auth = await requireAdminApiSession();
    if (!auth.ok) return auth.response;

    const data = await listCategoriesWithCounts();
    return NextResponse.json(
      { ok: true, data },
      { status: 200, headers: { "Cache-Control": "no-store" } }
    );
  } catch (err) {
    console.error("[GET /api/admin/categories] Error:", err);
    return NextResponse.json(
      { ok: false, message: "Gagal memuat daftar kategori katalog." },
      { status: 500, headers: { "Cache-Control": "no-store" } }
    );
  }
}

export async function POST(request: Request) {
  try {
    const auth = await requireAdminApiSession();
    if (!auth.ok) return auth.response;

    const rawBody = await request.json().catch(() => null);
    if (!rawBody || typeof rawBody !== "object") {
      return NextResponse.json(
        { ok: false, message: "Format payload JSON tidak valid." },
        { status: 400, headers: { "Cache-Control": "no-store" } }
      );
    }

    const bodyRecord = rawBody as Record<string, unknown>;
    const normalizedInput = {
      code: typeof bodyRecord.code === "string"
        ? bodyRecord.code
        : typeof bodyRecord.ddcCode === "string"
          ? bodyRecord.ddcCode
          : "",
      name: typeof bodyRecord.name === "string" ? bodyRecord.name : "",
      description: typeof bodyRecord.description === "string" ? bodyRecord.description : "",
    };

    const parsed = createCategorySchema.safeParse(normalizedInput);
    if (!parsed.success) {
      const firstError =
        parsed.error.issues[0]?.message ?? "Periksa kembali kode klasifikasi dan nama kategori.";
      return NextResponse.json(
        {
          ok: false,
          message: firstError,
          fieldErrors: parsed.error.flatten().fieldErrors,
        },
        { status: 422, headers: { "Cache-Control": "no-store" } }
      );
    }

    const code = parsed.data.code.trim();
    const name = parsed.data.name.trim();
    const description = parsed.data.description.trim();

    // Check duplicate code or duplicate name (case-insensitive)
    const duplicate = await db
      .select({ id: categories.id, ddcCode: categories.ddcCode, name: categories.name })
      .from(categories)
      .where(
        or(
          sql`LOWER(TRIM(${categories.ddcCode})) = LOWER(${code})`,
          sql`LOWER(TRIM(${categories.name})) = LOWER(${name})`
        )
      )
      .limit(1);

    if (duplicate.length > 0) {
      const existing = duplicate[0];
      const isCodeDup = existing.ddcCode.trim().toLowerCase() === code.toLowerCase();
      return NextResponse.json(
        {
          ok: false,
          message: isCodeDup
            ? `Kode klasifikasi "${code}" sudah terdaftar (${existing.ddcCode} - ${existing.name}).`
            : `Kategori "${name}" sudah terdaftar (${existing.ddcCode} - ${existing.name}).`,
        },
        { status: 409, headers: { "Cache-Control": "no-store" } }
      );
    }

    // Generate unique slug
    const baseSlug = slugifyCategory(code, name);
    let slug = baseSlug;
    const slugHit = await db
      .select({ id: categories.id })
      .from(categories)
      .where(eq(categories.slug, slug))
      .limit(1);
    if (slugHit.length > 0) {
      const codePart = code.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "");
      slug = `${baseSlug}-${codePart || Date.now()}`;
    }

    const [created] = await db
      .insert(categories)
      .values({
        ddcCode: code,
        name,
        slug,
        description,
      })
      .returning();

    await logAudit({
      actorId: auth.session.user.id,
      action: "ADMIN_CATEGORY_CREATE",
      targetType: "category",
      targetId: String(created.id),
      metadata: { ddcCode: created.ddcCode, name: created.name, slug: created.slug },
      ipAddress: await getClientIp(),
    });

    revalidateTag(CACHE_TAGS.books);
    revalidatePath("/admin/catalog");
    revalidatePath("/catalog");
    revalidatePath("/");

    return NextResponse.json(
      {
        ok: true,
        message: `Kategori "${created.ddcCode} - ${created.name}" berhasil ditambahkan.`,
        data: {
          id: created.id,
          code: created.ddcCode,
          ddcCode: created.ddcCode,
          name: created.name,
          slug: created.slug,
          label: `${created.ddcCode} - ${created.name}`,
          description: created.description,
          bookCount: 0,
        },
      },
      { status: 201, headers: { "Cache-Control": "no-store" } }
    );
  } catch (err) {
    console.error("[POST /api/admin/categories] Error:", err);
    return NextResponse.json(
      { ok: false, message: "Gagal menambahkan kategori baru." },
      { status: 500, headers: { "Cache-Control": "no-store" } }
    );
  }
}

