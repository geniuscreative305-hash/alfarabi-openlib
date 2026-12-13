"use client";

import { BookOpenText, CloudDownload, FileText, Loader2, Lock } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { downloadWorkFileAction } from "@/actions/works";
import { useToast } from "@/components/ui/ToastProvider";
import { canUseFlipbookForWork } from "@/lib/reader-policy";

export interface PublicWorkFileItem {
  id: string | null;
  sectionLabel: string;
  fileName: string;
  downloadCount: number;
}

interface WorkDigitalFilesCardProps {
  workId: string;
  workType: string;
  isLoggedIn: boolean;
  files: PublicWorkFileItem[];
}

export function WorkDigitalFilesCard({
  workId,
  workType,
  isLoggedIn,
  files,
}: WorkDigitalFilesCardProps) {
  const { notify } = useToast();
  const supportsFlipbook = canUseFlipbookForWork(workType);
  const [downloadingKey, setDownloadingKey] = useState<string | null>(null);
  const [counts, setCounts] = useState<Record<string, number>>(() => {
    const map: Record<string, number> = {};
    files.forEach((f, idx) => {
      map[f.id ?? `legacy-${idx}`] = f.downloadCount;
    });
    return map;
  });

  async function handleDownload(item: PublicWorkFileItem, key: string) {
    setDownloadingKey(key);
    try {
      const res = await downloadWorkFileAction(workId, item.id);
      if (!res.ok || !res.data?.fileUrl) {
        notify(res.message, "error");
        return;
      }
      setCounts((prev) => ({ ...prev, [key]: (prev[key] ?? 0) + 1 }));
      window.open(res.data.fileUrl, "_blank", "noopener,noreferrer");
    } catch {
      notify("Gagal membuka berkas digital.", "error");
    } finally {
      setDownloadingKey(null);
    }
  }

  return (
    <div className="af-card p-5 space-y-4">
      <div className="flex items-center justify-between border-b border-slate-100 pb-3">
        <div className="flex items-center gap-2">
          <CloudDownload className="h-4 w-4 text-brand-deep" aria-hidden="true" />
          <h2 className="font-heading text-sm font-extrabold text-slate-900">File Digital</h2>
        </div>
        <span className="rounded-full bg-brand-soft px-2 py-0.5 font-mono text-[11px] font-bold text-brand-deep">
          {files.length} berkas
        </span>
      </div>

      {!isLoggedIn && (
        <div className="flex items-start gap-2 rounded-xl border border-brand/25 bg-brand-soft/60 p-3 text-xs text-slate-700">
          <Lock className="mt-0.5 h-3.5 w-3.5 shrink-0 text-brand-deep" aria-hidden="true" />
          <p>
            Berkas karya ilmiah hanya dapat diunduh oleh anggota yang telah masuk.{" "}
            <Link
              href={`/?auth=login&next=${encodeURIComponent(`/karya/${workId}`)}`}
              className="font-bold text-brand-deep hover:underline"
            >
              Masuk sekarang
            </Link>
            .
          </p>
        </div>
      )}

      {isLoggedIn && supportsFlipbook && (
        <Link
          href={`/karya/${workId}/read`}
          className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-emerald-600 px-3.5 py-2.5 text-xs font-bold text-white transition-colors hover:bg-emerald-700"
        >
          <BookOpenText className="h-4 w-4" aria-hidden="true" />
          Baca Interaktif (Flipbook)
        </Link>
      )}

      <ul className="divide-y divide-slate-100">
        {files.map((item, idx) => {
          const key = item.id ?? `legacy-${idx}`;
          const dlCount = counts[key] ?? item.downloadCount;
          const isBusy = downloadingKey === key;

          return (
            <li key={key} className="py-3 first:pt-0 last:pb-0">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div className="min-w-0 flex-1">
                  {isLoggedIn ? (
                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={() => void handleDownload(item, key)}
                      className="group flex items-start gap-1.5 text-left text-xs font-semibold leading-snug text-brand-deep hover:underline disabled:opacity-60"
                    >
                      {isBusy ? (
                        <Loader2
                          className="mt-0.5 h-3.5 w-3.5 shrink-0 animate-spin"
                          aria-hidden="true"
                        />
                      ) : (
                        <FileText
                          className="mt-0.5 h-3.5 w-3.5 shrink-0 text-brand"
                          aria-hidden="true"
                        />
                      )}
                      <span>
                        {item.sectionLabel}{" "}
                        <span className="font-mono font-normal text-slate-500">
                          ({item.fileName})
                        </span>
                      </span>
                    </button>
                  ) : (
                    <div className="flex items-start gap-1.5 text-xs font-medium leading-snug text-slate-700">
                      <FileText
                        className="mt-0.5 h-3.5 w-3.5 shrink-0 text-slate-400"
                        aria-hidden="true"
                      />
                      <span>
                        {item.sectionLabel}{" "}
                        <span className="font-mono text-slate-400">({item.fileName})</span>
                      </span>
                    </div>
                  )}

                  {dlCount > 0 && (
                    <p className="mt-1 pl-5 text-[11px] italic text-slate-400">
                      diunduh {dlCount} kali
                    </p>
                  )}
                </div>

                {!isLoggedIn && (
                  <Link
                    href={`/?auth=login&next=${encodeURIComponent(`/karya/${workId}`)}`}
                    className="inline-flex shrink-0 items-center gap-1 rounded-md border border-slate-200 bg-slate-50 px-2 py-0.5 text-[11px] font-semibold text-slate-600 transition-colors hover:border-brand hover:bg-brand-soft hover:text-brand-deep"
                  >
                    Perlu Login
                  </Link>
                )}
              </div>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

