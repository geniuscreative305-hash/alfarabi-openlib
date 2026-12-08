"use client";

import { upload } from "@vercel/blob/client";
import { ExternalLink, FileText, Image as ImageIcon, Loader2, Trash2, UploadCloud } from "lucide-react";
import { useRef, useState } from "react";
import {
  BLOB_UPLOAD_SCOPES,
  buildBlobPathname,
  type BlobUploadScope,
} from "@/lib/blob";

interface BlobUploadFieldProps {
  scope: BlobUploadScope;
  label: string;
  helperText?: string;
  value: string;
  onChange: (url: string) => void;
  required?: boolean;
  allowManualUrl?: boolean;
}

const MAX_DIMENSION_BY_SCOPE: Partial<Record<BlobUploadScope, number>> = {
  "catalog-cover": 900,
  "work-cover": 900,
  "cms-banner": 1600,
  "cms-event": 1200,
  "cms-news": 1400,
  "cms-eresource": 256,
  "site-logo": 640,
  "site-favicon": 192,
};

async function compressImageToWebp(file: File, scope: BlobUploadScope): Promise<File> {
  const maxDim = MAX_DIMENSION_BY_SCOPE[scope];
  if (!maxDim) return file;
  const mime = file.type.toLowerCase();
  if (!["image/jpeg", "image/png", "image/webp"].includes(mime)) {
    return file;
  }

  try {
    const objectUrl = URL.createObjectURL(file);
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = reject;
      el.src = objectUrl;
    });
    URL.revokeObjectURL(objectUrl);

    const scale = Math.min(1, maxDim / Math.max(img.naturalWidth || 1, img.naturalHeight || 1));
    const width = Math.max(1, Math.round(img.naturalWidth * scale));
    const height = Math.max(1, Math.round(img.naturalHeight * scale));

    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext("2d");
    if (!ctx) return file;

    ctx.drawImage(img, 0, 0, width, height);
    const blob = await new Promise<Blob | null>((resolve) =>
      canvas.toBlob(
        resolve,
        "image/webp",
        scope === "site-logo" || scope === "cms-eresource" ? 0.9 : 0.82
      )
    );

    if (!blob || blob.size >= file.size) {
      return file;
    }

    const baseName = file.name.replace(/\.[^.]+$/, "");
    return new File([blob], `${baseName}.webp`, { type: "image/webp" });
  } catch {
    return file;
  }
}

export function BlobUploadField({
  scope,
  label,
  helperText,
  value,
  onChange,
  required = false,
  allowManualUrl = true,
}: BlobUploadFieldProps) {
  const inputRef = useRef<HTMLInputElement>(null);
  const cfg = BLOB_UPLOAD_SCOPES[scope];

  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [showManual, setShowManual] = useState(false);

  async function handleFileSelect(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;

    setError(null);

    if (file.size > cfg.maxBytes) {
      setError(`Ukuran berkas terlalu besar. Maksimal ${cfg.maxLabel}.`);
      e.target.value = "";
      return;
    }

    const fileType = file.type.toLowerCase();
    const isIcoFallback =
      scope === "site-favicon" &&
      (file.name.toLowerCase().endsWith(".ico") || fileType === "");

    if (fileType && !cfg.allowedContentTypes.includes(fileType) && !isIcoFallback) {
      setError(
        cfg.kind === "pdf"
          ? "Format berkas harus berupa dokumen PDF (.pdf)."
          : cfg.allowedContentTypes.includes("image/svg+xml")
            ? "Format gambar tidak didukung. Gunakan PNG, JPG, WebP, atau SVG."
            : "Format gambar tidak didukung. Gunakan PNG, JPG, atau WebP."
      );
      e.target.value = "";
      return;
    }

    setUploading(true);
    try {
      const preparedFile =
        cfg.kind === "image" ? await compressImageToWebp(file, scope) : file;
      const pathname = buildBlobPathname(scope, preparedFile.name);
      const blob = await upload(pathname, preparedFile, {
        access: "public",
        handleUploadUrl: "/api/blob/upload",
        clientPayload: JSON.stringify({ scope }),
      });
      onChange(blob.url);
    } catch (err) {
      const raw = err instanceof Error ? err.message : "";
      if (raw.includes("BLOB_READ_WRITE_TOKEN")) {
        setError("Vercel Blob belum aktif di server. Atur BLOB_READ_WRITE_TOKEN atau masukkan URL https://.");
      } else {
        setError(raw || "Gagal mengunggah berkas ke Vercel Blob. Coba lagi.");
      }
    } finally {
      setUploading(false);
      if (inputRef.current) {
        inputRef.current.value = "";
      }
    }
  }

  return (
    <div className="space-y-2">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <label className="block text-xs font-semibold text-slate-700">
          {label} {required && <span className="text-rose-600">*</span>}
        </label>
        {allowManualUrl && (
          <button
            type="button"
            onClick={() => setShowManual((prev) => !prev)}
            className="text-[11px] font-semibold text-brand-deep hover:underline"
          >
            {showManual ? "Sembunyikan input URL" : "Atau tempel URL https://"}
          </button>
        )}
      </div>

      {/* Upload Drop / Action Box */}
      <div className="rounded-xl border border-dashed border-slate-300 bg-slate-50/70 p-3 transition-colors hover:border-brand">
        <input
          ref={inputRef}
          type="file"
          accept={cfg.acceptAttr}
          disabled={uploading}
          onChange={handleFileSelect}
          className="hidden"
        />

        {value ? (
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex min-w-0 items-center gap-3">
              {cfg.kind === "image" ? (
                <div className="flex h-12 w-12 shrink-0 items-center justify-center overflow-hidden rounded-lg border border-slate-200 bg-white">
                  <img
                    src={value}
                    alt={label}
                    className="h-full w-full object-contain"
                  />
                </div>
              ) : (
                <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg bg-brand-soft text-brand-deep">
                  <FileText className="h-5 w-5" aria-hidden="true" />
                </div>
              )}
              <div className="min-w-0">
                <p className="truncate text-xs font-semibold text-slate-800">
                  {cfg.kind === "pdf" ? "Berkas PDF terunggah" : "Gambar terunggah"}
                </p>
                <a
                  href={value}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 text-[11px] font-medium text-brand-deep hover:underline"
                >
                  <span className="max-w-[200px] truncate font-mono">{value}</span>
                  <ExternalLink className="h-3 w-3 shrink-0" aria-hidden="true" />
                </a>
              </div>
            </div>

            <div className="flex items-center gap-1.5">
              <button
                type="button"
                disabled={uploading}
                onClick={() => inputRef.current?.click()}
                className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-700 hover:border-brand hover:text-brand-deep"
              >
                {uploading ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                ) : (
                  <UploadCloud className="h-3.5 w-3.5" aria-hidden="true" />
                )}
                Ganti
              </button>
              <button
                type="button"
                disabled={uploading}
                onClick={() => onChange("")}
                aria-label={`Hapus ${label}`}
                className="inline-flex items-center justify-center rounded-lg border border-rose-200 bg-white p-1.5 text-rose-600 hover:bg-rose-50"
              >
                <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            </div>
          </div>
        ) : (
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2.5 text-xs text-slate-600">
              {cfg.kind === "pdf" ? (
                <FileText className="h-4 w-4 text-brand-deep" aria-hidden="true" />
              ) : (
                <ImageIcon className="h-4 w-4 text-brand-deep" aria-hidden="true" />
              )}
              <span>
                {helperText ??
                  (cfg.kind === "pdf"
                    ? `Unggah berkas PDF (maks. ${cfg.maxLabel})`
                    : `Unggah gambar PNG/JPG/WebP (maks. ${cfg.maxLabel})`)}
              </span>
            </div>

            <button
              type="button"
              disabled={uploading}
              onClick={() => inputRef.current?.click()}
              className="inline-flex items-center gap-1.5 rounded-lg bg-brand-deep px-3 py-1.5 text-xs font-semibold text-white transition-colors hover:bg-brand-deep-hover disabled:opacity-60"
            >
              {uploading ? (
                <>
                  <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                  Mengunggah...
                </>
              ) : (
                <>
                  <UploadCloud className="h-3.5 w-3.5" aria-hidden="true" />
                  Pilih Berkas
                </>
              )}
            </button>
          </div>
        )}
      </div>

      {showManual && (
        <input
          type="url"
          value={value}
          onChange={(e) => onChange(e.target.value)}
          placeholder="https://..."
          className="af-input text-xs font-mono"
        />
      )}

      {error && (
        <p role="alert" className="text-xs font-medium text-rose-600">
          {error}
        </p>
      )}
    </div>
  );
}

