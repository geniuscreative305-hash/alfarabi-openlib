"use client";

import { Archive, Pencil, Plus, Search, X } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { createBookAction, softDeleteBookAction, updateBookAction } from "@/actions/catalog";
import { BlobUploadField } from "@/components/ui/BlobUploadField";
import { ConfirmModal } from "@/components/ui/ConfirmModal";
import { useToast } from "@/components/ui/ToastProvider";
import { formatBookFormatLabel } from "@/lib/format";

export interface AdminBookRow {
  id: string;
  catalogCode: string;
  isbn: string;
  title: string;
  author: string;
  publisher: string;
  publishYear: number;
  callNumber: string;
  categoryId: number;
  categoryName: string;
  format: "PHYSICAL" | "EBOOK" | "HYBRID";
  totalCopies: number;
  availableCopies: number;
  coverUrl: string | null;
  ebookUrl: string | null;
  synopsis: string;
  language: string;
}

interface CatalogManagerProps {
  books: AdminBookRow[];
  categories: Array<{ id: number; name: string; ddcCode: string }>;
}

const EMPTY_FORM = {
  catalogCode: "",
  isbn: "",
  title: "",
  author: "",
  publisher: "",
  publishYear: new Date().getFullYear(),
  callNumber: "",
  categoryId: 1,
  format: "PHYSICAL" as "PHYSICAL" | "EBOOK" | "HYBRID",
  totalCopies: 3,
  availableCopies: 3,
  coverUrl: "",
  ebookUrl: "",
  synopsis: "",
  language: "Indonesia",
};

export function CatalogManager({ books, categories }: CatalogManagerProps) {
  const router = useRouter();
  const { notify } = useToast();

  const [filterText, setFilterText] = useState("");
  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState({
    ...EMPTY_FORM,
    categoryId: categories[0]?.id ?? 1,
  });
  const [saving, setSaving] = useState(false);
  const [archiveTarget, setArchiveTarget] = useState<AdminBookRow | null>(null);
  const [archiving, setArchiving] = useState(false);

  const filteredBooks = books.filter((b) => {
    if (!filterText.trim()) return true;
    const q = filterText.toLowerCase();
    return (
      b.title.toLowerCase().includes(q) ||
      b.author.toLowerCase().includes(q) ||
      b.catalogCode.toLowerCase().includes(q) ||
      b.callNumber.toLowerCase().includes(q)
    );
  });

  function openCreateModal() {
    setEditingId(null);
    setForm({ ...EMPTY_FORM, categoryId: categories[0]?.id ?? 1 });
    setModalOpen(true);
  }

  function openEditModal(book: AdminBookRow) {
    setEditingId(book.id);
    setForm({
      catalogCode: book.catalogCode,
      isbn: book.isbn,
      title: book.title,
      author: book.author,
      publisher: book.publisher,
      publishYear: book.publishYear,
      callNumber: book.callNumber,
      categoryId: book.categoryId,
      format: book.format,
      totalCopies: book.totalCopies,
      availableCopies: book.availableCopies,
      coverUrl: book.coverUrl ?? "",
      ebookUrl: book.ebookUrl ?? "",
      synopsis: book.synopsis,
      language: book.language,
    });
    setModalOpen(true);
  }

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    try {
      const payload = {
        ...form,
        totalCopies: form.format === "EBOOK" ? 0 : Number(form.totalCopies),
        availableCopies: form.format === "EBOOK" ? 0 : Number(form.availableCopies),
        publishYear: Number(form.publishYear),
        categoryId: Number(form.categoryId),
      };

      const res = editingId
        ? await updateBookAction(editingId, payload)
        : await createBookAction(payload);

      notify(res.message, res.ok ? "success" : "error");
      if (res.ok) {
        setModalOpen(false);
        router.refresh();
      }
    } catch {
      notify("Gagal menyimpan data koleksi.", "error");
    } finally {
      setSaving(false);
    }
  }

  async function confirmArchive() {
    if (!archiveTarget) return;
    setArchiving(true);
    try {
      const res = await softDeleteBookAction(archiveTarget.id);
      notify(res.message, res.ok ? "success" : "error");
      if (res.ok) {
        setArchiveTarget(null);
        router.refresh();
      }
    } catch {
      notify("Gagal mengarsipkan koleksi.", "error");
    } finally {
      setArchiving(false);
    }
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="relative w-full max-w-sm">
          <Search
            className="pointer-events-none absolute left-3.5 top-3 h-4 w-4 text-slate-400"
            aria-hidden="true"
          />
          <input
            type="search"
            value={filterText}
            onChange={(e) => setFilterText(e.target.value)}
            placeholder="Saring judul, penulis, kode katalog..."
            className="af-input pl-10"
          />
        </div>
        <button type="button" onClick={openCreateModal} className="af-btn-primary">
          <Plus className="h-4 w-4" aria-hidden="true" />
          Tambah Koleksi Baru
        </button>
      </div>

      <div className="af-card overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs sm:text-sm">
            <thead className="bg-slate-50 text-slate-600 whitespace-nowrap">
              <tr>
                <th className="px-4 py-3 font-semibold">Kode &amp; Judul</th>
                <th className="px-4 py-3 font-semibold">Kategori / Rak</th>
                <th className="px-4 py-3 font-semibold">Format</th>
                <th className="px-4 py-3 font-semibold">Stok</th>
                <th className="px-4 py-3 font-semibold text-right">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filteredBooks.map((b) => (
                <tr key={b.id} className="hover:bg-slate-50/70">
                  <td className="px-4 py-3">
                    <p className="font-semibold text-slate-900">{b.title}</p>
                    <p className="text-xs text-slate-500">
                      {b.author} ({b.publishYear}) &middot;{" "}
                      <span className="font-mono text-slate-600">{b.catalogCode}</span>
                    </p>
                  </td>
                  <td className="px-4 py-3 text-xs">
                    <p className="font-medium text-slate-800">{b.categoryName}</p>
                    <p className="font-mono text-slate-500">{b.callNumber}</p>
                  </td>
                  <td className="px-4 py-3">
                    <span className="rounded-md bg-brand-soft px-2 py-0.5 text-[11px] font-bold text-brand-deep">
                      {formatBookFormatLabel(b.format)}
                    </span>
                  </td>
                  <td className="px-4 py-3 font-mono text-xs font-semibold text-slate-800">
                    {b.format === "EBOOK" ? "Digital" : `${b.availableCopies}/${b.totalCopies}`}
                  </td>
                  <td className="px-4 py-3 text-right">
                    <div className="inline-flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => openEditModal(b)}
                        className="rounded-lg border border-slate-200 p-2 text-slate-600 hover:border-brand hover:text-brand-deep"
                        aria-label={`Ubah ${b.title}`}
                      >
                        <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setArchiveTarget(b)}
                        className="rounded-lg border border-rose-200 p-2 text-rose-600 hover:bg-rose-50"
                        aria-label={`Arsipkan ${b.title}`}
                      >
                        <Archive className="h-3.5 w-3.5" aria-hidden="true" />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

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
                {editingId ? "Edit Koleksi Katalog" : "Tambah Koleksi Katalog Baru"}
              </h2>
              <button
                type="button"
                disabled={saving}
                onClick={() => setModalOpen(false)}
                aria-label="Tutup form koleksi"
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
                  <label className="mb-1 block text-xs font-semibold text-slate-700">Judul Buku</label>
                  <input
                    type="text"
                    required
                    value={form.title}
                    onChange={(e) => setForm({ ...form, title: e.target.value })}
                    className="af-input"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">Penulis</label>
                  <input
                    type="text"
                    required
                    value={form.author}
                    onChange={(e) => setForm({ ...form, author: e.target.value })}
                    className="af-input"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">Penerbit</label>
                  <input
                    type="text"
                    required
                    value={form.publisher}
                    onChange={(e) => setForm({ ...form, publisher: e.target.value })}
                    className="af-input"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">ISBN</label>
                  <input
                    type="text"
                    value={form.isbn}
                    onChange={(e) => setForm({ ...form, isbn: e.target.value })}
                    placeholder="978-623-..."
                    className="af-input font-mono"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">
                    Tahun Terbit
                  </label>
                  <input
                    type="number"
                    required
                    min={1800}
                    max={2030}
                    value={form.publishYear}
                    onChange={(e) => setForm({ ...form, publishYear: Number(e.target.value) })}
                    className="af-input font-mono"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">
                    Nomor Panggil (Call Number)
                  </label>
                  <input
                    type="text"
                    required
                    value={form.callNumber}
                    onChange={(e) => setForm({ ...form, callNumber: e.target.value })}
                    placeholder="005.74 PRA a"
                    className="af-input font-mono"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">Kategori</label>
                  <select
                    value={form.categoryId}
                    onChange={(e) => setForm({ ...form, categoryId: Number(e.target.value) })}
                    className="af-input"
                  >
                    {categories.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.ddcCode} - {c.name}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">Format</label>
                  <select
                    value={form.format}
                    onChange={(e) =>
                      setForm({
                        ...form,
                        format: e.target.value as "PHYSICAL" | "EBOOK" | "HYBRID",
                      })
                    }
                    className="af-input"
                  >
                    <option value="PHYSICAL">Fisik</option>
                    <option value="EBOOK">E-Book</option>
                    <option value="HYBRID">Hybrid (Fisik + E-Book)</option>
                  </select>
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">Bahasa</label>
                  <input
                    type="text"
                    required
                    value={form.language}
                    onChange={(e) => setForm({ ...form, language: e.target.value })}
                    className="af-input"
                  />
                </div>

                {form.format !== "EBOOK" && (
                  <>
                    <div>
                      <label className="mb-1 block text-xs font-semibold text-slate-700">
                        Total Eksemplar
                      </label>
                      <input
                        type="number"
                        min={0}
                        required
                        value={form.totalCopies}
                        onChange={(e) =>
                          setForm({ ...form, totalCopies: Number(e.target.value) })
                        }
                        className="af-input font-mono"
                      />
                    </div>
                    <div>
                      <label className="mb-1 block text-xs font-semibold text-slate-700">
                        Eksemplar Tersedia
                      </label>
                      <input
                        type="number"
                        min={0}
                        max={form.totalCopies}
                        required
                        value={form.availableCopies}
                        onChange={(e) =>
                          setForm({ ...form, availableCopies: Number(e.target.value) })
                        }
                        className="af-input font-mono"
                      />
                    </div>
                  </>
                )}

                <div className="sm:col-span-2">
                  <BlobUploadField
                    scope="catalog-cover"
                    label="Sampul Buku (Opsional)"
                    helperText="Unggah gambar sampul PNG/JPG/WebP ke Vercel Blob (maks. 5 MB)"
                    value={form.coverUrl}
                    onChange={(url) => setForm({ ...form, coverUrl: url })}
                  />
                </div>
                <div className="sm:col-span-2">
                  <BlobUploadField
                    scope="catalog-ebook"
                    label="Berkas E-Book PDF (Wajib untuk E-Book/Hybrid)"
                    helperText="Unggah PDF e-book ke Vercel Blob (maks. 25 MB) atau tempel tautan https://"
                    required={form.format !== "PHYSICAL"}
                    value={form.ebookUrl}
                    onChange={(url) => setForm({ ...form, ebookUrl: url })}
                  />
                </div>

                <div className="sm:col-span-2">
                  <label className="mb-1 block text-xs font-semibold text-slate-700">Sinopsis</label>
                  <textarea
                    rows={3}
                    value={form.synopsis}
                    onChange={(e) => setForm({ ...form, synopsis: e.target.value })}
                    className="af-input"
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
                  {saving ? "Menyimpan..." : editingId ? "Simpan Perubahan" : "Tambah ke Katalog"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      <ConfirmModal
        open={Boolean(archiveTarget)}
        title="Arsipkan Koleksi (Soft Delete)"
        description={`Koleksi "${archiveTarget?.title ?? ""}" akan disembunyikan dari katalog publik tanpa menghapus riwayat peminjaman. Lanjutkan?`}
        confirmLabel="Arsipkan Buku"
        variant="danger"
        loading={archiving}
        onCancel={() => setArchiveTarget(null)}
        onConfirm={confirmArchive}
      />
    </div>
  );
}

