"use client";

import {
  AlertTriangle,
  ExternalLink,
  FileText,
  GraduationCap,
  Pencil,
  Plus,
  Trash2,
  X,
} from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import {
  deleteOwnAcademicWorkAction,
  submitAcademicWorkAction,
  updateOwnAcademicWorkAction,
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
  isThesisWorkType,
  PRODI_OPTIONS,
  REQUIRED_THESIS_SECTION_CODES,
  WORK_TYPE_LABELS,
} from "@/lib/work-labels";

export interface StudentWorkItem {
  id: string;
  workCode: string;
  authorName: string;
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
}

interface StudentWorksPanelProps {
  defaultAuthorName: string;
  defaultProdi: string;
  defaultSemester: string;
  mustChangePassword: boolean;
  works: StudentWorkItem[];
}

export function StudentWorksPanel({
  defaultAuthorName,
  defaultProdi,
  defaultSemester,
  mustChangePassword,
  works,
}: StudentWorksPanelProps) {
  const router = useRouter();
  const { notify } = useToast();

  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<StudentWorkItem | null>(null);
  const [deleting, setDeleting] = useState(false);

  const [form, setForm] = useState({
    authorName: defaultAuthorName,
    prodi: defaultProdi || "PIAUD",
    semester: defaultSemester || "",
    workType: "SKRIPSI" as StudentWorkItem["workType"],
    title: "",
    abstract: "",
    keywords: "",
    advisor: "",
    publishYear: new Date().getFullYear(),
    files: [] as WorkFileDraft[],
    coverUrl: "",
  });

  function openCreateModal() {
    setEditingId(null);
    setForm({
      authorName: defaultAuthorName,
      prodi: defaultProdi || "PIAUD",
      semester: defaultSemester || "",
      workType: "SKRIPSI",
      title: "",
      abstract: "",
      keywords: "",
      advisor: "",
      publishYear: new Date().getFullYear(),
      files: [],
      coverUrl: "",
    });
    setModalOpen(true);
  }

  function openEditModal(work: StudentWorkItem) {
    setEditingId(work.id);
    setForm({
      authorName: work.authorName,
      prodi: work.prodi || defaultProdi || "PIAUD",
      semester: work.semester || defaultSemester || "",
      workType: work.workType,
      title: work.title,
      abstract: work.abstract,
      keywords: work.keywords,
      advisor: work.advisor,
      publishYear: work.publishYear,
      files: work.files,
      coverUrl: work.coverUrl ?? "",
    });
    setModalOpen(true);
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    const validFiles = form.files.filter((f) => Boolean(f.fileUrl.trim()));
    if (validFiles.length === 0) {
      notify("Unggah minimal 1 berkas PDF karya ilmiah terlebih dahulu.", "error");
      return;
    }

    if (isThesisWorkType(form.workType)) {
      const present = new Set(validFiles.map((f) => f.sectionCode));
      const missing = REQUIRED_THESIS_SECTION_CODES.filter((c) => !present.has(c));
      if (missing.length > 0) {
        notify(
          "Untuk Skripsi/Tesis/Disertasi/Tugas Akhir, wajib mengunggah: Cover, Abstrak (Indonesia), Daftar Isi, dan BAB I - Pendahuluan / Latar Belakang.",
          "error"
        );
        return;
      }
    }

    setSaving(true);
    try {
      const payload = {
        ...form,
        publishYear: Number(form.publishYear),
        files: validFiles,
        coverUrl: form.coverUrl || null,
      };
      const res = editingId
        ? await updateOwnAcademicWorkAction(editingId, payload)
        : await submitAcademicWorkAction(payload);

      notify(res.message, res.ok ? "success" : "error");
      if (res.ok) {
        setModalOpen(false);
        router.refresh();
      }
    } catch {
      notify("Gagal mengirim data karya ilmiah.", "error");
    } finally {
      setSaving(false);
    }
  }

  async function confirmDelete() {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      const res = await deleteOwnAcademicWorkAction(deleteTarget.id);
      notify(res.message, res.ok ? "success" : "error");
      if (res.ok) {
        setDeleteTarget(null);
        router.refresh();
      }
    } catch {
      notify("Gagal membatalkan pengajuan karya.", "error");
    } finally {
      setDeleting(false);
    }
  }

  return (
    <section id="karya-saya" className="af-card p-5 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <div className="flex items-center gap-2">
            <GraduationCap className="h-5 w-5 text-brand-deep" aria-hidden="true" />
            <h2 className="font-heading text-lg font-bold text-slate-900">
              Repositori Karya Ilmiah Saya
            </h2>
          </div>
          <p className="mt-1 text-xs text-slate-600">
            Unggah skripsi, tugas akhir, makalah, atau artikel Anda. Karya akan ditinjau pustakawan sebelum tampil di repositori publik.
          </p>
        </div>

        <button
          type="button"
          disabled={mustChangePassword}
          onClick={openCreateModal}
          className="af-btn-primary text-xs sm:text-sm disabled:opacity-50"
        >
          <Plus className="h-4 w-4" aria-hidden="true" />
          Unggah Karya Baru
        </button>
      </div>

      {works.length === 0 ? (
        <div className="rounded-xl border border-dashed border-slate-200 bg-slate-50/70 p-6 text-center">
          <FileText className="mx-auto h-7 w-7 text-slate-400" aria-hidden="true" />
          <p className="mt-2 text-sm font-semibold text-slate-700">Belum ada karya yang diunggah</p>
          <p className="mt-1 text-xs text-slate-500">
            Klik tombol &ldquo;Unggah Karya Baru&rdquo; untuk mengirim dokumen PDF ke kurasi repositori.
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          {works.map((work) => {
            const canEdit = work.status === "PENDING" || work.status === "REVISION";
            return (
              <div
                key={work.id}
                className="rounded-xl border border-slate-200 bg-white p-4 transition-colors hover:border-slate-300"
              >
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="min-w-0 flex-1 space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono text-[11px] font-bold text-slate-500">
                        {work.workCode}
                      </span>
                      <span className="rounded-md bg-brand-soft px-2 py-0.5 text-[11px] font-bold text-brand-deep">
                        {getWorkTypeLabel(work.workType)}
                      </span>
                      <span
                        className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold ${getWorkStatusBadgeClass(
                          work.status
                        )}`}
                      >
                        {getWorkStatusLabel(work.status)}
                      </span>
                    </div>

                    <h3 className="font-heading text-sm font-bold text-slate-900 sm:text-base">
                      {work.title}
                    </h3>
                    <p className="text-xs text-slate-600">
                      {work.authorName} &middot; {work.prodi || "-"} &middot; Tahun {work.publishYear}{" "}
                      &middot; {work.files.length} berkas PDF &middot; Diajukan{" "}
                      {formatDateId(work.createdAt)}
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-1.5">
                    {work.status === "APPROVED" && (
                      <Link
                        href={`/karya/${work.id}`}
                        className="inline-flex items-center gap-1 rounded-lg bg-emerald-50 px-2.5 py-1.5 text-xs font-semibold text-emerald-700 hover:bg-emerald-100"
                      >
                        Lihat Terbit
                        <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                      </Link>
                    )}
                    <a
                      href={work.fileUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-semibold text-slate-700 hover:border-brand hover:text-brand-deep"
                    >
                      <FileText className="h-3.5 w-3.5" aria-hidden="true" />
                      PDF
                    </a>
                    {canEdit && (
                      <button
                        type="button"
                        onClick={() => openEditModal(work)}
                        className="inline-flex items-center gap-1 rounded-lg border border-brand/40 bg-brand-soft/60 px-2.5 py-1.5 text-xs font-semibold text-brand-deep hover:bg-brand-soft"
                      >
                        <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                        {work.status === "REVISION" ? "Perbaiki" : "Ubah"}
                      </button>
                    )}
                    {work.status !== "APPROVED" && (
                      <button
                        type="button"
                        onClick={() => setDeleteTarget(work)}
                        aria-label={`Batalkan ${work.title}`}
                        className="rounded-lg border border-rose-200 p-1.5 text-rose-600 hover:bg-rose-50"
                      >
                        <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                      </button>
                    )}
                  </div>
                </div>

                {work.reviewerNote && (work.status === "REVISION" || work.status === "REJECTED") && (
                  <div className="mt-3 flex items-start gap-2 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-900">
                    <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" aria-hidden="true" />
                    <div>
                      <p className="font-bold">Catatan Pustakawan:</p>
                      <p className="mt-0.5">{work.reviewerNote}</p>
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      {/* Submit / Edit Modal */}
      {modalOpen && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-[70] flex items-end justify-center bg-slate-950/60 p-0 sm:items-center sm:p-4"
        >
          <div className="flex max-h-[88dvh] w-full max-w-2xl flex-col overflow-hidden rounded-t-2xl border border-slate-200 bg-white shadow-2xl sm:rounded-2xl">
            <div className="flex items-center justify-between bg-brand-deep px-5 py-3.5 text-white">
              <h3 className="font-heading text-base font-bold text-white">
                {editingId ? "Perbaiki Pengajuan Karya Ilmiah" : "Unggah Karya Ilmiah Mahasiswa"}
              </h3>
              <button
                type="button"
                disabled={saving}
                onClick={() => setModalOpen(false)}
                aria-label="Tutup form unggah karya"
                className="inline-flex min-h-[44px] min-w-[44px] touch-manipulation items-center justify-center rounded-xl text-white/80 hover:bg-white/15"
              >
                <X className="h-5 w-5" aria-hidden="true" />
              </button>
            </div>

            <form
              onSubmit={handleSubmit}
              className="flex-1 space-y-4 overflow-y-auto overscroll-contain p-5 pb-[calc(1.5rem+env(safe-area-inset-bottom))]"
            >
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div className="sm:col-span-2">
                  <label className="mb-1 block text-xs font-semibold text-slate-700">
                    Judul Karya Ilmiah <span className="text-rose-600">*</span>
                  </label>
                  <input
                    type="text"
                    required
                    minLength={5}
                    value={form.title}
                    onChange={(e) => setForm({ ...form, title: e.target.value })}
                    placeholder="Contoh: Sistem Informasi Pengelolaan Arsip Digital..."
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
                    minLength={3}
                    value={form.authorName}
                    onChange={(e) => setForm({ ...form, authorName: e.target.value })}
                    className="af-input"
                  />
                </div>

                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">
                    Jenis Karya <span className="text-rose-600">*</span>
                  </label>
                  <select
                    value={form.workType}
                    onChange={(e) =>
                      setForm({ ...form, workType: e.target.value as StudentWorkItem["workType"] })
                    }
                    className="af-input"
                  >
                    {Object.entries(WORK_TYPE_LABELS).map(([key, label]) => (
                      <option key={key} value={key}>
                        {label}
                      </option>
                    ))}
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
                    max={new Date().getFullYear() + 1}
                    value={form.publishYear}
                    onChange={(e) => setForm({ ...form, publishYear: Number(e.target.value) })}
                    className="af-input font-mono"
                  />
                </div>

                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">
                    Dosen Pembimbing (Opsional)
                  </label>
                  <input
                    type="text"
                    value={form.advisor}
                    onChange={(e) => setForm({ ...form, advisor: e.target.value })}
                    placeholder="Nama dosen pembimbing"
                    className="af-input"
                  />
                </div>

                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">
                    Kata Kunci (Pisahkan dengan koma)
                  </label>
                  <input
                    type="text"
                    value={form.keywords}
                    onChange={(e) => setForm({ ...form, keywords: e.target.value })}
                    placeholder="perpustakaan digital, repositori, sistem informasi"
                    className="af-input"
                  />
                </div>

                <div className="sm:col-span-2">
                  <label className="mb-1 block text-xs font-semibold text-slate-700">
                    Abstrak (Min. 30 karakter) <span className="text-rose-600">*</span>
                  </label>
                  <textarea
                    rows={4}
                    required
                    minLength={30}
                    value={form.abstract}
                    onChange={(e) => setForm({ ...form, abstract: e.target.value })}
                    placeholder="Ringkasan latar belakang, metode, dan hasil utama karya ilmiah Anda..."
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
                    label="Gambar Sampul Karya (Opsional)"
                    helperText="Unggah gambar sampul PNG/JPG/WebP (maks. 5 MB)"
                    value={form.coverUrl}
                    onChange={(url) => setForm({ ...form, coverUrl: url })}
                  />
                </div>
              </div>

              <div className="flex justify-end gap-2 border-t border-slate-100 pt-4">
                <button
                  type="button"
                  disabled={saving}
                  onClick={() => setModalOpen(false)}
                  className="af-btn-secondary"
                >
                  Batal
                </button>
                <button type="submit" disabled={saving} className="af-btn-primary">
                  {saving
                    ? "Mengirim..."
                    : editingId
                      ? "Kirim Ulang ke Kurasi"
                      : "Ajukan Karya ke Kurasi"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      <ConfirmModal
        open={Boolean(deleteTarget)}
        title="Batalkan Pengajuan Karya"
        description={`Hapus pengajuan karya "${deleteTarget?.title ?? ""}" dari antrean kurasi?`}
        confirmLabel="Hapus Pengajuan"
        variant="danger"
        loading={deleting}
        onCancel={() => setDeleteTarget(null)}
        onConfirm={confirmDelete}
      />
    </section>
  );
}

