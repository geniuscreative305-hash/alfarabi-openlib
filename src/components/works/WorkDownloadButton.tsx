"use client";

import { Check, Copy, Download, Loader2 } from "lucide-react";
import { useState } from "react";
import { recordWorkDownloadAction } from "@/actions/works";
import { useToast } from "@/components/ui/ToastProvider";
import { getWorkTypeLabel } from "@/lib/work-labels";

interface WorkActionsProps {
  workId: string;
  title: string;
  authorName: string;
  publishYear: number;
  workType: string;
  prodi: string;
}

export function WorkDetailActions({
  workId,
  title,
  authorName,
  publishYear,
  workType,
  prodi,
}: WorkActionsProps) {
  const { notify } = useToast();
  const [downloading, setDownloading] = useState(false);
  const [citationStyle, setCitationStyle] = useState<"APA" | "IEEE" | "MLA">("APA");
  const [copied, setCopied] = useState(false);

  const typeLabel = getWorkTypeLabel(workType);

  const citations = {
    APA: `${authorName}. (${publishYear}). ${title} [${typeLabel}, ${prodi || "Al Farabi Open Library"}]. Repositori Digital Al Farabi Open Library.`,
    IEEE: `${authorName}, "${title}," ${typeLabel}, ${prodi || "Al Farabi Open Library"}, ${publishYear}.`,
    MLA: `${authorName}. "${title}." ${typeLabel}, ${prodi || "Al Farabi Open Library"}, ${publishYear}.`,
  };

  async function handleOpenPdf() {
    setDownloading(true);
    try {
      const res = await recordWorkDownloadAction(workId);
      if (!res.ok || !res.data?.fileUrl) {
        notify(res.message, "error");
        return;
      }
      window.open(res.data.fileUrl, "_blank", "noopener,noreferrer");
    } catch {
      notify("Gagal membuka dokumen PDF.", "error");
    } finally {
      setDownloading(false);
    }
  }

  async function handleCopyCitation() {
    try {
      await navigator.clipboard.writeText(citations[citationStyle]);
      setCopied(true);
      notify(`Sitasi format ${citationStyle} berhasil disalin.`, "success");
      setTimeout(() => setCopied(false), 2000);
    } catch {
      notify("Gagal menyalin sitasi ke clipboard.", "error");
    }
  }

  return (
    <div className="space-y-4">
      <button
        type="button"
        disabled={downloading}
        onClick={handleOpenPdf}
        className="af-btn-primary w-full justify-center py-3 text-sm"
      >
        {downloading ? (
          <>
            <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
            Membuka Dokumen...
          </>
        ) : (
          <>
            <Download className="h-4 w-4" aria-hidden="true" />
            Baca / Unduh PDF Naskah
          </>
        )}
      </button>

      <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-4 space-y-2.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className="text-xs font-bold text-slate-800">Generator Sitasi Otomatis</p>
          <div className="flex gap-1">
            {(["APA", "IEEE", "MLA"] as const).map((style) => (
              <button
                key={style}
                type="button"
                onClick={() => setCitationStyle(style)}
                className={`rounded-lg px-2.5 py-1 text-[11px] font-bold transition-colors ${
                  citationStyle === style
                    ? "bg-brand-deep text-white"
                    : "bg-white text-slate-600 ring-1 ring-slate-200 hover:bg-slate-100"
                }`}
              >
                {style}
              </button>
            ))}
          </div>
        </div>

        <p className="rounded-lg border border-slate-200 bg-white p-3 text-xs leading-relaxed text-slate-700">
          {citations[citationStyle]}
        </p>

        <button
          type="button"
          onClick={handleCopyCitation}
          className="af-btn-secondary w-full justify-center py-2 text-xs"
        >
          {copied ? (
            <>
              <Check className="h-3.5 w-3.5 text-emerald-600" aria-hidden="true" />
              Sitasi Tersalin
            </>
          ) : (
            <>
              <Copy className="h-3.5 w-3.5" aria-hidden="true" />
              Salin Sitasi {citationStyle}
            </>
          )}
        </button>
      </div>
    </div>
  );
}

