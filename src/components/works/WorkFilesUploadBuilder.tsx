"use client";

import { upload } from "@vercel/blob/client";
import {
  CheckCircle2,
  ExternalLink,
  FileText,
  Loader2,
  Plus,
  Trash2,
  UploadCloud,
} from "lucide-react";
import { useRef, useState } from "react";
import { BLOB_UPLOAD_SCOPES, buildBlobPathname } from "@/lib/blob";
import {
  isThesisWorkType,
  WORK_FILE_PRESETS,
  type WorkFilePreset,
} from "@/lib/work-labels";

export interface WorkFileDraft {
  sectionCode: string;
  sectionLabel: string;
  fileName: string;
  fileUrl: string;
  sortOrder: number;
}

interface WorkFilesUploadBuilderProps {
  workType: string;
  files: WorkFileDraft[];
  onChange: (next: WorkFileDraft[]) => void;
}

export function WorkFilesUploadBuilder({
  workType,
  files,
  onChange,
}: WorkFilesUploadBuilderProps) {
  const thesisMode = isThesisWorkType(workType);
  const [uploadingKey, setUploadingKey] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [selectedPresetCode, setSelectedPresetCode] = useState<string>("10_BAB_2");
  const [customLabel, setCustomLabel] = useState("");
  const fileInputsRef = useRef<Record<string, HTMLInputElement | null>>({});

  const cfg = BLOB_UPLOAD_SCOPES["work-pdf"];

  // Ensure required thesis presets are always visible as slots when in thesis mode
  const requiredPresets = thesisMode
    ? WORK_FILE_PRESETS.filter((p) => p.requiredForThesis)
    : [];

  const fileMap = new Map(files.map((f) => [f.sectionCode, f]));

  // Active optional/custom rows (anything already added or non-required)
  const extraRows = files.filter(
    (f) => !requiredPresets.some((req) => req.code === f.sectionCode)
  );

  // Available optional presets not yet added
  const availableOptionalPresets = WORK_FILE_PRESETS.filter(
    (p) =>
      (!thesisMode || !p.requiredForThesis) &&
      !files.some((f) => f.sectionCode === p.code)
  );

  async function uploadPdfForSlot(
    slot: { sectionCode: string; sectionLabel: string; defaultFileName: string; sortOrder: number },
    file: File
  ) {
    setErrorMsg(null);
    if (file.size > cfg.maxBytes) {
      setErrorMsg(`Ukuran berkas terlalu besar. Maksimal ${cfg.maxLabel}.`);
      return;
    }
    if (file.type && file.type !== "application/pdf" && !file.name.toLowerCase().endsWith(".pdf")) {
      setErrorMsg("Format berkas harus berupa dokumen PDF (.pdf).");
      return;
    }

    setUploadingKey(slot.sectionCode);
    try {
      const pathname = buildBlobPathname("work-pdf", file.name);
      const blob = await upload(pathname, file, {
        access: "public",
        handleUploadUrl: "/api/blob/upload",
        clientPayload: JSON.stringify({ scope: "work-pdf" }),
      });

      const nextEntry: WorkFileDraft = {
        sectionCode: slot.sectionCode,
        sectionLabel: slot.sectionLabel,
        fileName: file.name || slot.defaultFileName,
        fileUrl: blob.url,
        sortOrder: slot.sortOrder,
      };

      const exists = files.some((f) => f.sectionCode === slot.sectionCode);
      const nextList = exists
        ? files.map((f) => (f.sectionCode === slot.sectionCode ? nextEntry : f))
        : [...files, nextEntry];

      nextList.sort((a, b) => a.sortOrder - b.sortOrder);
      onChange(nextList);
    } catch (err) {
      setErrorMsg(
        err instanceof Error
          ? err.message
          : "Gagal mengunggah berkas PDF ke Vercel Blob. Coba lagi."
      );
    } finally {
      setUploadingKey(null);
      const inputEl = fileInputsRef.current[slot.sectionCode];
      if (inputEl) inputEl.value = "";
    }
  }

  function removeFile(sectionCode: string) {
    onChange(files.filter((f) => f.sectionCode !== sectionCode));
  }

  function addPresetSlot(preset: WorkFilePreset) {
    if (files.some((f) => f.sectionCode === preset.code)) return;
    const nextList: WorkFileDraft[] = [
      ...files,
      {
        sectionCode: preset.code,
        sectionLabel: preset.label,
        fileName: preset.defaultFileName,
        fileUrl: "",
        sortOrder: preset.order,
      },
    ].sort((a, b) => a.sortOrder - b.sortOrder);
    onChange(nextList);
  }

  function addCustomSlot() {
    const clean = customLabel.trim();
    if (!clean) return;
    const code = `CUSTOM_${Date.now()}`;
    const nextOrder = Math.max(18, ...files.map((f) => f.sortOrder + 1));
    onChange([
      ...files,
      {
        sectionCode: code,
        sectionLabel: clean,
        fileName: `${clean.toLowerCase().replace(/[^a-z0-9]+/g, "_")}.pdf`,
        fileUrl: "",
        sortOrder: nextOrder,
      },
    ]);
    setCustomLabel("");
  }

  function renderSlotRow(slot: {
    sectionCode: string;
    sectionLabel: string;
    defaultFileName: string;
    sortOrder: number;
    required?: boolean;
    removable?: boolean;
  }) {
    const uploaded = fileMap.get(slot.sectionCode);
    const hasUrl = Boolean(uploaded?.fileUrl);
    const isUploading = uploadingKey === slot.sectionCode;

    return (
      <div
        key={slot.sectionCode}
        className={`rounded-xl border p-3 transition-colors ${
          hasUrl
            ? "border-emerald-200 bg-emerald-50/40"
            : slot.required
              ? "border-amber-200 bg-amber-50/30"
              : "border-slate-200 bg-slate-50/50"
        }`}
      >
        <input
          ref={(el) => {
            fileInputsRef.current[slot.sectionCode] = el;
          }}
          type="file"
          accept="application/pdf,.pdf"
          disabled={isUploading}
          onChange={(e) => {
            const file = e.target.files?.[0];
            if (file) void uploadPdfForSlot(slot, file);
          }}
          className="hidden"
        />

        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-1.5">
              {hasUrl ? (
                <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" aria-hidden="true" />
              ) : (
                <FileText className="h-4 w-4 shrink-0 text-slate-400" aria-hidden="true" />
              )}
              <span className="text-xs font-bold text-slate-800">{slot.sectionLabel}</span>
              {slot.required && (
                <span className="rounded bg-rose-100 px-1.5 py-0.5 text-[10px] font-bold text-rose-700">
                  Wajib
                </span>
              )}
            </div>

            {hasUrl && uploaded ? (
              <div className="mt-1 flex items-center gap-2 pl-5 text-[11px] text-emerald-800">
                <span className="truncate font-mono">{uploaded.fileName}</span>
                <a
                  href={uploaded.fileUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-0.5 font-semibold text-brand-deep hover:underline"
                >
                  Lihat <ExternalLink className="h-3 w-3" aria-hidden="true" />
                </a>
              </div>
            ) : (
              <p className="mt-0.5 pl-5 text-[11px] text-slate-500">
                Belum ada file PDF ({slot.defaultFileName}, maks. {cfg.maxLabel})
              </p>
            )}
          </div>

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              disabled={isUploading}
              onClick={() => fileInputsRef.current[slot.sectionCode]?.click()}
              className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-semibold transition-colors disabled:opacity-60 ${
                hasUrl
                  ? "border border-slate-200 bg-white text-slate-700 hover:border-brand hover:text-brand-deep"
                  : "bg-brand-deep text-white hover:bg-brand-deep-hover"
              }`}
            >
              {isUploading ? (
                <>
                  <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                  Mengunggah...
                </>
              ) : (
                <>
                  <UploadCloud className="h-3.5 w-3.5" aria-hidden="true" />
                  {hasUrl ? "Ganti PDF" : "Unggah PDF"}
                </>
              )}
            </button>

            {(slot.removable || hasUrl) && (
              <button
                type="button"
                disabled={isUploading}
                onClick={() => removeFile(slot.sectionCode)}
                aria-label={`Hapus ${slot.sectionLabel}`}
                className="rounded-lg border border-rose-200 bg-white p-1.5 text-rose-600 hover:bg-rose-50"
              >
                <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            )}
          </div>
        </div>
      </div>
    );
  }

  const uploadedCount = files.filter((f) => Boolean(f.fileUrl)).length;

  return (
    <div className="space-y-3 rounded-2xl border border-slate-200 bg-white p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <p className="text-xs font-bold text-slate-900">
            Daftar Berkas Digital Per Bagian (PDF)
          </p>
          <p className="text-[11px] text-slate-500">
            {thesisMode
              ? "Untuk Skripsi/Tesis/Disertasi/Tugas Akhir, wajib mengisi 4 bagian bertanda Wajib, lalu tambahkan BAB II-V, Daftar Pustaka, atau Lampiran."
              : "Unggah minimal 1 berkas PDF (misalnya Cover dan Naskah Utama atau bagian bab)."}
          </p>
        </div>
        <span className="rounded-full bg-brand-soft px-2.5 py-1 font-mono text-[11px] font-bold text-brand-deep">
          {uploadedCount} berkas terunggah
        </span>
      </div>

      {/* Required Thesis Sections */}
      {requiredPresets.length > 0 && (
        <div className="space-y-2">
          {requiredPresets.map((preset) =>
            renderSlotRow({
              sectionCode: preset.code,
              sectionLabel: preset.label,
              defaultFileName: preset.defaultFileName,
              sortOrder: preset.order,
              required: true,
              removable: false,
            })
          )}
        </div>
      )}

      {/* Optional / Added Sections */}
      {extraRows.length > 0 && (
        <div className="space-y-2">
          {extraRows.map((row) =>
            renderSlotRow({
              sectionCode: row.sectionCode,
              sectionLabel: row.sectionLabel,
              defaultFileName: row.fileName,
              sortOrder: row.sortOrder,
              required: false,
              removable: true,
            })
          )}
        </div>
      )}

      {/* Add Additional Standard Section */}
      {availableOptionalPresets.length > 0 && (
        <div className="flex flex-wrap items-center gap-2 border-t border-slate-100 pt-3">
          <select
            value={
              availableOptionalPresets.some((p) => p.code === selectedPresetCode)
                ? selectedPresetCode
                : availableOptionalPresets[0].code
            }
            onChange={(e) => setSelectedPresetCode(e.target.value)}
            className="af-input flex-1 py-2 text-xs"
          >
            {availableOptionalPresets.map((p) => (
              <option key={p.code} value={p.code}>
                {p.label}
              </option>
            ))}
          </select>
          <button
            type="button"
            onClick={() => {
              const target =
                availableOptionalPresets.find((p) => p.code === selectedPresetCode) ??
                availableOptionalPresets[0];
              if (target) addPresetSlot(target);
            }}
            className="af-btn-secondary py-2 text-xs"
          >
            <Plus className="h-3.5 w-3.5" aria-hidden="true" />
            Tambah Bagian
          </button>
        </div>
      )}

      {/* Add Custom Section */}
      <div className="flex flex-wrap items-center gap-2">
        <input
          type="text"
          value={customLabel}
          onChange={(e) => setCustomLabel(e.target.value)}
          placeholder="Atau ketik bagian kustom (mis. 18. Similarity Check / Jurnal)"
          className="af-input flex-1 py-2 text-xs"
        />
        <button
          type="button"
          disabled={!customLabel.trim()}
          onClick={addCustomSlot}
          className="af-btn-secondary py-2 text-xs disabled:opacity-50"
        >
          <Plus className="h-3.5 w-3.5" aria-hidden="true" />
          Bagian Kustom
        </button>
      </div>

      {errorMsg && (
        <p role="alert" className="text-xs font-medium text-rose-600">
          {errorMsg}
        </p>
      )}
    </div>
  );
}

