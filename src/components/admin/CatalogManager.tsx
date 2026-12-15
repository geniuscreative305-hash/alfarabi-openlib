"use client";

import { Archive, Loader2, Pencil, Plus, Search, Tags, Trash2, X } from "lucide-react";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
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

export interface AdminCategoryRow {
  id: number;
  code: string;
  ddcCode: string;
  name: string;
  slug: string;
  label: string;
  description?: string;
  bookCount: number;
}

interface CatalogManagerProps {
  books: AdminBookRow[];
  categories: AdminCategoryRow[];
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

function sortCategories(list: AdminCategoryRow[]): AdminCategoryRow[] {
  return [...list].sort((a, b) => {
    const codeCmp = a.ddcCode.localeCompare(b.ddcCode, "id", { numeric: true });
    if (codeCmp !== 0) return codeCmp;
    return a.name.localeCompare(b.name, "id");
  });
}

export function CatalogManager({ books, categories }: CatalogManagerProps) {
  const router = useRouter();
  const { notify } = useToast();

  const [categoryList, setCategoryList] = useState<AdminCategoryRow[]>(() =>
    sortCategories(categories)
  );
  const [loadingCategories, setLoadingCategories] = useState(false);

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

  // Inline "+ Tambah" category panel state inside the book modal
  const [inlineCatOpen, setInlineCatOpen] = useState(false);
  const [inlineCatCode, setInlineCatCode] = useState("");
  const [inlineCatName, setInlineCatName] = useState("");
  const [inlineCatSaving, setInlineCatSaving] = useState(false);
  const [inlineCatError, setInlineCatError] = useState<string | null>(null);

  // "Kelola Kategori" modal state
  const [catModalOpen, setCatModalOpen] = useState(false);
  const [newCatCode, setNewCatCode] = useState("");
  const [newCatName, setNewCatName] = useState("");
  const [creatingCat, setCreatingCat] = useState(false);
  const [catFormError, setCatFormError] = useState<string | null>(null);
  const [deleteCatTarget, setDeleteCatTarget] = useState<AdminCategoryRow | null>(null);
  const [deletingCat, setDeletingCat] = useState(false);

  useEffect(() => {
    setCategoryList(sortCategories(categories));
  }, [categories]);

  const fetchCategories = useCallback(async () => {
    setLoadingCategories(true);
    try {
      const res = await fetch("/api/admin/categories", {
        method: "GET",
        cache: "no-store",
      });
      const json = (await res.json()) as {
        ok?: boolean;
        data?: AdminCategoryRow[];
      };
      if (res.ok && json.ok && Array.isArray(json.data)) {
        setCategoryList(sortCategories(json.data));
      }
    } catch {
      // Keep current list on transient error
    } finally {
      setLoadingCategories(false);
    }
  }, []);

  const filteredBooks = books.filter((b) => {
    if (!filterText.trim()) return true;
    const q = filterText.toLowerCase();
    return (
      b.title.toLowerCase().includes(q) ||
      b.author.toLowerCase().includes(q) ||
      b.catalogCode.toLowerCase().includes(q) ||
      b.callNumber.toLowerCase().includes(q) ||
      b.categoryName.toLowerCase().includes(q)
    );
  });

  function openCreateModal() {
    setEditingId(null);
    setInlineCatOpen(false);
    setInlineCatCode("");
    setInlineCatName("");
    setInlineCatError(null);
    setForm({ ...EMPTY_FORM, categoryId: categoryList[0]?.id ?? 1 });
    setModalOpen(true);
    void fetchCategories();
  }

  function openEditModal(book: AdminBookRow) {
    setEditingId(book.id);
    setInlineCatOpen(false);
    setInlineCatCode("");
    setInlineCatName("");
    setInlineCatError(null);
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
    void fetchCategories();
  }

  function openCategoryModal() {
    setNewCatCode("");
    setNewCatName("");
    setCatFormError(null);
    setCatModalOpen(true);
    void fetchCategories();
  }

  async function createCategoryRequest(code: string, name: string): Promise<{
    ok: boolean;
    message: string;
    data?: AdminCategoryRow;
  }> {
    const res = await fetch("/api/admin/categories", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ code: code.trim(), name: name.trim() }),
    });
    const json = (await res.json()) as {
      ok?: boolean;
      message?: string;
      data?: AdminCategoryRow;
    };
    return {
      ok: Boolean(res.ok && json.ok),
      message: json.message ?? "Gagal menyimpan kategori baru.",
      data: json.data,
    };
  }

  async function handleSaveInlineCategory() {
    setInlineCatError(null);
    if (!inlineCatCode.trim() || !inlineCatName.trim()) {
      setInlineCatError("Kode klasifikasi dan nama kategori wajib diisi.");
      return;
    }

    setInlineCatSaving(true);
    try {
      const result = await createCategoryRequest(inlineCatCode, inlineCatName);
      if (!result.ok || !result.data) {
        setInlineCatError(result.message);
        notify(result.message, "error");
        return;
      }

      const created = result.data;
      setCategoryList((prev) =>
        sortCategories([...prev.filter((c) => c.id !== created.id), created])
      );
      // Automatically select newly created category without resetting any other book fields
      setForm((prev) => ({ ...prev, categoryId: created.id }));
      setInlineCatCode("");
      setInlineCatName("");
      setInlineCatOpen(false);
      notify(result.message, "success");
    } catch {
      const msg = "Gagal terhubung ke server saat menambahkan kategori.";
      setInlineCatError(msg);
      notify(msg, "error");
    } finally {
      setInlineCatSaving(false);
    }
  }

  async function handleCreateCategoryFromModal(e: React.FormEvent) {
    e.preventDefault();
    setCatFormError(null);
    if (!newCatCode.trim() || !newCatName.trim()) {
      setCatFormError("Kode klasifikasi dan nama kategori wajib diisi.");
      return;
    }

    setCreatingCat(true);
    try {
      const result = await createCategoryRequest(newCatCode, newCatName);
      if (!result.ok || !result.data) {
        setCatFormError(result.message);
        notify(result.message, "error");
        return;
      }

      const created = result.data;
      setCategoryList((prev) =>
        sortCategories([...prev.filter((c) => c.id !== created.id), created])
      );
      setNewCatCode("");
      setNewCatName("");
      notify(result.message, "success");
      router.refresh();
    } catch {
      const msg = "Gagal terhubung ke server saat menambahkan kategori.";
      setCatFormError(msg);
      notify(msg, "error");
    } finally {
      setCreatingCat(false);
    }
  }

  async function confirmDeleteCategory() {
    if (!deleteCatTarget) return;
    setDeletingCat(true);
    try {
      const res = await fetch(`/api/admin/categories/${deleteCatTarget.id}`, {
        method: "DELETE",
      });
      const json = (await res.json()) as { ok?: boolean; message?: string };
      const message = json.message ?? "Gagal menghapus kategori.";

      if (!res.ok || !json.ok) {
        notify(message, "error");
        setDeleteCatTarget(null);
        return;
      }

      setCategoryList((prev) => {
        const next = prev.filter((c) => c.id !== deleteCatTarget.id);
        setForm((f) =>
          f.categoryId === deleteCatTarget.id
            ? { ...f, categoryId: next[0]?.id ?? 1 }
            : f
        );
        return next;
      });
      notify(message, "success");
      setDeleteCatTarget(null);
      router.refresh();
    } catch {
      notify("Gagal menghapus kategori.", "error");
    } finally {
      setDeletingCat(false);
    }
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
            placeholder="Saring judul, penulis, kategori, kode katalog..."
            className="af-input pl-10"
          />
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button type="button" onClick={openCategoryModal} className="af-btn-secondary">
            <Tags className="h-4 w-4 text-brand-deep" aria-hidden="true" />
            Kelola Kategori
          </button>
          <button type="button" onClick={openCreateModal} className="af-btn-primary">
            <Plus className="h-4 w-4" aria-hidden="true" />
            Tambah Koleksi Baru
          </button>
        </div>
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

      {/* Create / Edit Book Modal */}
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
                  <div className="mb-1 flex items-center justify-between gap-2">
                    <label className="block text-xs font-semibold text-slate-700">Kategori</label>
                    <button
                      type="button"
                      onClick={() => {
                        setInlineCatOpen((prev) => !prev);
                        setInlineCatError(null);
                      }}
                      className="inline-flex items-center gap-0.5 rounded-md px-1.5 py-0.5 text-[11px] font-bold text-[#1E6CC7] transition-colors hover:bg-brand-soft hover:text-[#2563EB]"
                    >
                      <Plus className="h-3 w-3" aria-hidden="true" />
                      Tambah
                    </button>
                  </div>
                  <select
                    value={form.categoryId}
                    onChange={(e) => setForm({ ...form, categoryId: Number(e.target.value) })}
                    className="af-input"
                  >
                    {categoryList.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.ddcCode} - {c.name}
                      </option>
                    ))}
                  </select>
                </div>

                {/* Inline Quick-Add Category Panel */}
                {inlineCatOpen && (
                  <div className="sm:col-span-2 rounded-xl border border-brand/30 bg-brand-soft/50 p-3.5 space-y-2.5">
                    <div className="flex items-center justify-between">
                      <p className="text-xs font-bold text-brand-deep">
                        Tambah Kategori Klasifikasi Baru
                      </p>
                      <button
                        type="button"
                        onClick={() => {
                          setInlineCatOpen(false);
                          setInlineCatError(null);
                        }}
                        className="rounded-md p-1 text-slate-500 hover:bg-white hover:text-slate-800"
                        aria-label="Tutup panel tambah kategori"
                      >
                        <X className="h-3.5 w-3.5" aria-hidden="true" />
                      </button>
                    </div>

                    {inlineCatError && (
                      <p className="rounded-lg border border-rose-200 bg-rose-50 px-2.5 py-1.5 text-xs font-medium text-rose-700">
                        {inlineCatError}
                      </p>
                    )}

                    <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-12">
                      <div className="sm:col-span-4">
                        <label className="mb-1 block text-[11px] font-semibold text-slate-700">
                          Kode Klasifikasi
                        </label>
                        <input
                          type="text"
                          value={inlineCatCode}
                          onChange={(e) => setInlineCatCode(e.target.value)}
                          onKeyDown={(e) => {
                            if (e.key === "Enter") {
                              e.preventDefault();
                              void handleSaveInlineCategory();
                            }
                          }}
                          placeholder="297"
                          className="af-input bg-white font-mono text-xs"
                        />
                      </div>
                      <div className="sm:col-span-8">
                        <label className="mb-1 block text-[11px] font-semibold text-slate-700">
                          Nama Kategori
                        </label>
                        <input
                          type="text"
                          value={inlineCatName}
                          onChange={(e) => setInlineCatName(e.target.value)}
                          onKeyDown={(e) => {
                            if (e.key === "Enter") {
                              e.preventDefault();
                              void handleSaveInlineCategory();
                            }
                          }}
                          placeholder="Ilmu Syariah & Hukum Islam"
                          className="af-input bg-white text-xs"
                        />
                      </div>
                    </div>

                    <div className="flex items-center justify-end gap-2 pt-0.5">
                      <button
                        type="button"
                        disabled={inlineCatSaving}
                        onClick={() => {
                          setInlineCatOpen(false);
                          setInlineCatError(null);
                        }}
                        className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-600 hover:bg-slate-50"
                      >
                        Batal
                      </button>
                      <button
                        type="button"
                        disabled={inlineCatSaving}
                        onClick={() => void handleSaveInlineCategory()}
                        className="inline-flex items-center gap-1.5 rounded-lg bg-[#1E6CC7] px-3.5 py-1.5 text-xs font-bold text-white transition-colors hover:bg-[#2563EB] disabled:opacity-60"
                      >
                        {inlineCatSaving && (
                          <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                        )}
                        {inlineCatSaving ? "Menyimpan..." : "Simpan Kategori"}
                      </button>
                    </div>
                  </div>
                )}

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
                    helperText="Unggah PDF e-book ke Vercel Blob (maks. 35 MB) atau tempel tautan https://"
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

      {/* Kelola Kategori Modal */}
      {catModalOpen && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-[70] flex items-end justify-center bg-slate-950/60 p-0 sm:items-center sm:p-4"
        >
          <div className="flex max-h-[88dvh] w-full max-w-xl flex-col overflow-hidden rounded-t-2xl border border-slate-200 bg-white shadow-2xl sm:rounded-2xl">
            <div className="flex items-center justify-between bg-brand-deep px-5 py-3.5 text-white">
              <div className="flex items-center gap-2">
                <Tags className="h-4 w-4 text-blue-100" aria-hidden="true" />
                <h2 className="font-heading text-base font-bold text-white">
                  Kelola Kategori Katalog
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setCatModalOpen(false)}
                aria-label="Tutup modal kategori"
                className="inline-flex min-h-[44px] min-w-[44px] touch-manipulation items-center justify-center rounded-xl text-white/80 hover:bg-white/15"
              >
                <X className="h-5 w-5" aria-hidden="true" />
              </button>
            </div>

            <div className="flex-1 space-y-4 overflow-y-auto overscroll-contain p-5 pb-[calc(1.5rem+env(safe-area-inset-bottom))]">
              {/* Add Category Form */}
              <form
                onSubmit={handleCreateCategoryFromModal}
                className="rounded-xl border border-slate-200 bg-canvas p-4 space-y-3"
              >
                <p className="text-xs font-bold text-slate-800">Tambah Kategori Baru</p>
                {catFormError && (
                  <p className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-medium text-rose-700">
                    {catFormError}
                  </p>
                )}
                <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-12">
                  <div className="sm:col-span-4">
                    <label className="mb-1 block text-xs font-semibold text-slate-700">
                      Kode Klasifikasi
                    </label>
                    <input
                      type="text"
                      required
                      value={newCatCode}
                      onChange={(e) => setNewCatCode(e.target.value)}
                      placeholder="297"
                      className="af-input bg-white font-mono"
                    />
                  </div>
                  <div className="sm:col-span-8">
                    <label className="mb-1 block text-xs font-semibold text-slate-700">
                      Nama Kategori
                    </label>
                    <input
                      type="text"
                      required
                      value={newCatName}
                      onChange={(e) => setNewCatName(e.target.value)}
                      placeholder="Ilmu Syariah & Hukum Islam"
                      className="af-input bg-white"
                    />
                  </div>
                </div>
                <div className="flex justify-end">
                  <button
                    type="submit"
                    disabled={creatingCat}
                    className="af-btn-primary text-xs"
                  >
                    {creatingCat ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                    ) : (
                      <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                    )}
                    {creatingCat ? "Menyimpan..." : "Tambah Kategori"}
                  </button>
                </div>
              </form>

              {/* Dynamic Categories List */}
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <p className="text-xs font-bold text-slate-700">
                    Daftar Kategori Terdaftar ({categoryList.length})
                  </p>
                  {loadingCategories && (
                    <span className="inline-flex items-center gap-1 text-[11px] text-slate-400">
                      <Loader2 className="h-3 w-3 animate-spin" aria-hidden="true" />
                      Menyinkronkan...
                    </span>
                  )}
                </div>

                <ul className="divide-y divide-slate-100 rounded-xl border border-slate-200 bg-white">
                  {categoryList.map((cat) => (
                    <li
                      key={cat.id}
                      className="flex items-center justify-between gap-3 px-3.5 py-2.5 text-xs"
                    >
                      <div className="flex min-w-0 items-center gap-2.5">
                        <span className="shrink-0 rounded-md bg-brand-soft px-2 py-1 font-mono text-[11px] font-bold text-brand-deep">
                          {cat.ddcCode}
                        </span>
                        <div className="min-w-0">
                          <p className="truncate font-semibold text-slate-900">{cat.name}</p>
                          <p className="text-[11px] text-slate-500">
                            {cat.bookCount > 0
                              ? `${cat.bookCount} koleksi aktif`
                              : "Belum digunakan"}
                          </p>
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => setDeleteCatTarget(cat)}
                        className={`shrink-0 rounded-lg border p-1.5 transition-colors ${
                          cat.bookCount > 0
                            ? "border-slate-200 text-slate-400 hover:border-amber-300 hover:bg-amber-50 hover:text-amber-700"
                            : "border-rose-200 text-rose-600 hover:bg-rose-50"
                        }`}
                        title={
                          cat.bookCount > 0
                            ? "Kategori masih digunakan oleh koleksi"
                            : `Hapus ${cat.ddcCode} - ${cat.name}`
                        }
                        aria-label={`Hapus kategori ${cat.name}`}
                      >
                        <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                      </button>
                    </li>
                  ))}
                </ul>
              </div>
            </div>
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

      <ConfirmModal
        open={Boolean(deleteCatTarget)}
        title="Hapus Kategori Katalog?"
        description={
          deleteCatTarget && deleteCatTarget.bookCount > 0
            ? `Kategori "${deleteCatTarget.ddcCode} - ${deleteCatTarget.name}" saat ini masih dipakai oleh ${deleteCatTarget.bookCount} koleksi aktif. Penghapusan akan ditolak sampai koleksi dipindahkan ke kategori lain.`
            : `Kategori "${deleteCatTarget?.ddcCode ?? ""} - ${deleteCatTarget?.name ?? ""}" akan dihapus secara permanen dari daftar klasifikasi. Lanjutkan?`
        }
        confirmLabel="Hapus Kategori"
        variant="danger"
        loading={deletingCat}
        onCancel={() => setDeleteCatTarget(null)}
        onConfirm={confirmDeleteCategory}
      />
    </div>
  );
}
