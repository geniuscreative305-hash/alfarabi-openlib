"use client";

import {
  Archive,
  CheckCircle2,
  ExternalLink,
  FileText,
  MessageSquareWarning,
  Pencil,
  Plus,
  Search,
  X,
  XCircle,
} from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import {
  adminArchiveWorkAction,
  adminModerateWorkAction,
  adminSaveAcademicWorkAction,
} from "@/actions/works";
import { BlobUploadField } from "@/components/ui/BlobUploadField";
import { ConfirmModal } from "@/components/ui/ConfirmModal";
import { useToast } from "@/components/ui/ToastProvider";
import {
  WorkFilesUploadBuilder,
  type WorkFileDraft,
} from "@/components/works/WorkFilesUploadBuilder";
import { formatDateId } from "@/lib/format";
import {
  getWorkStatusBadgeClass,
  getWorkStatusLabel,
  getWorkTypeLabel,
  PRODI_OPTIONS,
  WORK_TYPE_LABELS,
} from "@/lib/work-labels";

export interface AdminWorkRow {
  id: string;
  workCode: string;
  authorName: string;
  authorNim: string | null;
  prodi: string;
  semester: string;
  workType:
    | "SKRIPSI"
    | "TESIS"
    | "DISERTASI"
    | "TUGAS_AKHIR"
    | "MAKALAH"
    | "ARTIKEL_JURNAL"
    | "PROSIDING"
    | "MODUL"
    | "LAINNYA";
  title: string;
  abstract: string;
  keywords: string;
  advisor: string;
  publishYear: number;
  fileUrl: string;
  files: WorkFileDraft[];
  coverUrl: string | null;
  status: "PENDING" | "REVISION" | "APPROVED" | "REJECTED";
  reviewerNote: string;
  viewCount: number;
  downloadCount: number;
  createdAt: string;
  submitterCode: string;
}

const EMPTY_FORM = {
  authorName: "",
  authorNim: "",
  prodi: "PIAUD",
  semester: "",
  workType: "SKRIPSI" as AdminWorkRow["workType"],
  title: "",
  abstract: "",
  keywords: "",
  advisor: "",
  publishYear: new Date().getFullYear(),
  files: [] as WorkFileDraft[],
  coverUrl: "",
  status: "APPROVED" as AdminWorkRow["status"],
  reviewerNote: "",
};

export function WorksManager({ works }: { works: AdminWorkRow[] }) {
  const router = useRouter();
  const { notify } = useToast();

  const [statusFilter, setStatusFilter] = useState<"ALL" | AdminWorkRow["status"]>("ALL");
  const [search, setSearch] = useState("");
  const [busy, setBusy] = useState(false);

  // Create / Edit modal
  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState(EMPTY_FORM);

  // Moderation modal (REVISION / REJECTED)
  const [modTarget, setModTarget] = useState<{
    work: AdminWorkRow;
    targetStatus: "REVISION" | "REJECTED";
  } | null>(null);
  const [modNote, setModNote] = useState("");

  // Archive confirm
  const [archiveTarget, setArchiveTarget] = useState<AdminWorkRow | null>(null);

  const counts = {
    ALL: works.length,
    PENDING: works.filter((w) => w.status === "PENDING").length,
    REVISION: works.filter((w) => w.status === "REVISION").length,
    APPROVED: works.filter((w) => w.status === "APPROVED").length,
    REJECTED: works.filter((w) => w.status === "REJECTED").length,
  };

  const filtered = works.filter((w) => {
    if (statusFilter !== "ALL" && w.status !== statusFilter) return false;
    if (!search.trim()) return true;
    const q = search.toLowerCase();
    return (
      w.title.toLowerCase().includes(q) ||
      w.authorName.toLowerCase().includes(q) ||
      (w.authorNim ?? "").toLowerCase().includes(q) ||
      w.workCode.toLowerCase().includes(q) ||
      w.prodi.toLowerCase().includes(q)
    );
  });

  function openCreate() {
    setEditingId(null);
    setForm(EMPTY_FORM);
    setModalOpen(true);
  }

  function openEdit(w: AdminWorkRow) {
    setEditingId(w.id);
    setForm({
      authorName: w.authorName,
      authorNim: w.authorNim ?? "",
      prodi: w.prodi || "PIAUD",
      semester: w.semester || "",
      workType: w.workType,
      title: w.title,
      abstract: w.abstract,
      keywords: w.keywords,
      advisor: w.advisor,
      publishYear: w.publishYear,
      files: w.files,
      coverUrl: w.coverUrl ?? "",
      status: w.status,
      reviewerNote: w.reviewerNote,
    });
    setModalOpen(true);
  }

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    const validFiles = form.files.filter((f) => Boolean(f.fileUrl.trim()));
    if (validFiles.length === 0) {
      notify("Unggah minimal 1 berkas PDF karya terlebih dahulu.", "error");
      return;
    }
    setBusy(true);
    try {
      const res = await adminSaveAcademicWorkAction({
        id: editingId ?? undefined,
        ...form,
        publishYear: Number(form.publishYear),
        files: validFiles,
        coverUrl: form.coverUrl || null,
      });
      notify(res.message, res.ok ? "success" : "error");
      if (res.ok) {
        setModalOpen(false);
        router.refresh();
      }
    } catch {
      notify("Gagal menyimpan karya ilmiah.", "error");
    } finally {
      setBusy(false);
    }
  }

  async function handleQuickApprove(w: AdminWorkRow) {
    setBusy(true);
    try {
      const res = await adminModerateWorkAction({
        workId: w.id,
        status: "APPROVED",
        reviewerNote: "",
      });
      notify(res.message, res.ok ? "success" : "error");
      if (res.ok) router.refresh();
    } catch {
      notify("Gagal menyetujui karya.", "error");
    } finally {
      setBusy(false);
    }
  }

  async function handleModerationSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!modTarget) return;
    setBusy(true);
    try {
      const res = await adminModerateWorkAction({
        workId: modTarget.work.id,
        status: modTarget.targetStatus,
        reviewerNote: modNote,
      });
      notify(res.message, res.ok ? "success" : "error");
      if (res.ok) {
        setModTarget(null);
        setModNote("");
        router.refresh();
      }
    } catch {
      notify("Gagal memperbarui moderasi karya.", "error");
    } finally {
      setBusy(false);
    }
  }

  async function confirmArchive() {
    if (!archiveTarget) return;
    setBusy(true);
    try {
      const res = await adminArchiveWorkAction(archiveTarget.id);
      notify(res.message, res.ok ? "success" : "error");
      if (res.ok) {
        setArchiveTarget(null);
        router.refresh();
      }
    } catch {
      notify("Gagal mengarsipkan karya.", "error");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap gap-1.5">
          {(
            [
              { key: "ALL", label: `Semua (${counts.ALL})` },
              { key: "PENDING", label: `Menunggu (${counts.PENDING})` },
              { key: "REVISION", label: `Revisi (${counts.REVISION})` },
              { key: "APPROVED", label: `Disetujui (${counts.APPROVED})` },
              { key: "REJECTED", label: `Ditolak (${counts.REJECTED})` },
            ] as const
          ).map((item) => (
            <button
              key={item.key}
              type="button"
              onClick={() => setStatusFilter(item.key)}
              className={`rounded-xl px-3.5 py-2 text-xs font-semibold transition-colors ${
                statusFilter === item.key
                  ? "bg-brand-deep text-white"
                  : "border border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>

        <button type="button" onClick={openCreate} className="af-btn-primary text-xs sm:text-sm">
          <Plus className="h-4 w-4" aria-hidden="true" />
          Unggah Karya Baru
        </button>
      </div>

      <div className="relative max-w-md">
        <Search
          className="pointer-events-none absolute left-3.5 top-3 h-4 w-4 text-slate-400"
          aria-hidden="true"
        />
        <input
          type="search"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Cari judul, penulis, NIM, kode karya, prodi..."
          className="af-input pl-10"
        />
      </div>

      {filtered.length === 0 ? (
        <div className="af-card p-8 text-center text-sm text-slate-500">
          Tidak ada karya ilmiah pada kategori ini.
        </div>
      ) : (
        <div className="space-y-3">
          {filtered.map((w) => (
            <div key={w.id} className="af-card p-4 sm:p-5">
              <div className="flex flex-wrap items-start justify-between gap-4">
                <div className="min-w-0 flex-1 space-y-1.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-mono text-xs font-bold text-slate-500">{w.workCode}</span>
                    <span className="rounded-md bg-brand-soft px-2 py-0.5 text-[11px] font-bold text-brand-deep">
                      {getWorkTypeLabel(w.workType)}
                    </span>
                    <span
                      className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold ${getWorkStatusBadgeClass(
                        w.status
                      )}`}
                    >
                      {getWorkStatusLabel(w.status)}
                    </span>
                    <span className="font-mono text-[11px] text-slate-400">
                      {formatDateId(w.createdAt)}
                    </span>
                  </div>

                  <h2 className="font-heading text-sm font-bold text-slate-900 sm:text-base">
                    {w.title}
                  </h2>

                  <p className="text-xs text-slate-600">
                    Penulis: <strong className="text-slate-800">{w.authorName}</strong>
                    {w.authorNim ? ` (NIM ${w.authorNim})` : ""} &middot; {w.prodi || "-"}
                    {w.semester ? ` · ${w.semester}` : ""} &middot; Tahun {w.publishYear} &middot;{" "}
                    <span className="font-mono font-semibold text-brand-deep">
                      {w.files.length} berkas
                    </span>
                  </p>

                  {w.advisor && (
                    <p className="text-xs text-slate-500">Pembimbing: {w.advisor}</p>
                  )}

                  <p className="line-clamp-2 text-xs text-slate-600">{w.abstract}</p>

                  {w.reviewerNote && (
                    <p className="rounded-lg bg-amber-50 px-3 py-1.5 text-xs text-amber-900">
                      <strong>Catatan kurasi:</strong> {w.reviewerNote}
                    </p>
                  )}
                </div>

                <div className="flex flex-wrap items-center gap-1.5">
                  <a
                    href={w.fileUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-semibold text-slate-700 hover:border-brand hover:text-brand-deep"
                  >
                    <FileText className="h-3.5 w-3.5" aria-hidden="true" />
                    Buka PDF
                  </a>

                  {w.status === "APPROVED" && (
                    <Link
                      href={`/karya/${w.id}`}
                      target="_blank"
                      className="inline-flex items-center gap-1 rounded-lg border border-emerald-200 bg-emerald-50 px-2.5 py-1.5 text-xs font-semibold text-emerald-700 hover:bg-emerald-100"
                    >
                      Publik
                      <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                    </Link>
                  )}

                  {w.status !== "APPROVED" && (
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => void handleQuickApprove(w)}
                      className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 px-2.5 py-1.5 text-xs font-semibold text-white hover:bg-emerald-700 disabled:opacity-60"
                    >
                      <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                      Setujui
                    </button>
                  )}

                  {w.status !== "REVISION" && (
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => {
                        setModTarget({ work: w, targetStatus: "REVISION" });
                        setModNote(w.reviewerNote || "");
                      }}
                      className="inline-flex items-center gap-1 rounded-lg border border-sky-200 bg-sky-50 px-2.5 py-1.5 text-xs font-semibold text-sky-700 hover:bg-sky-100"
                    >
                      <MessageSquareWarning className="h-3.5 w-3.5" aria-hidden="true" />
                      Revisi
                    </button>
                  )}

                  {w.status !== "REJECTED" && (
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => {
                        setModTarget({ work: w, targetStatus: "REJECTED" });
                        setModNote(w.reviewerNote || "");
                      }}
                      className="inline-flex items-center gap-1 rounded-lg border border-rose-200 bg-rose-50 px-2.5 py-1.5 text-xs font-semibold text-rose-700 hover:bg-rose-100"
                    >
                      <XCircle className="h-3.5 w-3.5" aria-hidden="true" />
                      Tolak
                    </button>
                  )}

                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => openEdit(w)}
                    aria-label={`Edit ${w.title}`}
                    className="rounded-lg border border-slate-200 p-1.5 text-slate-600 hover:border-brand hover:text-brand-deep"
                  >
                    <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>

                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => setArchiveTarget(w)}
                    aria-label={`Arsipkan ${w.title}`}
                    className="rounded-lg border border-rose-200 p-1.5 text-rose-600 hover:bg-rose-50"
                  >
                    <Archive className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Create / Edit Modal */}
      {modalOpen && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-[70] flex items-end justify-center bg-slate-950/60 p-0 sm:items-center sm:p-4"
        >
          <div className="flex max-h-[88dvh] w-full max-w-2xl flex-col overflow-hidden rounded-t-2xl border border-slate-200 bg-white shadow-2xl sm:rounded-2xl">
            <div className="flex items-center justify-between bg-brand-deep px-5 py-3.5 text-white">
              <h2 className="font-heading text-base font-bold text-white">
                {editingId ? "Edit Karya Ilmiah" : "Unggah Karya Ilmiah Baru (Admin/Staf)"}
              </h2>
              <button
                type="button"
                disabled={busy}
                onClick={() => setModalOpen(false)}
                aria-label="Tutup form karya ilmiah"
                className="inline-flex min-h-[44px] min-w-[44px] touch-manipulation items-center justify-center rounded-xl text-white/80 hover:bg-white/15"
              >
                <X className="h-5 w-5" aria-hidden="true" />
              </button>
            </div>

            <form
              onSubmit={handleSave}
              className="flex-1 space-y-4 overflow-y-auto overscroll-contain p-5 pb-[calc(1.5rem+env(safe-area-inset-bottom))]"
            >
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div className="sm:col-span-2">
                  <label className="mb-1 block text-xs font-semibold text-slate-700">
                    Judul Karya <span className="text-rose-600">*</span>
                  </label>
                  <input
                    type="text"
                    required
                    minLength={5}
                    value={form.title}
                    onChange={(e) => setForm({ ...form, title: e.target.value })}
                    className="af-input"
                  />
                </div>

                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">
                    Nama Penulis <span className="text-rose-600">*</span>
                  </label>
                  <input
                    type="text"
                    required
                    value={form.authorName}
                    onChange={(e) => setForm({ ...form, authorName: e.target.value })}
                    className="af-input"
                  />
                </div>

                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">
                    NIM Penulis (Opsional)
                  </label>
                  <input
                    type="text"
                    value={form.authorNim}
                    onChange={(e) => setForm({ ...form, authorNim: e.target.value })}
                    className="af-input font-mono"
                  />
                </div>

                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">
                    Jenis Karya
                  </label>
                  <select
                    value={form.workType}
                    onChange={(e) =>
                      setForm({ ...form, workType: e.target.value as AdminWorkRow["workType"] })
                    }
                    className="af-input"
                  >
                    {Object.entries(WORK_TYPE_LABELS).map(([k, v]) => (
                      <option key={k} value={k}>
                        {v}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">
                    Status Publikasi
                  </label>
                  <select
                    value={form.status}
                    onChange={(e) =>
                      setForm({ ...form, status: e.target.value as AdminWorkRow["status"] })
                    }
                    className="af-input"
                  >
                    <option value="APPROVED">Disetujui &amp; Terbit</option>
                    <option value="PENDING">Menunggu Kurasi</option>
                    <option value="REVISION">Perlu Revisi</option>
                    <option value="REJECTED">Ditolak</option>
                  </select>
                </div>

                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">
                    Program Studi <span className="text-rose-600">*</span>
                  </label>
                  <select
                    required
                    value={form.prodi}
                    onChange={(e) => setForm({ ...form, prodi: e.target.value })}
                    className="af-input"
                  >
                    {PRODI_OPTIONS.map((p) => (
                      <option key={p} value={p}>
                        {p}
                      </option>
                    ))}
                    {form.prodi &&
                      !(PRODI_OPTIONS as readonly string[]).includes(form.prodi) && (
                        <option value={form.prodi}>{form.prodi}</option>
                      )}
                  </select>
                </div>

                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">
                    Tahun Terbit <span className="text-rose-600">*</span>
                  </label>
                  <input
                    type="number"
                    required
                    min={2000}
                    max={2030}
                    value={form.publishYear}
                    onChange={(e) => setForm({ ...form, publishYear: Number(e.target.value) })}
                    className="af-input font-mono"
                  />
                </div>

                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">
                    Pembimbing (Opsional)
                  </label>
                  <input
                    type="text"
                    value={form.advisor}
                    onChange={(e) => setForm({ ...form, advisor: e.target.value })}
                    className="af-input"
                  />
                </div>

                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">
                    Kata Kunci
                  </label>
                  <input
                    type="text"
                    value={form.keywords}
                    onChange={(e) => setForm({ ...form, keywords: e.target.value })}
                    placeholder="pisahkan dengan koma"
                    className="af-input"
                  />
                </div>

                <div className="sm:col-span-2">
                  <label className="mb-1 block text-xs font-semibold text-slate-700">
                    Abstrak <span className="text-rose-600">*</span>
                  </label>
                  <textarea
                    rows={4}
                    required
                    minLength={30}
                    value={form.abstract}
                    onChange={(e) => setForm({ ...form, abstract: e.target.value })}
                    className="af-input"
                  />
                </div>

                <div className="sm:col-span-2">
                  <WorkFilesUploadBuilder
                    workType={form.workType}
                    files={form.files}
                    onChange={(nextFiles) => setForm({ ...form, files: nextFiles })}
                  />
                </div>

                <div className="sm:col-span-2">
                  <BlobUploadField
                    scope="work-cover"
                    label="Sampul Karya (Opsional)"
                    helperText="Unggah gambar sampul PNG/JPG/WebP (maks. 5 MB)"
                    value={form.coverUrl}
                    onChange={(url) => setForm({ ...form, coverUrl: url })}
                  />
                </div>

                <div className="sm:col-span-2">
                  <label className="mb-1 block text-xs font-semibold text-slate-700">
                    Catatan Kurator (Opsional)
                  </label>
                  <textarea
                    rows={2}
                    value={form.reviewerNote}
                    onChange={(e) => setForm({ ...form, reviewerNote: e.target.value })}
                    className="af-input"
                  />
                </div>
              </div>

              <div className="flex justify-end gap-2 border-t border-slate-100 pt-4">
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => setModalOpen(false)}
                  className="af-btn-secondary"
                >
                  Batal
                </button>
                <button type="submit" disabled={busy} className="af-btn-primary">
                  {busy ? "Menyimpan..." : editingId ? "Simpan Perubahan" : "Simpan & Terbitkan"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Moderation Note Modal */}
      {modTarget && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-[75] flex items-center justify-center bg-slate-950/60 p-4"
        >
          <div className="w-full max-w-md overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl">
            <div className="flex items-center justify-between bg-brand-deep px-5 py-4 text-white">
              <h3 className="font-heading text-sm font-bold text-white">
                {modTarget.targetStatus === "REVISION"
                  ? "Minta Revisi Karya Mahasiswa"
                  : "Tolak Pengajuan Karya"}
              </h3>
              <button
                type="button"
                disabled={busy}
                onClick={() => setModTarget(null)}
                className="rounded-lg p-1 text-white/80 hover:bg-white/15"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>
            <form onSubmit={handleModerationSubmit} className="space-y-4 p-5">
              <p className="text-xs text-slate-600">
                Karya: <strong className="text-slate-900">{modTarget.work.title}</strong>
              </p>
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  Catatan untuk Mahasiswa (Min. 5 karakter) <span className="text-rose-600">*</span>
                </label>
                <textarea
                  rows={3}
                  required
                  minLength={5}
                  value={modNote}
                  onChange={(e) => setModNote(e.target.value)}
                  placeholder="Jelaskan bagian yang perlu diperbaiki atau alasan penolakan..."
                  className="af-input"
                />
              </div>
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => setModTarget(null)}
                  className="af-btn-secondary text-xs"
                >
                  Batal
                </button>
                <button type="submit" disabled={busy} className="af-btn-primary text-xs">
                  {busy ? "Memproses..." : "Kirim Keputusan"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      <ConfirmModal
        open={Boolean(archiveTarget)}
        title="Arsipkan Karya Ilmiah"
        description={`Karya "${archiveTarget?.title ?? ""}" akan disembunyikan dari repositori publik dan daftar aktif. Lanjutkan?`}
        confirmLabel="Arsipkan"
        variant="danger"
        loading={busy}
        onCancel={() => setArchiveTarget(null)}
        onConfirm={confirmArchive}
      />
    </div>
  );
}

