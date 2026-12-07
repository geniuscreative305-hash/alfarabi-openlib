"use client";

import { Check, Copy, Download, Quote } from "lucide-react";
import { useState } from "react";
import { useToast } from "@/components/ui/ToastProvider";
import { getWorkTypeLabel } from "@/lib/work-labels";

interface WorkCitationCardProps {
  workId: string;
  workCode: string;
  title: string;
  authorName: string;
  publishYear: number;
  workType: string;
  prodi: string;
  keywords: string;
  abstract: string;
}

function triggerTextDownload(filename: string, content: string, mimeType: string) {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}

export function WorkCitationCard({
  workId,
  workCode,
  title,
  authorName,
  publishYear,
  workType,
  prodi,
  keywords,
  abstract,
}: WorkCitationCardProps) {
  const { notify } = useToast();
  const [style, setStyle] = useState<"APA" | "IEEE" | "MLA">("APA");
  const [copied, setCopied] = useState(false);

  const typeLabel = getWorkTypeLabel(workType);
  const institution = prodi ? `${prodi}, Al Farabi Open Library` : "Al Farabi Open Library";
  const canonicalUrl =
    typeof window !== "undefined"
      ? `${window.location.origin}/karya/${workId}`
      : `https://alfarabi-openlib.vercel.app/karya/${workId}`;

  const citations = {
    APA: `${authorName}. (${publishYear}). ${title} [${typeLabel}, ${institution}]. ${canonicalUrl}`,
    IEEE: `${authorName}, "${title}," ${typeLabel}, ${institution}, ${publishYear}. [Online]. Tersedia: ${canonicalUrl}`,
    MLA: `${authorName}. "${title}." ${typeLabel}, ${institution}, ${publishYear}, ${canonicalUrl}.`,
  };

  async function handleCopy() {
    try {
      await navigator.clipboard.writeText(citations[style]);
      setCopied(true);
      notify(`Sitasi format ${style} berhasil disalin.`, "success");
      setTimeout(() => setCopied(false), 2000);
    } catch {
      notify("Gagal menyalin sitasi.", "error");
    }
  }

  function handleDownloadRis() {
    const keywordLines = keywords
      .split(",")
      .map((k) => k.trim())
      .filter(Boolean)
      .map((k) => `KW  - ${k}`)
      .join("\r\n");

    const ris = [
      "TY  - THES",
      `TI  - ${title}`,
      `AU  - ${authorName}`,
      `PY  - ${publishYear}`,
      `PB  - ${institution}`,
      `M3  - ${typeLabel}`,
      `AB  - ${abstract.replace(/\r?\n/g, " ")}`,
      keywordLines,
      `UR  - ${canonicalUrl}`,
      `ID  - ${workCode}`,
      "ER  - ",
    ]
      .filter(Boolean)
      .join("\r\n");

    triggerTextDownload(`${workCode.toLowerCase()}.ris`, ris, "application/x-research-info-systems");
    notify("Berkas sitasi RIS (.ris) diunduh.", "success");
  }

  function handleDownloadBibtex() {
    const cleanKey = `${authorName.split(/\s+/)[0]?.toLowerCase().replace(/[^a-z0-9]/g, "") || "karya"}${publishYear}${workCode.replace(/[^a-zA-Z0-9]/g, "").slice(-4)}`;
    const esc = (v: string) => v.replace(/[{}]/g, "");

    const bib = [
      `@misc{${cleanKey},`,
      `  author       = {${esc(authorName)}},`,
      `  title        = {${esc(title)}},`,
      `  year         = {${publishYear}},`,
      `  howpublished = {${esc(typeLabel)}, ${esc(institution)}},`,
      `  note         = {Kode Repositori: ${workCode}},`,
      `  url          = {${canonicalUrl}}`,
      `}`,
    ].join("\n");

    triggerTextDownload(`${workCode.toLowerCase()}.bib`, bib, "application/x-bibtex");
    notify("Berkas sitasi BibTeX (.bib) diunduh.", "success");
  }

  return (
    <section className="af-card overflow-hidden">
      <div className="border-t-2 border-brand-deep p-5 sm:p-6 space-y-4">
        <div className="flex items-center gap-2">
          <Quote className="h-4 w-4 text-brand-deep" aria-hidden="true" />
          <h2 className="font-heading text-base font-extrabold text-slate-900">Cara Sitasi</h2>
        </div>

        <div className="max-w-xs space-y-1">
          <label htmlFor="citation-style-select" className="block text-xs font-semibold text-slate-600">
            Pilih gaya sitasi
          </label>
          <select
            id="citation-style-select"
            value={style}
            onChange={(e) => setStyle(e.target.value as "APA" | "IEEE" | "MLA")}
            className="af-input py-2 text-xs font-medium"
          >
            <option value="APA">APA 7th Edition</option>
            <option value="IEEE">IEEE Style</option>
            <option value="MLA">MLA 9th Edition</option>
          </select>
        </div>

        <div className="rounded-xl border border-slate-200 bg-slate-50/80 p-4 text-xs leading-relaxed text-slate-700 break-words">
          {citations[style]}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button type="button" onClick={handleCopy} className="af-btn-primary py-2 text-xs">
            {copied ? (
              <>
                <Check className="h-3.5 w-3.5" aria-hidden="true" />
                Sitasi Tersalin
              </>
            ) : (
              <>
                <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                Salin Sitasi
              </>
            )}
          </button>

          <button type="button" onClick={handleDownloadRis} className="af-btn-secondary py-2 text-xs">
            <Download className="h-3.5 w-3.5" aria-hidden="true" />
            Unduh RIS
          </button>

          <button
            type="button"
            onClick={handleDownloadBibtex}
            className="af-btn-secondary py-2 text-xs"
          >
            <Download className="h-3.5 w-3.5" aria-hidden="true" />
            Unduh BibTeX
          </button>
        </div>
      </div>
    </section>
  );
}

