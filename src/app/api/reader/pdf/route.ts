import { and, eq, isNull } from "drizzle-orm";
import { NextResponse } from "next/server";
import { dbRead } from "@/db";
import { academicWorkFiles, academicWorks, books, categories } from "@/db/schema";
import { getSession } from "@/lib/auth";
import { isStandardOnlyBookCategory, isThesisAcademicWork } from "@/lib/reader-policy";
import { isStrictHttpsUrl } from "@/lib/security";

export const dynamic = "force-dynamic";

const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const type = searchParams.get("type") ?? "book";
    const id = searchParams.get("id") ?? "";
    const fileId = searchParams.get("fileId");

    if (!UUID_REGEX.test(id)) {
      return NextResponse.json({ error: "ID dokumen tidak valid." }, { status: 400 });
    }

    let targetUrl: string | null = null;

    if (type === "book") {
      const rows = await dbRead
        .select({
          ebookUrl: books.ebookUrl,
          format: books.format,
          categoryName: categories.name,
          categorySlug: categories.slug,
        })
        .from(books)
        .innerJoin(categories, eq(books.categoryId, categories.id))
        .where(and(eq(books.id, id), isNull(books.deletedAt)))
        .limit(1);

      const book = rows[0];
      if (!book || !book.ebookUrl) {
        return NextResponse.json({ error: "Dokumen e-book tidak ditemukan." }, { status: 404 });
      }
      if (isStandardOnlyBookCategory(book.categoryName, book.categorySlug)) {
        return NextResponse.json(
          { error: "Koleksi ini hanya menggunakan pembaca PDF standar." },
          { status: 403 }
        );
      }
      targetUrl = book.ebookUrl;
    } else if (type === "work") {
      const session = await getSession();
      if (!session) {
        return NextResponse.json(
          { error: "Masuk sebagai anggota untuk membaca dokumen ini." },
          { status: 401 }
        );
      }

      const workRows = await dbRead
        .select({
          id: academicWorks.id,
          workType: academicWorks.workType,
          fileUrl: academicWorks.fileUrl,
        })
        .from(academicWorks)
        .where(
          and(
            eq(academicWorks.id, id),
            eq(academicWorks.status, "APPROVED"),
            isNull(academicWorks.deletedAt)
          )
        )
        .limit(1);

      const work = workRows[0];
      if (!work) {
        return NextResponse.json({ error: "Karya tidak ditemukan." }, { status: 404 });
      }
      if (isThesisAcademicWork(work.workType)) {
        return NextResponse.json(
          { error: "Skripsi, Tesis, dan Disertasi menggunakan tampilan baca standar." },
          { status: 403 }
        );
      }

      if (fileId && UUID_REGEX.test(fileId)) {
        const fileRows = await dbRead
          .select({ fileUrl: academicWorkFiles.fileUrl })
          .from(academicWorkFiles)
          .where(and(eq(academicWorkFiles.id, fileId), eq(academicWorkFiles.workId, work.id)))
          .limit(1);
        targetUrl = fileRows[0]?.fileUrl ?? work.fileUrl;
      } else {
        targetUrl = work.fileUrl;
      }
    } else {
      return NextResponse.json({ error: "Tipe sumber dokumen tidak dikenali." }, { status: 400 });
    }

    if (!targetUrl || !isStrictHttpsUrl(targetUrl)) {
      return NextResponse.json({ error: "URL dokumen tidak valid." }, { status: 400 });
    }

    // Forward Range headers for progressive streaming of large PDFs (200+ pages)
    const upstreamHeaders: Record<string, string> = {};
    const rangeHeader = request.headers.get("range");
    if (rangeHeader) {
      upstreamHeaders["Range"] = rangeHeader;
    }

    const upstream = await fetch(targetUrl, {
      headers: upstreamHeaders,
      cache: "no-store",
    });

    if (!upstream.ok && upstream.status !== 206) {
      return NextResponse.json(
        { error: `Gagal mengambil berkas PDF dari penyimpanan (HTTP ${upstream.status}).` },
        { status: 502 }
      );
    }

    const responseHeaders = new Headers();
    responseHeaders.set(
      "Content-Type",
      upstream.headers.get("content-type") ?? "application/pdf"
    );
    const contentLength = upstream.headers.get("content-length");
    if (contentLength) responseHeaders.set("Content-Length", contentLength);
    const contentRange = upstream.headers.get("content-range");
    if (contentRange) responseHeaders.set("Content-Range", contentRange);
    const acceptRanges = upstream.headers.get("accept-ranges");
    if (acceptRanges) responseHeaders.set("Accept-Ranges", acceptRanges);
    responseHeaders.set("Cache-Control", "private, max-age=300");

    return new NextResponse(upstream.body, {
      status: upstream.status,
      headers: responseHeaders,
    });
  } catch (err) {
    console.error("[GET /api/reader/pdf] Error:", err);
    return NextResponse.json(
      { error: "Terjadi kesalahan saat mengalirkan dokumen PDF." },
      { status: 500 }
    );
  }
}

