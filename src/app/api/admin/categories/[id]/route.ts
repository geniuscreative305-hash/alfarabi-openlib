import { eq } from "drizzle-orm";
import { revalidatePath, revalidateTag } from "next/cache";
import { NextResponse } from "next/server";
import { db } from "@/db";
import { categories } from "@/db/schema";
import { getSession } from "@/lib/auth";
import { countAllBooksForCategory } from "@/lib/categories";
import { CACHE_TAGS } from "@/lib/queries";
import { getClientIp, logAudit } from "@/lib/security";

export const dynamic = "force-dynamic";

export async function DELETE(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const session = await getSession();
    if (!session) {
      return NextResponse.json(
        { ok: false, message: "Sesi Anda telah berakhir. Silakan masuk kembali." },
        { status: 401, headers: { "Cache-Control": "no-store" } }
      );
    }
    if (session.user.role !== "ADMIN" && session.user.role !== "STAFF") {
      return NextResponse.json(
        { ok: false, message: "Anda tidak memiliki hak akses untuk menghapus kategori." },
        { status: 403, headers: { "Cache-Control": "no-store" } }
      );
    }

    const { id: rawId } = await context.params;
    const categoryId = Number.parseInt(rawId, 10);
    if (!Number.isInteger(categoryId) || categoryId <= 0) {
      return NextResponse.json(
        { ok: false, message: "ID kategori tidak valid." },
        { status: 400, headers: { "Cache-Control": "no-store" } }
      );
    }

    const [target] = await db
      .select()
      .from(categories)
      .where(eq(categories.id, categoryId))
      .limit(1);

    if (!target) {
      return NextResponse.json(
        { ok: false, message: "Kategori tidak ditemukan." },
        { status: 404, headers: { "Cache-Control": "no-store" } }
      );
    }

    const { activeBooks, totalBooks } = await countAllBooksForCategory(categoryId);
    if (totalBooks > 0) {
      const detail =
        activeBooks > 0
          ? `masih digunakan oleh ${activeBooks} koleksi aktif di katalog`
          : `masih terhubung dengan ${totalBooks} arsip koleksi katalog`;
      return NextResponse.json(
        {
          ok: false,
          message: `Kategori "${target.ddcCode} - ${target.name}" tidak dapat dihapus karena ${detail}. Pindahkan koleksi ke kategori lain terlebih dahulu.`,
        },
        { status: 409, headers: { "Cache-Control": "no-store" } }
      );
    }

    await db.delete(categories).where(eq(categories.id, categoryId));

    await logAudit({
      actorId: session.user.id,
      action: "ADMIN_CATEGORY_DELETE",
      targetType: "category",
      targetId: String(target.id),
      metadata: { ddcCode: target.ddcCode, name: target.name },
      ipAddress: await getClientIp(),
    });

    revalidateTag(CACHE_TAGS.books);
    revalidatePath("/admin/catalog");
    revalidatePath("/catalog");
    revalidatePath("/");

    return NextResponse.json(
      {
        ok: true,
        message: `Kategori "${target.ddcCode} - ${target.name}" berhasil dihapus.`,
      },
      { status: 200, headers: { "Cache-Control": "no-store" } }
    );
  } catch (err) {
    console.error("[DELETE /api/admin/categories/[id]] Error:", err);
    return NextResponse.json(
      { ok: false, message: "Gagal menghapus kategori." },
      { status: 500, headers: { "Cache-Control": "no-store" } }
    );
  }
}

