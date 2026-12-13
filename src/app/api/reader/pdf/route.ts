import { and, eq, isNull } from "drizzle-orm";
import { NextResponse } from "next/server";
import { dbRead } from "@/db";
import { academicWorkFiles, academicWorks, books, categories } from "@/db/schema";
import { getSession } from "@/lib/auth";
import { isStandardOnlyBookCategory, isThesisAcademicWork } from "@/lib/reader-policy";
import { isStrictHttpsUrl } from "@/lib/security";

export const dynamic = "force-dynamic";

const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const PUBLIC_PDF_CACHE_CONTROL =
  "public, max-age=86400, s-maxage=604800, stale-while-revalidate=86400";
const PRIVATE_PDF_CACHE_CONTROL = "private, max-age=86400, stale-while-revalidate=3600";

async function resolvePdfTarget(request: Request): Promise<
  | { ok: true; url: string; isPublic: boolean }
  | { ok: false; status: number; message: string }
> {
  const { searchParams } = new URL(request.url);
  const type = searchParams.get("type") ?? "book";
  const id = searchParams.get("id") ?? "";
  const fileId = searchParams.get("fileId");

  if (!UUID_REGEX.test(id)) {
    return { ok: false, status: 400, message: "ID dokumen tidak valid." };
  }

  if (type === "book") {
    const rows = await dbRead
      .select({
        ebookUrl: books.ebookUrl,
        categoryName: categories.name,
        categorySlug: categories.slug,
      })
      .from(books)
      .innerJoin(categories, eq(books.categoryId, categories.id))
      .where(and(eq(books.id, id), isNull(books.deletedAt)))
      .limit(1);

    const book = rows[0];
    if (!book || !book.ebookUrl) {
      return { ok: false, status: 404, message: "Dokumen e-book tidak ditemukan." };
    }
    if (isStandardOnlyBookCategory(book.categoryName, book.categorySlug)) {
      return {
        ok: false,
        status: 403,
        message: "Koleksi ini hanya menggunakan pembaca PDF standar.",
      };
    }
    if (!isStrictHttpsUrl(book.ebookUrl)) {
      return { ok: false, status: 400, message: "URL dokumen tidak valid." };
    }
    return { ok: true, url: book.ebookUrl, isPublic: true };
  }

  if (type === "work") {
    const session = await getSession();
    if (!session) {
      return {
        ok: false,
        status: 401,
        message: "Masuk sebagai anggota untuk membaca dokumen ini.",
      };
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
      return { ok: false, status: 404, message: "Karya tidak ditemukan." };
    }
    if (isThesisAcademicWork(work.workType)) {
      return {
        ok: false,
        status: 403,
        message: "Skripsi, Tesis, dan Disertasi menggunakan tampilan baca standar.",
      };
    }

    let resolvedUrl = work.fileUrl;
    if (fileId && UUID_REGEX.test(fileId)) {
      const fileRows = await dbRead
        .select({ fileUrl: academicWorkFiles.fileUrl })
        .from(academicWorkFiles)
        .where(and(eq(academicWorkFiles.id, fileId), eq(academicWorkFiles.workId, work.id)))
        .limit(1);
      if (fileRows[0]?.fileUrl) {
        resolvedUrl = fileRows[0].fileUrl;
      }
    }

    if (!resolvedUrl || !isStrictHttpsUrl(resolvedUrl)) {
      return { ok: false, status: 400, message: "URL dokumen tidak valid." };
    }
    return { ok: true, url: resolvedUrl, isPublic: false };
  }

  return { ok: false, status: 400, message: "Tipe sumber dokumen tidak dikenali." };
}

function buildStreamHeaders(upstream: Response, isPublic: boolean): Headers {
  const headers = new Headers();
  headers.set("Content-Type", "application/pdf");
  headers.set("Accept-Ranges", upstream.headers.get("accept-ranges") || "bytes");

  const contentLength = upstream.headers.get("content-length");
  if (contentLength) {
    headers.set("Content-Length", contentLength);
  }
  const contentRange = upstream.headers.get("content-range");
  if (contentRange) {
    headers.set("Content-Range", contentRange);
  }
  const etag = upstream.headers.get("etag");
  if (etag) {
    headers.set("ETag", etag);
  }
  const lastModified = upstream.headers.get("last-modified");
  if (lastModified) {
    headers.set("Last-Modified", lastModified);
  }

  headers.set("Cache-Control", isPublic ? PUBLIC_PDF_CACHE_CONTROL : PRIVATE_PDF_CACHE_CONTROL);
  headers.set("Vary", "Range");
  return headers;
}

export async function HEAD(request: Request) {
  try {
    const resolved = await resolvePdfTarget(request);
    if (!resolved.ok) {
      return NextResponse.json({ error: resolved.message }, { status: resolved.status });
    }

    const upstream = await fetch(resolved.url, {
      method: "HEAD",
      cache: "force-cache",
    });

    if (!upstream.ok) {
      return new NextResponse(null, { status: upstream.status });
    }

    return new NextResponse(null, {
      status: 200,
      headers: buildStreamHeaders(upstream, resolved.isPublic),
    });
  } catch (err) {
    console.error("[HEAD /api/reader/pdf] Error:", err);
    return new NextResponse(null, { status: 500 });
  }
}

export async function GET(request: Request) {
  try {
    const resolved = await resolvePdfTarget(request);
    if (!resolved.ok) {
      return NextResponse.json({ error: resolved.message }, { status: resolved.status });
    }

    const upstreamHeaders = new Headers();
    const rangeHeader = request.headers.get("range");
    if (rangeHeader) {
      upstreamHeaders.set("Range", rangeHeader);
    }

    // Stream directly from Vercel Blob without buffering into arrayBuffer()
    const upstream = await fetch(resolved.url, {
      method: "GET",
      headers: upstreamHeaders,
      cache: "no-store",
    });

    if (!upstream.ok && upstream.status !== 206) {
      return NextResponse.json(
        { error: `Gagal mengambil berkas PDF dari penyimpanan (HTTP ${upstream.status}).` },
        { status: 502 }
      );
    }

    const status = upstream.status === 206 ? 206 : 200;
    return new NextResponse(upstream.body, {
      status,
      headers: buildStreamHeaders(upstream, resolved.isPublic),
    });
  } catch (err) {
    console.error("[GET /api/reader/pdf] Error:", err);
    return NextResponse.json(
      { error: "Terjadi kesalahan saat mengalirkan dokumen PDF." },
      { status: 500 }
    );
  }
}
