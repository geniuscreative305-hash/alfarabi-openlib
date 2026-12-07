import { handleUpload, type HandleUploadBody } from "@vercel/blob/client";
import { NextResponse } from "next/server";
import { getSession } from "@/lib/auth";
import { BLOB_UPLOAD_SCOPES, isValidBlobScope } from "@/lib/blob";
import { isBlobConfigured } from "@/lib/blob-server";
import { checkRateLimit, getClientIp, logAudit } from "@/lib/security";

export const runtime = "nodejs";

export async function POST(request: Request): Promise<NextResponse> {
  if (!isBlobConfigured()) {
    return NextResponse.json(
      {
        error:
          "Vercel Blob belum aktif (BLOB_READ_WRITE_TOKEN belum diset di Environment Variables).",
      },
      { status: 503 }
    );
  }

  let body: HandleUploadBody;
  try {
    body = (await request.json()) as HandleUploadBody;
  } catch {
    return NextResponse.json({ error: "Format permintaan unggah tidak valid." }, { status: 400 });
  }

  try {
    const jsonResponse = await handleUpload({
      body,
      request,
      onBeforeGenerateToken: async (pathname, clientPayload) => {
        const session = await getSession();
        if (!session) {
          throw new Error("Sesi Anda tidak valid. Silakan masuk terlebih dahulu.");
        }

        if (session.user.mustChangePassword) {
          throw new Error("Ganti kata sandi bawaan Anda terlebih dahulu sebelum mengunggah berkas.");
        }

        let parsedPayload: { scope?: unknown } = {};
        if (clientPayload) {
          try {
            parsedPayload = JSON.parse(clientPayload) as { scope?: unknown };
          } catch {
            throw new Error("Parameter ruang lingkup unggah tidak valid.");
          }
        }

        if (!isValidBlobScope(parsedPayload.scope)) {
          throw new Error("Kategori berkas unggahan tidak dikenali.");
        }

        const scope = parsedPayload.scope;
        const cfg = BLOB_UPLOAD_SCOPES[scope];

        if (!cfg.allowedRoles.includes(session.user.role)) {
          throw new Error("Anda tidak memiliki hak akses untuk mengunggah berkas pada kategori ini.");
        }

        if (!pathname.startsWith(cfg.prefix) || pathname.includes("..")) {
          throw new Error("Jalur penyimpanan berkas tidak sesuai dengan ketentuan kategori.");
        }

        const rate = await checkRateLimit(`blob_upload:${session.user.id}`, 30, 60);
        if (!rate.allowed) {
          throw new Error("Batas unggah sementara tercapai. Coba kembali beberapa saat lagi.");
        }

        await logAudit({
          actorId: session.user.id,
          action: "BLOB_UPLOAD_TOKEN_ISSUED",
          targetType: "blob",
          targetId: pathname,
          metadata: { scope, role: session.user.role },
          ipAddress: await getClientIp(),
        });

        return {
          allowedContentTypes: cfg.allowedContentTypes,
          maximumSizeInBytes: cfg.maxBytes,
          addRandomSuffix: true,
          tokenPayload: JSON.stringify({
            userId: session.user.id,
            scope,
          }),
        };
      },
      onUploadCompleted: async () => {
        // Selesai terverifikasi di Vercel Blob
      },
    });

    return NextResponse.json(jsonResponse);
  } catch (err) {
    const message = err instanceof Error ? err.message : "Gagal memproses unggahan berkas.";
    const status = message.includes("Sesi Anda tidak valid")
      ? 401
      : message.includes("hak akses")
        ? 403
        : 400;
    return NextResponse.json({ error: message }, { status });
  }
}

