"use client";

import { BookOpenCheck, Bot, GitCompareArrows, Loader2, Sparkles, X } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { compareWorksWithAiAction, generateWorkResumeAction } from "@/actions/work-ai";
import { useToast } from "@/components/ui/ToastProvider";
import type { WorkAiComparison, WorkAiResume } from "@/db/schema";
import { formatDateId } from "@/lib/format";
import { getWorkTypeLabel } from "@/lib/work-labels";

export interface ComparableWorkOption {
  id: string;
  workCode: string;
  title: string;
  authorName: string;
  publishYear: number;
  workType: string;
}

export interface ComparisonHistoryRow {
  id: string;
  targetWorkId: string;
  targetTitle: string;
  targetAuthor: string;
  targetYear: number;
  comparison: WorkAiComparison;
  createdAt: string;
}

interface WorkAiSectionProps {
  workId: string;
  workTitle: string;
  isLoggedIn: boolean;
  initialResume: WorkAiResume | null;
  comparableWorks: ComparableWorkOption[];
  initialComparisons: ComparisonHistoryRow[];
}

function providerBadgeLabel(mode: string): string {
  switch (mode) {
    case "GEMINI":
      return "Gemini AI";
    case "GATEWAY":
      return "Vercel AI Gateway";
    case "OPENAI":
      return "OpenAI";
    default:
      return "Analisis Terstruktur";
  }
}

export function WorkAiSection({
  workId,
  workTitle,
  isLoggedIn,
  initialResume,
  comparableWorks,
  initialComparisons,
}: WorkAiSectionProps) {
  const router = useRouter();
  const { notify } = useToast();

  const [resume, setResume] = useState<WorkAiResume | null>(initialResume);
  const [resumeLoading, setResumeLoading] = useState(false);

  const [comparisons, setComparisons] = useState<ComparisonHistoryRow[]>(initialComparisons);
  const [compareModalOpen, setCompareModalOpen] = useState(false);
  const [selectedTargetId, setSelectedTargetId] = useState(comparableWorks[0]?.id ?? "");
  const [compareLoading, setCompareLoading] = useState(false);

  async function handleGenerateResume() {
    setResumeLoading(true);
    try {
      const res = await generateWorkResumeAction(workId);
      notify(res.message, res.ok ? "success" : "error");
      if (res.ok && res.data) {
        setResume(res.data);
        router.refresh();
      }
    } catch {
      notify("Gagal membuat Resume AI.", "error");
    } finally {
      setResumeLoading(false);
    }
  }

  async function handleRunComparison(e: React.FormEvent) {
    e.preventDefault();
    if (!selectedTargetId) {
      notify("Pilih karya pembanding terlebih dahulu.", "error");
      return;
    }
    setCompareLoading(true);
    try {
      const res = await compareWorksWithAiAction(workId, selectedTargetId);
      notify(res.message, res.ok ? "success" : "error");
      if (res.ok && res.data) {
        const chosen = comparableWorks.find((w) => w.id === selectedTargetId);
        setComparisons((prev) => [
          {
            id: res.data!.id,
            targetWorkId: selectedTargetId,
            targetTitle: res.data!.targetTitle,
            targetAuthor: chosen?.authorName ?? "-",
            targetYear: chosen?.publishYear ?? new Date().getFullYear(),
            comparison: res.data!.comparison,
            createdAt: new Date().toISOString(),
          },
          ...prev,
        ]);
        setCompareModalOpen(false);
        router.refresh();
      }
    } catch {
      notify("Gagal menjalankan Komparasi AI.", "error");
    } finally {
      setCompareLoading(false);
    }
  }

  return (
    <div className="space-y-5">
      {/* Resume AI Card */}
      <section className="af-card overflow-hidden">
        <div className="border-t-2 border-brand-deep p-5 sm:p-6 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Sparkles className="h-4 w-4 text-brand-deep" aria-hidden="true" />
              <h2 className="font-heading text-base font-extrabold text-slate-900">Resume AI</h2>
            </div>
            {resume && (
              <span className="rounded-full bg-brand-soft px-2.5 py-0.5 text-[11px] font-bold text-brand-deep">
                {providerBadgeLabel(resume.providerMode)}
              </span>
            )}
          </div>

          {resume ? (
            <div className="space-y-3 text-xs leading-relaxed text-slate-700 sm:text-sm">
              <div className="rounded-xl bg-brand-soft/45 p-4 text-slate-800">
                <p className="font-semibold text-brand-deep">Ringkasan Utama</p>
                <p className="mt-1">{resume.summary}</p>
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div className="rounded-xl border border-slate-100 bg-slate-50/70 p-3.5">
                  <p className="text-[11px] font-bold uppercase tracking-wide text-slate-500">
                    Tujuan Kajian
                  </p>
                  <p className="mt-1 text-xs text-slate-700">{resume.objective}</p>
                </div>
                <div className="rounded-xl border border-slate-100 bg-slate-50/70 p-3.5">
                  <p className="text-[11px] font-bold uppercase tracking-wide text-slate-500">
                    Metodologi
                  </p>
                  <p className="mt-1 text-xs text-slate-700">{resume.methodology}</p>
                </div>
              </div>

              {resume.keyFindings.length > 0 && (
                <div className="rounded-xl border border-slate-100 bg-white p-3.5">
                  <p className="text-[11px] font-bold uppercase tracking-wide text-slate-500">
                    Poin Temuan Utama
                  </p>
                  <ul className="mt-1.5 list-disc space-y-1 pl-4 text-xs text-slate-700">
                    {resume.keyFindings.map((item, i) => (
                      <li key={i}>{item}</li>
                    ))}
                  </ul>
                </div>
              )}

              {resume.contribution && (
                <p className="text-xs text-slate-600">
                  <strong className="text-slate-800">Kontribusi Akademik:</strong>{" "}
                  {resume.contribution}
                </p>
              )}
            </div>
          ) : (
            <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-slate-200 bg-slate-50/60 px-4 py-7 text-center">
              <span className="flex h-12 w-12 items-center justify-center rounded-full bg-brand-soft text-brand-deep">
                <Bot className="h-6 w-6" aria-hidden="true" />
              </span>
              <h3 className="mt-3 font-heading text-sm font-bold text-slate-900">
                Resume AI Belum Tersedia
              </h3>
              <p className="mt-1 max-w-md text-xs text-slate-500">
                Karya ilmiah ini belum memiliki ringkasan AI. Buat resume terstruktur untuk memahami tujuan, metode, dan temuan utama secara cepat.
              </p>

              <div className="mt-4">
                {isLoggedIn ? (
                  <button
                    type="button"
                    disabled={resumeLoading}
                    onClick={() => void handleGenerateResume()}
                    className="af-btn-primary text-xs"
                  >
                    {resumeLoading ? (
                      <>
                        <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                        Menyusun Resume AI...
                      </>
                    ) : (
                      <>
                        <Sparkles className="h-4 w-4" aria-hidden="true" />
                        Buat Resume dengan AI
                      </>
                    )}
                  </button>
                ) : (
                  <Link
                    href={`/?auth=login&next=${encodeURIComponent(`/karya/${workId}`)}`}
                    className="af-btn-primary text-xs"
                  >
                    <Sparkles className="h-4 w-4" aria-hidden="true" />
                    Masuk untuk Membuat Resume AI
                  </Link>
                )}
              </div>
            </div>
          )}
        </div>
      </section>

      {/* Komparasi AI & History Card */}
      <section className="af-card overflow-hidden">
        <div className="border-t-2 border-brand p-5 sm:p-6 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <GitCompareArrows className="h-4 w-4 text-brand-deep" aria-hidden="true" />
              <h2 className="font-heading text-base font-extrabold text-slate-900">
                Riwayat Komparasi AI
              </h2>
            </div>

            {isLoggedIn && comparableWorks.length > 0 && (
              <button
                type="button"
                onClick={() => setCompareModalOpen(true)}
                className="af-btn-primary py-1.5 text-xs"
              >
                <GitCompareArrows className="h-3.5 w-3.5" aria-hidden="true" />
                Komparasi Literatur Baru
              </button>
            )}
          </div>

          {comparisons.length === 0 ? (
            <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-slate-200 bg-slate-50/60 px-4 py-7 text-center">
              <span className="flex h-12 w-12 items-center justify-center rounded-full bg-brand-soft text-brand-deep">
                <BookOpenCheck className="h-6 w-6" aria-hidden="true" />
              </span>
              <h3 className="mt-3 font-heading text-sm font-bold text-slate-900">
                Komparasi AI Belum Tersedia
              </h3>
              <p className="mt-1 max-w-md text-xs text-slate-500">
                Bandingkan karya ilmiah ini dengan literatur lain di repositori untuk melihat persamaan, perbedaan metode, dan peluang riset lanjutan.
              </p>

              <div className="mt-4">
                {!isLoggedIn ? (
                  <Link
                    href={`/?auth=login&next=${encodeURIComponent(`/karya/${workId}`)}`}
                    className="af-btn-primary text-xs"
                  >
                    <GitCompareArrows className="h-4 w-4" aria-hidden="true" />
                    Masuk untuk Komparasi AI
                  </Link>
                ) : comparableWorks.length === 0 ? (
                  <span className="rounded-lg bg-slate-100 px-3 py-1.5 text-xs font-medium text-slate-500">
                    Belum ada karya ilmiah pembanding lain di repositori.
                  </span>
                ) : (
                  <button
                    type="button"
                    onClick={() => setCompareModalOpen(true)}
                    className="af-btn-primary text-xs"
                  >
                    <GitCompareArrows className="h-4 w-4" aria-hidden="true" />
                    Komparasi dengan AI
                  </button>
                )}
              </div>
            </div>
          ) : (
            <div className="space-y-4">
              {comparisons.map((row) => (
                <article
                  key={row.id}
                  className="rounded-xl border border-slate-200 bg-white p-4 space-y-3"
                >
                  <div className="flex flex-wrap items-start justify-between gap-2 border-b border-slate-100 pb-2.5">
                    <div>
                      <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-400">
                        Dibandingkan dengan
                      </p>
                      <Link
                        href={`/karya/${row.targetWorkId}`}
                        className="font-heading text-sm font-bold text-brand-deep hover:underline"
                      >
                        {row.targetTitle}
                      </Link>
                      <p className="text-xs text-slate-500">
                        {row.targetAuthor} ({row.targetYear}) &middot; {formatDateId(row.createdAt)}
                      </p>
                    </div>
                    <span className="rounded-full bg-brand-soft px-2.5 py-0.5 text-[10px] font-bold text-brand-deep">
                      {providerBadgeLabel(row.comparison.providerMode)}
                    </span>
                  </div>

                  <p className="text-xs leading-relaxed text-slate-700">{row.comparison.overview}</p>

                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    <div className="rounded-lg bg-emerald-50/60 p-3">
                      <p className="text-[11px] font-bold text-emerald-800">Persamaan Utama</p>
                      <ul className="mt-1 list-disc space-y-1 pl-4 text-xs text-slate-700">
                        {row.comparison.similarities.map((s, i) => (
                          <li key={i}>{s}</li>
                        ))}
                      </ul>
                    </div>
                    <div className="rounded-lg bg-amber-50/60 p-3">
                      <p className="text-[11px] font-bold text-amber-800">Perbedaan Utama</p>
                      <ul className="mt-1 list-disc space-y-1 pl-4 text-xs text-slate-700">
                        {row.comparison.differences.map((d, i) => (
                          <li key={i}>{d}</li>
                        ))}
                      </ul>
                    </div>
                  </div>

                  <div className="space-y-1.5 text-xs text-slate-700">
                    <p>
                      <strong className="text-slate-900">Perbandingan Metodologi:</strong>{" "}
                      {row.comparison.methodologyComparison}
                    </p>
                    <p>
                      <strong className="text-slate-900">Peluang Riset Lanjutan:</strong>{" "}
                      {row.comparison.researchGap}
                    </p>
                  </div>
                </article>
              ))}
            </div>
          )}
        </div>
      </section>

      {/* Compare Picker Modal */}
      {compareModalOpen && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-[75] flex items-center justify-center bg-slate-950/60 p-4"
        >
          <div className="w-full max-w-lg overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl">
            <div className="flex items-center justify-between bg-brand-deep px-5 py-4 text-white">
              <h3 className="font-heading text-sm font-bold text-white">
                Pilih Literatur Pembanding (Komparasi AI)
              </h3>
              <button
                type="button"
                disabled={compareLoading}
                onClick={() => setCompareModalOpen(false)}
                className="rounded-lg p-1 text-white/80 hover:bg-white/15"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>

            <form onSubmit={handleRunComparison} className="space-y-4 p-5">
              <div className="rounded-xl bg-slate-50 p-3 text-xs">
                <p className="font-semibold text-slate-500">Karya Utama:</p>
                <p className="mt-0.5 font-bold text-slate-900">{workTitle}</p>
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  Pilih Karya Ilmiah Pembanding
                </label>
                <select
                  required
                  value={selectedTargetId}
                  onChange={(e) => setSelectedTargetId(e.target.value)}
                  className="af-input text-xs"
                >
                  {comparableWorks.map((cw) => (
                    <option key={cw.id} value={cw.id}>
                      [{getWorkTypeLabel(cw.workType)} {cw.publishYear}] {cw.title} ({cw.authorName})
                    </option>
                  ))}
                </select>
              </div>

              <div className="flex justify-end gap-2 border-t border-slate-100 pt-3">
                <button
                  type="button"
                  disabled={compareLoading}
                  onClick={() => setCompareModalOpen(false)}
                  className="af-btn-secondary text-xs"
                >
                  Batal
                </button>
                <button type="submit" disabled={compareLoading} className="af-btn-primary text-xs">
                  {compareLoading ? (
                    <>
                      <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                      Menganalisis...
                    </>
                  ) : (
                    <>
                      <GitCompareArrows className="h-3.5 w-3.5" aria-hidden="true" />
                      Jalankan Komparasi AI
                    </>
                  )}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

