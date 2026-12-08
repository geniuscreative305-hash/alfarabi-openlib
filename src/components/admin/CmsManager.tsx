"use client";

import { Pencil, Plus, Save, Trash2, X } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import {
  deleteBannerAction,
  deleteEResourceAction,
  deleteEventAction,
  deleteNewsAction,
  deleteOperationalHourAction,
  saveBannerAction,
  saveEResourceAction,
  saveEventAction,
  saveNewsAction,
  saveOperationalHourAction,
} from "@/actions/admin-cms";
import { BlobUploadField } from "@/components/ui/BlobUploadField";
import { ConfirmModal } from "@/components/ui/ConfirmModal";
import { useToast } from "@/components/ui/ToastProvider";
import type {
  Banner,
  EResource,
  LibraryEvent,
  NewsArticle,
  OperationalHour,
} from "@/db/schema";
import { formatDateId } from "@/lib/format";

type SerializedEvent = Omit<LibraryEvent, "eventDate" | "createdAt"> & { eventDate: string };
type SerializedNews = Omit<NewsArticle, "publishedAt"> & { publishedAt: string };

interface CmsManagerProps {
  banners: Banner[];
  events: SerializedEvent[];
  newsList: SerializedNews[];
  hours: OperationalHour[];
  resources: EResource[];
}

type DeleteTarget =
  | { type: "banner"; id: number; label: string }
  | { type: "event"; id: number; label: string }
  | { type: "news"; id: number; label: string }
  | { type: "hour"; id: number; label: string }
  | { type: "resource"; id: number; label: string };

function toJakartaDateTimeLocal(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "2026-12-28T10:00";
  const parts = new Intl.DateTimeFormat("sv-SE", {
    timeZone: "Asia/Jakarta",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  }).formatToParts(date);
  const get = (t: string) => parts.find((p) => p.type === t)?.value ?? "00";
  return `${get("year")}-${get("month")}-${get("day")}T${get("hour")}:${get("minute")}`;
}

function slugifyText(value: string): string {
  return value
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9\s-]+/g, "")
    .replace(/\s+/g, "-")
    .replace(/-+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 100);
}

export function CmsManager({ banners, events, newsList, hours, resources }: CmsManagerProps) {
  const router = useRouter();
  const { notify } = useToast();
  const [tab, setTab] = useState<"banners" | "events" | "news" | "hours" | "resources">("banners");
  const [busy, setBusy] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<DeleteTarget | null>(null);

  // Banner form (create + edit)
  const [editingBannerId, setEditingBannerId] = useState<number | null>(null);
  const [bTitle, setBTitle] = useState("");
  const [bSubtitle, setBSubtitle] = useState("");
  const [bLinkUrl, setBLinkUrl] = useState("/catalog");
  const [bImageUrl, setBImageUrl] = useState("");
  const [bOrder, setBOrder] = useState<number>(banners.length + 1);
  const [bActive, setBActive] = useState(true);

  // Event form (create + edit)
  const [editingEventId, setEditingEventId] = useState<number | null>(null);
  const [evTitle, setEvTitle] = useState("");
  const [evSlug, setEvSlug] = useState("");
  const [evDate, setEvDate] = useState("2026-12-28T10:00");
  const [evLocation, setEvLocation] = useState("");
  const [evDesc, setEvDesc] = useState("");
  const [evStatus, setEvStatus] = useState<"OPEN" | "CLOSED">("OPEN");
  const [evRegUrl, setEvRegUrl] = useState("");
  const [evPosterUrl, setEvPosterUrl] = useState("");

  // News form (create + edit)
  const [editingNewsId, setEditingNewsId] = useState<number | null>(null);
  const [nTitle, setNTitle] = useState("");
  const [nSlug, setNSlug] = useState("");
  const [nExcerpt, setNExcerpt] = useState("");
  const [nContent, setNContent] = useState("");
  const [nImageUrl, setNImageUrl] = useState("");
  const [nPublished, setNPublished] = useState(true);

  // Operational hour create form
  const [hZoneName, setHZoneName] = useState("");
  const [hLocation, setHLocation] = useState("");
  const [hDayType, setHDayType] = useState("Senin - Jumat");
  const [hOpenTime, setHOpenTime] = useState("08:00");
  const [hCloseTime, setHCloseTime] = useState("16:00");
  const [hOverride, setHOverride] = useState<"auto" | "open" | "closed">("auto");

  // E-Resource form (create + edit)
  const [editingResourceId, setEditingResourceId] = useState<number | null>(null);
  const [rName, setRName] = useState("");
  const [rCategory, setRCategory] = useState("");
  const [rLogoText, setRLogoText] = useState("");
  const [rLogoUrl, setRLogoUrl] = useState("");
  const [rUrl, setRUrl] = useState("");
  const [rDesc, setRDesc] = useState("");
  const [rOrder, setROrder] = useState<number>(resources.length + 1);
  const [rActive, setRActive] = useState(true);

  function resetBannerForm() {
    setEditingBannerId(null);
    setBTitle("");
    setBSubtitle("");
    setBLinkUrl("/catalog");
    setBImageUrl("");
    setBOrder(banners.length + 1);
    setBActive(true);
  }

  function startEditBanner(b: Banner) {
    setEditingBannerId(b.id);
    setBTitle(b.title);
    setBSubtitle(b.subtitle);
    setBLinkUrl(b.linkUrl ?? "");
    setBImageUrl(b.imageUrl ?? "");
    setBOrder(b.displayOrder);
    setBActive(b.isActive);
  }

  function resetEventForm() {
    setEditingEventId(null);
    setEvTitle("");
    setEvSlug("");
    setEvDate("2026-12-28T10:00");
    setEvLocation("");
    setEvDesc("");
    setEvStatus("OPEN");
    setEvRegUrl("");
    setEvPosterUrl("");
  }

  function startEditEvent(ev: SerializedEvent) {
    setEditingEventId(ev.id);
    setEvTitle(ev.title);
    setEvSlug(ev.slug);
    setEvDate(toJakartaDateTimeLocal(ev.eventDate));
    setEvLocation(ev.location);
    setEvDesc(ev.description);
    setEvStatus(ev.status);
    setEvRegUrl(ev.registrationUrl ?? "");
    setEvPosterUrl(ev.posterUrl ?? "");
  }

  function resetNewsForm() {
    setEditingNewsId(null);
    setNTitle("");
    setNSlug("");
    setNExcerpt("");
    setNContent("");
    setNImageUrl("");
    setNPublished(true);
  }

  function startEditNews(item: SerializedNews) {
    setEditingNewsId(item.id);
    setNTitle(item.title);
    setNSlug(item.slug);
    setNExcerpt(item.excerpt);
    setNContent(item.content);
    setNImageUrl(item.imageUrl ?? "");
    setNPublished(item.isPublished);
  }

  function resetResourceForm() {
    setEditingResourceId(null);
    setRName("");
    setRCategory("");
    setRLogoText("");
    setRLogoUrl("");
    setRUrl("");
    setRDesc("");
    setROrder(resources.length + 1);
    setRActive(true);
  }

  function startEditResource(r: EResource) {
    setEditingResourceId(r.id);
    setRName(r.name);
    setRCategory(r.category);
    setRLogoText(r.logoText);
    setRLogoUrl(r.logoUrl ?? "");
    setRUrl(r.url);
    setRDesc(r.description);
    setROrder(r.displayOrder);
    setRActive(r.isActive);
  }

  async function runAction(
    fn: () => Promise<{ ok: boolean; message: string }>,
    onOk?: () => void
  ) {
    setBusy(true);
    try {
      const res = await fn();
      notify(res.message, res.ok ? "success" : "error");
      if (res.ok) {
        onOk?.();
        router.refresh();
      }
    } catch {
      notify("Terjadi kesalahan saat menyimpan konten CMS.", "error");
    } finally {
      setBusy(false);
    }
  }

  function handleConfirmDelete() {
    if (!deleteTarget) return;
    const current = deleteTarget;
    if (current.type === "banner") {
      void runAction(
        () => deleteBannerAction(current.id),
        () => {
          if (editingBannerId === current.id) resetBannerForm();
          setDeleteTarget(null);
        }
      );
    } else if (current.type === "event") {
      void runAction(
        () => deleteEventAction(current.id),
        () => {
          if (editingEventId === current.id) resetEventForm();
          setDeleteTarget(null);
        }
      );
    } else if (current.type === "news") {
      void runAction(
        () => deleteNewsAction(current.id),
        () => {
          if (editingNewsId === current.id) resetNewsForm();
          setDeleteTarget(null);
        }
      );
    } else if (current.type === "hour") {
      void runAction(
        () => deleteOperationalHourAction(current.id),
        () => setDeleteTarget(null)
      );
    } else if (current.type === "resource") {
      void runAction(
        () => deleteEResourceAction(current.id),
        () => {
          if (editingResourceId === current.id) resetResourceForm();
          setDeleteTarget(null);
        }
      );
    }
  }

  const deleteModalCopy: Record<
    DeleteTarget["type"],
    { title: string; confirmLabel: string; noun: string }
  > = {
    banner: { title: "Hapus Banner", confirmLabel: "Hapus Banner", noun: "banner" },
    event: { title: "Hapus Agenda / Event", confirmLabel: "Hapus Event", noun: "agenda" },
    news: { title: "Hapus Artikel Berita", confirmLabel: "Hapus Berita", noun: "artikel berita" },
    hour: {
      title: "Hapus Zona Layanan",
      confirmLabel: "Hapus Layanan",
      noun: "zona layanan operasional",
    },
    resource: { title: "Hapus E-Resource", confirmLabel: "Hapus E-Resource", noun: "E-Resource" },
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap gap-2">
        {[
          { key: "banners" as const, label: `Banner (${banners.length})` },
          { key: "events" as const, label: `Event (${events.length})` },
          { key: "news" as const, label: `Berita (${newsList.length})` },
          { key: "hours" as const, label: `Jam Operasional (${hours.length})` },
          { key: "resources" as const, label: `E-Resources (${resources.length})` },
        ].map((item) => (
          <button
            key={item.key}
            type="button"
            onClick={() => setTab(item.key)}
            className={`min-h-[40px] rounded-xl px-4 py-2 text-xs font-semibold transition-colors touch-manipulation ${
              tab === item.key
                ? "bg-brand-deep text-white"
                : "border border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
            }`}
          >
            {item.label}
          </button>
        ))}
      </div>

      {/* BANNERS */}
      {tab === "banners" && (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              void runAction(
                () =>
                  saveBannerAction({
                    ...(editingBannerId ? { id: editingBannerId } : {}),
                    title: bTitle,
                    subtitle: bSubtitle,
                    linkUrl: bLinkUrl || null,
                    imageUrl: bImageUrl || null,
                    displayOrder: bOrder,
                    isActive: bActive,
                  }),
                () => resetBannerForm()
              );
            }}
            className="af-card space-y-3 p-5 lg:col-span-5"
          >
            <div className="flex items-center justify-between gap-2">
              <h2 className="font-heading text-base font-bold text-slate-900">
                {editingBannerId ? "Edit Banner" : "Tambah Banner Baru"}
              </h2>
              {editingBannerId && (
                <button
                  type="button"
                  onClick={resetBannerForm}
                  className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1 text-xs font-semibold text-slate-600 hover:bg-slate-50"
                >
                  <X className="h-3.5 w-3.5" aria-hidden="true" />
                  Batal
                </button>
              )}
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">
                Judul Pengumuman <span className="text-rose-600">*</span>
              </label>
              <input
                type="text"
                required
                value={bTitle}
                onChange={(e) => setBTitle(e.target.value)}
                placeholder="Judul pengumuman"
                className="af-input"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">
                Subjudul / Keterangan Ringkas
              </label>
              <textarea
                rows={2}
                value={bSubtitle}
                onChange={(e) => setBSubtitle(e.target.value)}
                placeholder="Subjudul / keterangan ringkas"
                className="af-input"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">
                Tautan Tombol
              </label>
              <input
                type="text"
                value={bLinkUrl}
                onChange={(e) => setBLinkUrl(e.target.value)}
                placeholder="Tautan (/catalog atau https://...)"
                className="af-input"
              />
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  Urutan Tampil
                </label>
                <input
                  type="number"
                  min={0}
                  max={999}
                  value={bOrder}
                  onChange={(e) => setBOrder(Number(e.target.value) || 0)}
                  className="af-input font-mono"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">Status</label>
                <select
                  value={bActive ? "active" : "inactive"}
                  onChange={(e) => setBActive(e.target.value === "active")}
                  className="af-input"
                >
                  <option value="active">Aktif</option>
                  <option value="inactive">Nonaktif</option>
                </select>
              </div>
            </div>

            <BlobUploadField
              scope="cms-banner"
              label="Gambar Background Banner (Opsional)"
              helperText="Disarankan rasio melebar 16:5 atau 21:6 (PNG/JPG/WebP, maks. 5 MB)"
              value={bImageUrl}
              onChange={setBImageUrl}
            />

            <button type="submit" disabled={busy} className="af-btn-primary w-full">
              {editingBannerId ? (
                <>
                  <Save className="h-4 w-4" aria-hidden="true" />
                  Simpan Perubahan Banner
                </>
              ) : (
                <>
                  <Plus className="h-4 w-4" aria-hidden="true" />
                  Simpan Banner
                </>
              )}
            </button>
          </form>

          <div className="space-y-2.5 lg:col-span-7">
            {banners.length === 0 ? (
              <div className="af-card p-6 text-center text-xs text-slate-500">
                Belum ada banner terdaftar. Tambahkan banner baru melalui formulir di samping.
              </div>
            ) : (
              banners.map((b) => (
                <div
                  key={b.id}
                  className={`af-card flex items-start justify-between gap-3 p-4 transition-all ${
                    editingBannerId === b.id ? "ring-2 ring-brand-deep" : ""
                  }`}
                >
                  <div className="flex min-w-0 flex-1 items-start gap-3">
                    {b.imageUrl && (
                      <div className="h-14 w-24 shrink-0 overflow-hidden rounded-lg border border-slate-200 bg-slate-100">
                        <img
                          src={b.imageUrl}
                          alt={b.title}
                          className="h-full w-full object-cover"
                        />
                      </div>
                    )}
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="rounded-md bg-slate-100 px-1.5 py-0.5 font-mono text-[10px] font-bold text-slate-600">
                          #{b.displayOrder}
                        </span>
                        <span
                          className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                            b.isActive
                              ? "bg-emerald-50 text-emerald-700"
                              : "bg-slate-100 text-slate-500"
                          }`}
                        >
                          {b.isActive ? "Aktif" : "Nonaktif"}
                        </span>
                      </div>
                      <p className="mt-1 font-heading text-sm font-bold text-slate-900">
                        {b.title}
                      </p>
                      {b.subtitle && (
                        <p className="mt-0.5 line-clamp-2 text-xs text-slate-600">{b.subtitle}</p>
                      )}
                      <p className="mt-1 truncate font-mono text-[11px] text-slate-400">
                        Link: {b.linkUrl ?? "-"}
                      </p>
                    </div>
                  </div>

                  <div className="flex shrink-0 items-center gap-1.5">
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => startEditBanner(b)}
                      aria-label={`Edit banner ${b.title}`}
                      className="flex h-10 w-10 items-center justify-center rounded-lg border border-slate-200 text-slate-700 hover:border-brand hover:bg-brand-soft/40 hover:text-brand-deep"
                    >
                      <Pencil className="h-4 w-4" aria-hidden="true" />
                    </button>
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() =>
                        setDeleteTarget({ type: "banner", id: b.id, label: b.title })
                      }
                      aria-label={`Hapus banner ${b.title}`}
                      className="flex h-10 w-10 items-center justify-center rounded-lg border border-rose-200 text-rose-600 hover:bg-rose-50"
                    >
                      <Trash2 className="h-4 w-4" aria-hidden="true" />
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      )}

      {/* EVENTS */}
      {tab === "events" && (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              void runAction(
                () =>
                  saveEventAction({
                    ...(editingEventId ? { id: editingEventId } : {}),
                    title: evTitle,
                    slug: evSlug,
                    eventDate: evDate,
                    location: evLocation,
                    description: evDesc,
                    status: evStatus,
                    registrationUrl: evRegUrl || null,
                    posterUrl: evPosterUrl || null,
                  }),
                () => resetEventForm()
              );
            }}
            className="af-card space-y-3 p-5 lg:col-span-5"
          >
            <div className="flex items-center justify-between gap-2">
              <h2 className="font-heading text-base font-bold text-slate-900">
                {editingEventId ? "Edit Agenda / Event" : "Tambah Agenda / Event"}
              </h2>
              {editingEventId && (
                <button
                  type="button"
                  onClick={resetEventForm}
                  className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1 text-xs font-semibold text-slate-600 hover:bg-slate-50"
                >
                  <X className="h-3.5 w-3.5" aria-hidden="true" />
                  Batal
                </button>
              )}
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">
                Judul Acara <span className="text-rose-600">*</span>
              </label>
              <input
                type="text"
                required
                value={evTitle}
                onChange={(e) => {
                  const val = e.target.value;
                  setEvTitle(val);
                  if (!editingEventId && (!evSlug || evSlug === slugifyText(evTitle))) {
                    setEvSlug(slugifyText(val));
                  }
                }}
                placeholder="Judul acara"
                className="af-input"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">
                Slug URL <span className="text-rose-600">*</span>
              </label>
              <input
                type="text"
                required
                value={evSlug}
                onChange={(e) => setEvSlug(e.target.value)}
                placeholder="slug-acara-2026"
                className="af-input font-mono"
              />
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  Tanggal &amp; Jam
                </label>
                <input
                  type="datetime-local"
                  required
                  value={evDate}
                  onChange={(e) => setEvDate(e.target.value)}
                  className="af-input text-xs"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">Status</label>
                <select
                  value={evStatus}
                  onChange={(e) => setEvStatus(e.target.value as "OPEN" | "CLOSED")}
                  className="af-input"
                >
                  <option value="OPEN">OPEN</option>
                  <option value="CLOSED">CLOSED</option>
                </select>
              </div>
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">
                Lokasi Kegiatan <span className="text-rose-600">*</span>
              </label>
              <input
                type="text"
                required
                value={evLocation}
                onChange={(e) => setEvLocation(e.target.value)}
                placeholder="Lokasi kegiatan"
                className="af-input"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">
                URL Pendaftaran (Opsional)
              </label>
              <input
                type="url"
                value={evRegUrl}
                onChange={(e) => setEvRegUrl(e.target.value)}
                placeholder="https://..."
                className="af-input"
              />
            </div>

            <BlobUploadField
              scope="cms-event"
              label="Poster Agenda / Event (Opsional)"
              helperText="Unggah poster kegiatan PNG/JPG/WebP ke Vercel Blob (maks. 5 MB)"
              value={evPosterUrl}
              onChange={setEvPosterUrl}
            />

            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">
                Deskripsi Kegiatan <span className="text-rose-600">*</span>
              </label>
              <textarea
                rows={3}
                required
                minLength={10}
                value={evDesc}
                onChange={(e) => setEvDesc(e.target.value)}
                placeholder="Deskripsi singkat kegiatan"
                className="af-input"
              />
            </div>

            <button type="submit" disabled={busy} className="af-btn-primary w-full">
              {editingEventId ? (
                <>
                  <Save className="h-4 w-4" aria-hidden="true" />
                  Simpan Perubahan Event
                </>
              ) : (
                <>
                  <Plus className="h-4 w-4" aria-hidden="true" />
                  Terbitkan Event
                </>
              )}
            </button>
          </form>

          <div className="space-y-2.5 lg:col-span-7">
            {events.length === 0 ? (
              <div className="af-card p-6 text-center text-xs text-slate-500">
                Belum ada agenda atau event. Tambahkan acara baru melalui formulir di samping.
              </div>
            ) : (
              events.map((ev) => (
                <div
                  key={ev.id}
                  className={`af-card flex items-start justify-between gap-3 p-4 transition-all ${
                    editingEventId === ev.id ? "ring-2 ring-brand-deep" : ""
                  }`}
                >
                  <div className="flex min-w-0 flex-1 items-start gap-3">
                    {ev.posterUrl && (
                      <div className="h-14 w-16 shrink-0 overflow-hidden rounded-lg border border-slate-200 bg-slate-100">
                        <img
                          src={ev.posterUrl}
                          alt={ev.title}
                          className="h-full w-full object-cover"
                        />
                      </div>
                    )}
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span
                          className={`rounded-full px-2 py-0.5 text-[11px] font-bold ${
                            ev.status === "OPEN"
                              ? "bg-emerald-50 text-emerald-700"
                              : "bg-rose-50 text-rose-700"
                          }`}
                        >
                          {ev.status}
                        </span>
                        <span className="font-mono text-xs text-slate-500">
                          {formatDateId(ev.eventDate)}
                        </span>
                      </div>
                      <p className="mt-1 font-heading text-sm font-bold text-slate-900">
                        {ev.title}
                      </p>
                      <p className="text-xs text-slate-500">{ev.location}</p>
                    </div>
                  </div>

                  <div className="flex shrink-0 items-center gap-1.5">
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => startEditEvent(ev)}
                      aria-label={`Edit event ${ev.title}`}
                      className="flex h-10 w-10 items-center justify-center rounded-lg border border-slate-200 text-slate-700 hover:border-brand hover:bg-brand-soft/40 hover:text-brand-deep"
                    >
                      <Pencil className="h-4 w-4" aria-hidden="true" />
                    </button>
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() =>
                        setDeleteTarget({ type: "event", id: ev.id, label: ev.title })
                      }
                      aria-label={`Hapus event ${ev.title}`}
                      className="flex h-10 w-10 items-center justify-center rounded-lg border border-rose-200 text-rose-600 hover:bg-rose-50"
                    >
                      <Trash2 className="h-4 w-4" aria-hidden="true" />
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      )}

      {/* NEWS */}
      {tab === "news" && (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              void runAction(
                () =>
                  saveNewsAction({
                    ...(editingNewsId ? { id: editingNewsId } : {}),
                    title: nTitle,
                    slug: nSlug,
                    excerpt: nExcerpt,
                    content: nContent,
                    imageUrl: nImageUrl || null,
                    isPublished: nPublished,
                  }),
                () => resetNewsForm()
              );
            }}
            className="af-card space-y-3 p-5 lg:col-span-5"
          >
            <div className="flex items-center justify-between gap-2">
              <h2 className="font-heading text-base font-bold text-slate-900">
                {editingNewsId ? "Edit Artikel Berita" : "Tulis Berita Baru"}
              </h2>
              {editingNewsId && (
                <button
                  type="button"
                  onClick={resetNewsForm}
                  className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1 text-xs font-semibold text-slate-600 hover:bg-slate-50"
                >
                  <X className="h-3.5 w-3.5" aria-hidden="true" />
                  Batal
                </button>
              )}
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">
                Judul Berita <span className="text-rose-600">*</span>
              </label>
              <input
                type="text"
                required
                value={nTitle}
                onChange={(e) => {
                  const val = e.target.value;
                  setNTitle(val);
                  if (!editingNewsId && (!nSlug || nSlug === slugifyText(nTitle))) {
                    setNSlug(slugifyText(val));
                  }
                }}
                placeholder="Judul berita"
                className="af-input"
              />
            </div>

            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
              <div className="sm:col-span-2">
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  Slug URL <span className="text-rose-600">*</span>
                </label>
                <input
                  type="text"
                  required
                  value={nSlug}
                  onChange={(e) => setNSlug(e.target.value)}
                  placeholder="slug-berita-terbaru"
                  className="af-input font-mono"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">Status</label>
                <select
                  value={nPublished ? "published" : "draft"}
                  onChange={(e) => setNPublished(e.target.value === "published")}
                  className="af-input"
                >
                  <option value="published">Terbit</option>
                  <option value="draft">Draft</option>
                </select>
              </div>
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">
                Ringkasan (1-2 kalimat) <span className="text-rose-600">*</span>
              </label>
              <textarea
                rows={2}
                required
                minLength={10}
                value={nExcerpt}
                onChange={(e) => setNExcerpt(e.target.value)}
                placeholder="Ringkasan (1-2 kalimat)"
                className="af-input"
              />
            </div>

            <BlobUploadField
              scope="cms-news"
              label="Gambar Utama Berita (Opsional)"
              helperText="Unggah foto berita PNG/JPG/WebP ke Vercel Blob (maks. 5 MB)"
              value={nImageUrl}
              onChange={setNImageUrl}
            />

            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">
                Isi Berita Lengkap <span className="text-rose-600">*</span>
              </label>
              <textarea
                rows={5}
                required
                minLength={20}
                value={nContent}
                onChange={(e) => setNContent(e.target.value)}
                placeholder="Isi berita lengkap..."
                className="af-input"
              />
            </div>

            <button type="submit" disabled={busy} className="af-btn-primary w-full">
              {editingNewsId ? (
                <>
                  <Save className="h-4 w-4" aria-hidden="true" />
                  Simpan Perubahan Berita
                </>
              ) : (
                <>
                  <Plus className="h-4 w-4" aria-hidden="true" />
                  Publikasikan Berita
                </>
              )}
            </button>
          </form>

          <div className="space-y-2.5 lg:col-span-7">
            {newsList.length === 0 ? (
              <div className="af-card p-6 text-center text-xs text-slate-500">
                Belum ada artikel berita. Tulis berita baru melalui formulir di samping.
              </div>
            ) : (
              newsList.map((item) => (
                <div
                  key={item.id}
                  className={`af-card flex items-start justify-between gap-3 p-4 transition-all ${
                    editingNewsId === item.id ? "ring-2 ring-brand-deep" : ""
                  }`}
                >
                  <div className="flex min-w-0 flex-1 items-start gap-3">
                    {item.imageUrl && (
                      <div className="h-14 w-20 shrink-0 overflow-hidden rounded-lg border border-slate-200 bg-slate-100">
                        <img
                          src={item.imageUrl}
                          alt={item.title}
                          className="h-full w-full object-cover"
                        />
                      </div>
                    )}
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2">
                        <span
                          className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                            item.isPublished
                              ? "bg-emerald-50 text-emerald-700"
                              : "bg-amber-50 text-amber-700"
                          }`}
                        >
                          {item.isPublished ? "Terbit" : "Draft"}
                        </span>
                        <span className="font-mono text-[11px] text-slate-400">
                          {formatDateId(item.publishedAt)}
                        </span>
                      </div>
                      <p className="mt-1 font-heading text-sm font-bold text-slate-900">
                        {item.title}
                      </p>
                      <p className="mt-0.5 line-clamp-2 text-xs text-slate-600">{item.excerpt}</p>
                      <p className="mt-1 truncate font-mono text-[11px] text-slate-400">
                        /{item.slug} &middot; {item.viewCount} dilihat
                      </p>
                    </div>
                  </div>

                  <div className="flex shrink-0 items-center gap-1.5">
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => startEditNews(item)}
                      aria-label={`Edit berita ${item.title}`}
                      className="flex h-10 w-10 items-center justify-center rounded-lg border border-slate-200 text-slate-700 hover:border-brand hover:bg-brand-soft/40 hover:text-brand-deep"
                    >
                      <Pencil className="h-4 w-4" aria-hidden="true" />
                    </button>
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() =>
                        setDeleteTarget({ type: "news", id: item.id, label: item.title })
                      }
                      aria-label={`Hapus berita ${item.title}`}
                      className="flex h-10 w-10 items-center justify-center rounded-lg border border-rose-200 text-rose-600 hover:bg-rose-50"
                    >
                      <Trash2 className="h-4 w-4" aria-hidden="true" />
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      )}

      {/* OPERATIONAL HOURS / LAYANAN */}
      {tab === "hours" && (
        <div className="space-y-5">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              void runAction(
                () =>
                  saveOperationalHourAction({
                    zoneName: hZoneName,
                    locationLabel: hLocation,
                    dayType: hDayType,
                    openTime: hOpenTime,
                    closeTime: hCloseTime,
                    isOpenOverride: hOverride === "auto" ? null : hOverride === "open",
                    displayOrder: hours.length + 1,
                  }),
                () => {
                  setHZoneName("");
                  setHLocation("");
                  setHDayType("Senin - Jumat");
                  setHOpenTime("08:00");
                  setHCloseTime("16:00");
                  setHOverride("auto");
                }
              );
            }}
            className="af-card space-y-3 p-5"
          >
            <h2 className="font-heading text-base font-bold text-slate-900">
              Tambah Layanan / Zona Jam Operasional Baru
            </h2>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-12">
              <div className="sm:col-span-4">
                <label className="mb-1 block text-xs font-semibold text-slate-600">
                  Nama Zona / Layanan
                </label>
                <input
                  type="text"
                  required
                  minLength={2}
                  value={hZoneName}
                  onChange={(e) => setHZoneName(e.target.value)}
                  placeholder="Contoh: Ruang Baca Utama"
                  className="af-input py-2 text-xs"
                />
              </div>
              <div className="sm:col-span-4">
                <label className="mb-1 block text-xs font-semibold text-slate-600">Lokasi</label>
                <input
                  type="text"
                  required
                  minLength={2}
                  value={hLocation}
                  onChange={(e) => setHLocation(e.target.value)}
                  placeholder="Contoh: Gedung A, Lantai 1"
                  className="af-input py-2 text-xs"
                />
              </div>
              <div className="sm:col-span-4">
                <label className="mb-1 block text-xs font-semibold text-slate-600">
                  Hari Operasional
                </label>
                <input
                  type="text"
                  required
                  minLength={2}
                  value={hDayType}
                  onChange={(e) => setHDayType(e.target.value)}
                  placeholder="Senin - Sabtu"
                  className="af-input py-2 text-xs"
                />
              </div>
              <div className="sm:col-span-3">
                <label className="mb-1 block text-xs font-semibold text-slate-600">Jam Buka</label>
                <input
                  type="time"
                  required
                  value={hOpenTime}
                  onChange={(e) => setHOpenTime(e.target.value)}
                  className="af-input py-2 font-mono text-xs"
                />
              </div>
              <div className="sm:col-span-3">
                <label className="mb-1 block text-xs font-semibold text-slate-600">Jam Tutup</label>
                <input
                  type="time"
                  required
                  value={hCloseTime}
                  onChange={(e) => setHCloseTime(e.target.value)}
                  className="af-input py-2 font-mono text-xs"
                />
              </div>
              <div className="sm:col-span-3">
                <label className="mb-1 block text-xs font-semibold text-slate-600">Status</label>
                <select
                  value={hOverride}
                  onChange={(e) => setHOverride(e.target.value as "auto" | "open" | "closed")}
                  className="af-input py-2 text-xs"
                >
                  <option value="auto">Otomatis WIB</option>
                  <option value="open">Paksa BUKA</option>
                  <option value="closed">Paksa TUTUP</option>
                </select>
              </div>
              <div className="flex items-end sm:col-span-3">
                <button type="submit" disabled={busy} className="af-btn-primary w-full py-2 text-xs">
                  <Plus className="h-4 w-4" aria-hidden="true" />
                  Tambah Layanan
                </button>
              </div>
            </div>
          </form>

          <div className="space-y-3">
            {hours.length === 0 ? (
              <div className="af-card p-6 text-center text-xs text-slate-500">
                Belum ada zona layanan terdaftar. Tambahkan layanan baru melalui formulir di atas.
              </div>
            ) : (
              hours.map((zone) => (
                <OperationalHourRowEditor
                  key={zone.id}
                  zone={zone}
                  busy={busy}
                  onSave={(payload) => void runAction(() => saveOperationalHourAction(payload))}
                  onRequestDelete={() =>
                    setDeleteTarget({ type: "hour", id: zone.id, label: zone.zoneName })
                  }
                />
              ))
            )}
          </div>
        </div>
      )}

      {/* E-RESOURCES */}
      {tab === "resources" && (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              void runAction(
                () =>
                  saveEResourceAction({
                    ...(editingResourceId ? { id: editingResourceId } : {}),
                    name: rName,
                    category: rCategory,
                    logoText: rLogoText,
                    logoUrl: rLogoUrl || null,
                    url: rUrl,
                    description: rDesc,
                    isActive: rActive,
                    displayOrder: rOrder,
                  }),
                () => resetResourceForm()
              );
            }}
            className="af-card space-y-3 p-5 lg:col-span-5"
          >
            <div className="flex items-center justify-between gap-2">
              <h2 className="font-heading text-base font-bold text-slate-900">
                {editingResourceId ? "Edit E-Resource" : "Tambah E-Resource"}
              </h2>
              {editingResourceId && (
                <button
                  type="button"
                  onClick={resetResourceForm}
                  className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1 text-xs font-semibold text-slate-600 hover:bg-slate-50"
                >
                  <X className="h-3.5 w-3.5" aria-hidden="true" />
                  Batal
                </button>
              )}
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">
                Nama Portal / Basis Data <span className="text-rose-600">*</span>
              </label>
              <input
                type="text"
                required
                value={rName}
                onChange={(e) => setRName(e.target.value)}
                placeholder="Contoh: Scopus, Garuda Kemdikbud"
                className="af-input"
              />
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  Kategori <span className="text-rose-600">*</span>
                </label>
                <input
                  type="text"
                  required
                  value={rCategory}
                  onChange={(e) => setRCategory(e.target.value)}
                  placeholder="Jurnal Internasional"
                  className="af-input"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  Inisial Cadangan <span className="text-rose-600">*</span>
                </label>
                <input
                  type="text"
                  required
                  minLength={2}
                  maxLength={6}
                  value={rLogoText}
                  onChange={(e) => setRLogoText(e.target.value)}
                  placeholder="SCOPUS"
                  className="af-input font-mono uppercase"
                />
              </div>
            </div>

            <BlobUploadField
              scope="cms-eresource"
              label="Logo Resmi Portal (Opsional - PNG/SVG/WebP)"
              helperText="Unggah logo asli Scopus, Garuda, SINTA, DOAJ, dll. (maks. 2 MB). Jika kosong, inisial huruf dipakai."
              value={rLogoUrl}
              onChange={setRLogoUrl}
            />

            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">
                Tautan Portal (https://) <span className="text-rose-600">*</span>
              </label>
              <input
                type="url"
                required
                value={rUrl}
                onChange={(e) => setRUrl(e.target.value)}
                placeholder="https://www.scopus.com"
                className="af-input"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">
                Deskripsi Singkat
              </label>
              <textarea
                rows={2}
                value={rDesc}
                onChange={(e) => setRDesc(e.target.value)}
                placeholder="Deskripsi singkat basis data ilmiah"
                className="af-input"
              />
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  Urutan Tampil
                </label>
                <input
                  type="number"
                  min={0}
                  max={999}
                  value={rOrder}
                  onChange={(e) => setROrder(Number(e.target.value) || 0)}
                  className="af-input font-mono"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">Status</label>
                <select
                  value={rActive ? "active" : "inactive"}
                  onChange={(e) => setRActive(e.target.value === "active")}
                  className="af-input"
                >
                  <option value="active">Aktif</option>
                  <option value="inactive">Nonaktif</option>
                </select>
              </div>
            </div>

            <button type="submit" disabled={busy} className="af-btn-primary w-full">
              {editingResourceId ? (
                <>
                  <Save className="h-4 w-4" aria-hidden="true" />
                  Simpan Perubahan E-Resource
                </>
              ) : (
                <>
                  <Plus className="h-4 w-4" aria-hidden="true" />
                  Simpan E-Resource
                </>
              )}
            </button>
          </form>

          <div className="space-y-2.5 lg:col-span-7">
            {resources.length === 0 ? (
              <div className="af-card p-6 text-center text-xs text-slate-500">
                Belum ada E-Resource terdaftar. Tambahkan portal jurnal melalui formulir di samping.
              </div>
            ) : (
              resources.map((r) => (
                <div
                  key={r.id}
                  className={`af-card flex items-start justify-between gap-3 p-4 transition-all ${
                    editingResourceId === r.id ? "ring-2 ring-brand-deep" : ""
                  }`}
                >
                  <div className="flex min-w-0 flex-1 items-start gap-3">
                    {r.logoUrl ? (
                      <span className="flex h-11 w-11 shrink-0 items-center justify-center overflow-hidden rounded-xl border border-slate-200 bg-white p-1.5">
                        <img
                          src={r.logoUrl}
                          alt={`Logo ${r.name}`}
                          className="h-full w-full object-contain"
                        />
                      </span>
                    ) : (
                      <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-brand-deep font-mono text-xs font-extrabold text-white">
                        {r.logoText}
                      </span>
                    )}

                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <p className="font-heading text-sm font-bold text-slate-900">{r.name}</p>
                        <span
                          className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                            r.isActive
                              ? "bg-emerald-50 text-emerald-700"
                              : "bg-slate-100 text-slate-500"
                          }`}
                        >
                          {r.isActive ? "Aktif" : "Nonaktif"}
                        </span>
                      </div>
                      <p className="text-xs font-semibold text-brand-deep">{r.category}</p>
                      <p className="mt-0.5 truncate font-mono text-[11px] text-slate-500">
                        {r.url}
                      </p>
                    </div>
                  </div>

                  <div className="flex shrink-0 items-center gap-1.5">
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => startEditResource(r)}
                      aria-label={`Edit ${r.name}`}
                      className="flex h-10 w-10 items-center justify-center rounded-lg border border-slate-200 text-slate-700 hover:border-brand hover:bg-brand-soft/40 hover:text-brand-deep"
                    >
                      <Pencil className="h-4 w-4" aria-hidden="true" />
                    </button>
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() =>
                        setDeleteTarget({ type: "resource", id: r.id, label: r.name })
                      }
                      aria-label={`Hapus ${r.name}`}
                      className="flex h-10 w-10 items-center justify-center rounded-lg border border-rose-200 text-rose-600 hover:bg-rose-50"
                    >
                      <Trash2 className="h-4 w-4" aria-hidden="true" />
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      )}

      <ConfirmModal
        open={Boolean(deleteTarget)}
        title={deleteTarget ? deleteModalCopy[deleteTarget.type].title : "Konfirmasi Hapus"}
        description={
          deleteTarget
            ? `Hapus ${deleteModalCopy[deleteTarget.type].noun} "${deleteTarget.label}" dari portal? Tindakan ini tidak dapat dibatalkan.`
            : ""
        }
        confirmLabel={deleteTarget ? deleteModalCopy[deleteTarget.type].confirmLabel : "Hapus"}
        variant="danger"
        loading={busy}
        onCancel={() => setDeleteTarget(null)}
        onConfirm={handleConfirmDelete}
      />
    </div>
  );
}

function OperationalHourRowEditor({
  zone,
  busy,
  onSave,
  onRequestDelete,
}: {
  zone: OperationalHour;
  busy: boolean;
  onSave: (payload: Record<string, unknown>) => void;
  onRequestDelete: () => void;
}) {
  const [zoneName, setZoneName] = useState(zone.zoneName);
  const [locationLabel, setLocationLabel] = useState(zone.locationLabel);
  const [dayType, setDayType] = useState(zone.dayType);
  const [openTime, setOpenTime] = useState(zone.openTime);
  const [closeTime, setCloseTime] = useState(zone.closeTime);
  const [overrideVal, setOverrideVal] = useState<string>(
    zone.isOpenOverride === null ? "auto" : zone.isOpenOverride ? "open" : "closed"
  );

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        onSave({
          id: zone.id,
          zoneName,
          locationLabel,
          dayType,
          openTime,
          closeTime,
          isOpenOverride: overrideVal === "auto" ? null : overrideVal === "open",
          displayOrder: zone.displayOrder,
        });
      }}
      className="af-card space-y-3 p-4"
    >
      <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-12">
        <div className="sm:col-span-4">
          <label className="mb-1 block text-[11px] font-semibold text-slate-500">
            Nama Zona / Layanan
          </label>
          <input
            type="text"
            required
            minLength={2}
            value={zoneName}
            onChange={(e) => setZoneName(e.target.value)}
            className="af-input py-1.5 text-xs font-semibold"
          />
        </div>
        <div className="sm:col-span-4">
          <label className="mb-1 block text-[11px] font-semibold text-slate-500">Lokasi</label>
          <input
            type="text"
            required
            minLength={2}
            value={locationLabel}
            onChange={(e) => setLocationLabel(e.target.value)}
            className="af-input py-1.5 text-xs"
          />
        </div>
        <div className="sm:col-span-4">
          <label className="mb-1 block text-[11px] font-semibold text-slate-500">
            Hari Operasional
          </label>
          <input
            type="text"
            required
            minLength={2}
            value={dayType}
            onChange={(e) => setDayType(e.target.value)}
            className="af-input py-1.5 text-xs"
          />
        </div>
      </div>

      <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-12 sm:items-end">
        <div className="sm:col-span-3">
          <label className="mb-1 block text-[11px] font-semibold text-slate-500">Jam Buka</label>
          <input
            type="time"
            required
            value={openTime}
            onChange={(e) => setOpenTime(e.target.value)}
            className="af-input py-1.5 font-mono text-xs"
          />
        </div>
        <div className="sm:col-span-3">
          <label className="mb-1 block text-[11px] font-semibold text-slate-500">Jam Tutup</label>
          <input
            type="time"
            required
            value={closeTime}
            onChange={(e) => setCloseTime(e.target.value)}
            className="af-input py-1.5 font-mono text-xs"
          />
        </div>
        <div className="col-span-2 sm:col-span-3">
          <label className="mb-1 block text-[11px] font-semibold text-slate-500">Status</label>
          <select
            value={overrideVal}
            onChange={(e) => setOverrideVal(e.target.value)}
            className="af-input py-1.5 text-xs"
          >
            <option value="auto">Otomatis WIB</option>
            <option value="open">Paksa BUKA</option>
            <option value="closed">Paksa TUTUP</option>
          </select>
        </div>
        <div className="col-span-2 flex items-center gap-2 sm:col-span-3 sm:justify-end">
          <button
            type="submit"
            disabled={busy}
            className="af-btn-primary flex-1 py-2 text-xs sm:flex-none"
          >
            <Save className="h-3.5 w-3.5" aria-hidden="true" />
            Simpan
          </button>
          <button
            type="button"
            disabled={busy}
            onClick={onRequestDelete}
            aria-label={`Hapus zona ${zone.zoneName}`}
            className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-rose-200 text-rose-600 hover:bg-rose-50"
          >
            <Trash2 className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>
      </div>
    </form>
  );
}
