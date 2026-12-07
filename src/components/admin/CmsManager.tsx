"use client";

import { Plus, Save, Trash2 } from "lucide-react";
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

interface CmsManagerProps {
  banners: Banner[];
  events: Array<Omit<LibraryEvent, "eventDate" | "createdAt"> & { eventDate: string }>;
  newsList: Array<Omit<NewsArticle, "publishedAt"> & { publishedAt: string }>;
  hours: OperationalHour[];
  resources: EResource[];
}

export function CmsManager({ banners, events, newsList, hours, resources }: CmsManagerProps) {
  const router = useRouter();
  const { notify } = useToast();
  const [tab, setTab] = useState<"banners" | "events" | "news" | "hours" | "resources">("banners");
  const [busy, setBusy] = useState(false);

  // Banner form
  const [bTitle, setBTitle] = useState("");
  const [bSubtitle, setBSubtitle] = useState("");
  const [bLinkUrl, setBLinkUrl] = useState("/catalog");
  const [bImageUrl, setBImageUrl] = useState("");

  // Event form
  const [evTitle, setEvTitle] = useState("");
  const [evSlug, setEvSlug] = useState("");
  const [evDate, setEvDate] = useState("2026-12-28T10:00");
  const [evLocation, setEvLocation] = useState("");
  const [evDesc, setEvDesc] = useState("");
  const [evStatus, setEvStatus] = useState<"OPEN" | "CLOSED">("OPEN");
  const [evRegUrl, setEvRegUrl] = useState("");
  const [evPosterUrl, setEvPosterUrl] = useState("");

  // News form
  const [nTitle, setNTitle] = useState("");
  const [nSlug, setNSlug] = useState("");
  const [nExcerpt, setNExcerpt] = useState("");
  const [nContent, setNContent] = useState("");
  const [nImageUrl, setNImageUrl] = useState("");

  // E-Resource form
  const [rName, setRName] = useState("");
  const [rCategory, setRCategory] = useState("");
  const [rLogoText, setRLogoText] = useState("");
  const [rUrl, setRUrl] = useState("");
  const [rDesc, setRDesc] = useState("");

  // Operational hour create form & delete confirm
  const [hZoneName, setHZoneName] = useState("");
  const [hLocation, setHLocation] = useState("");
  const [hDayType, setHDayType] = useState("Senin - Jumat");
  const [hOpenTime, setHOpenTime] = useState("08:00");
  const [hCloseTime, setHCloseTime] = useState("16:00");
  const [hOverride, setHOverride] = useState<"auto" | "open" | "closed">("auto");
  const [deleteHourTarget, setDeleteHourTarget] = useState<OperationalHour | null>(null);

  async function runAction(fn: () => Promise<{ ok: boolean; message: string }>, onOk?: () => void) {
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
            className={`rounded-xl px-4 py-2 text-xs font-semibold transition-colors ${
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
                    title: bTitle,
                    subtitle: bSubtitle,
                    linkUrl: bLinkUrl,
                    imageUrl: bImageUrl || null,
                    displayOrder: banners.length + 1,
                    isActive: true,
                  }),
                () => {
                  setBTitle("");
                  setBSubtitle("");
                  setBImageUrl("");
                }
              );
            }}
            className="af-card p-5 space-y-3 lg:col-span-5"
          >
            <h2 className="font-heading text-base font-bold text-slate-900">Tambah Banner Baru</h2>
            <input
              type="text"
              required
              value={bTitle}
              onChange={(e) => setBTitle(e.target.value)}
              placeholder="Judul pengumuman"
              className="af-input"
            />
            <textarea
              rows={2}
              value={bSubtitle}
              onChange={(e) => setBSubtitle(e.target.value)}
              placeholder="Subjudul / keterangan ringkas"
              className="af-input"
            />
            <input
              type="text"
              value={bLinkUrl}
              onChange={(e) => setBLinkUrl(e.target.value)}
              placeholder="Tautan (/catalog atau https://...)"
              className="af-input"
            />
            <BlobUploadField
              scope="cms-banner"
              label="Gambar Banner (Opsional)"
              helperText="Unggah gambar banner ke Vercel Blob (maks. 5 MB)"
              value={bImageUrl}
              onChange={setBImageUrl}
            />
            <button type="submit" disabled={busy} className="af-btn-primary w-full">
              <Plus className="h-4 w-4" aria-hidden="true" />
              Simpan Banner
            </button>
          </form>

          <div className="space-y-2.5 lg:col-span-7">
            {banners.map((b) => (
              <div
                key={b.id}
                className="af-card flex items-start justify-between gap-3 p-4"
              >
                <div>
                  <p className="font-heading text-sm font-bold text-slate-900">{b.title}</p>
                  <p className="mt-1 text-xs text-slate-600">{b.subtitle}</p>
                  <p className="mt-1 font-mono text-[11px] text-slate-400">
                    Link: {b.linkUrl ?? "-"} &middot; Status: {b.isActive ? "Aktif" : "Nonaktif"}
                  </p>
                </div>
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => void runAction(() => deleteBannerAction(b.id))}
                  aria-label={`Hapus banner ${b.title}`}
                  className="rounded-lg border border-rose-200 p-2 text-rose-600 hover:bg-rose-50"
                >
                  <Trash2 className="h-4 w-4" aria-hidden="true" />
                </button>
              </div>
            ))}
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
                    title: evTitle,
                    slug: evSlug,
                    eventDate: evDate,
                    location: evLocation,
                    description: evDesc,
                    status: evStatus,
                    registrationUrl: evRegUrl || null,
                    posterUrl: evPosterUrl || null,
                  }),
                () => {
                  setEvTitle("");
                  setEvSlug("");
                  setEvLocation("");
                  setEvDesc("");
                  setEvRegUrl("");
                  setEvPosterUrl("");
                }
              );
            }}
            className="af-card p-5 space-y-3 lg:col-span-5"
          >
            <h2 className="font-heading text-base font-bold text-slate-900">Tambah Agenda / Event</h2>
            <input
              type="text"
              required
              value={evTitle}
              onChange={(e) => setEvTitle(e.target.value)}
              placeholder="Judul acara"
              className="af-input"
            />
            <input
              type="text"
              required
              value={evSlug}
              onChange={(e) => setEvSlug(e.target.value)}
              placeholder="slug-acara-2026"
              className="af-input font-mono"
            />
            <div className="grid grid-cols-2 gap-2.5">
              <input
                type="datetime-local"
                required
                value={evDate}
                onChange={(e) => setEvDate(e.target.value)}
                className="af-input text-xs"
              />
              <select
                value={evStatus}
                onChange={(e) => setEvStatus(e.target.value as "OPEN" | "CLOSED")}
                className="af-input"
              >
                <option value="OPEN">OPEN</option>
                <option value="CLOSED">CLOSED</option>
              </select>
            </div>
            <input
              type="text"
              required
              value={evLocation}
              onChange={(e) => setEvLocation(e.target.value)}
              placeholder="Lokasi kegiatan"
              className="af-input"
            />
            <input
              type="url"
              value={evRegUrl}
              onChange={(e) => setEvRegUrl(e.target.value)}
              placeholder="URL Pendaftaran https:// (opsional)"
              className="af-input"
            />
            <BlobUploadField
              scope="cms-event"
              label="Poster Agenda / Event (Opsional)"
              helperText="Unggah poster kegiatan ke Vercel Blob (maks. 5 MB)"
              value={evPosterUrl}
              onChange={setEvPosterUrl}
            />
            <textarea
              rows={3}
              required
              minLength={10}
              value={evDesc}
              onChange={(e) => setEvDesc(e.target.value)}
              placeholder="Deskripsi singkat kegiatan"
              className="af-input"
            />
            <button type="submit" disabled={busy} className="af-btn-primary w-full">
              <Plus className="h-4 w-4" aria-hidden="true" />
              Terbitkan Event
            </button>
          </form>

          <div className="space-y-2.5 lg:col-span-7">
            {events.map((ev) => (
              <div
                key={ev.id}
                className="af-card flex items-start justify-between gap-3 p-4"
              >
                <div>
                  <div className="flex items-center gap-2">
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
                  <p className="mt-1 font-heading text-sm font-bold text-slate-900">{ev.title}</p>
                  <p className="text-xs text-slate-500">{ev.location}</p>
                </div>
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => void runAction(() => deleteEventAction(ev.id))}
                  aria-label={`Hapus event ${ev.title}`}
                  className="rounded-lg border border-rose-200 p-2 text-rose-600 hover:bg-rose-50"
                >
                  <Trash2 className="h-4 w-4" aria-hidden="true" />
                </button>
              </div>
            ))}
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
                    title: nTitle,
                    slug: nSlug,
                    excerpt: nExcerpt,
                    content: nContent,
                    imageUrl: nImageUrl || null,
                    isPublished: true,
                  }),
                () => {
                  setNTitle("");
                  setNSlug("");
                  setNExcerpt("");
                  setNContent("");
                  setNImageUrl("");
                }
              );
            }}
            className="af-card p-5 space-y-3 lg:col-span-5"
          >
            <h2 className="font-heading text-base font-bold text-slate-900">Tulis Berita Baru</h2>
            <input
              type="text"
              required
              value={nTitle}
              onChange={(e) => setNTitle(e.target.value)}
              placeholder="Judul berita"
              className="af-input"
            />
            <input
              type="text"
              required
              value={nSlug}
              onChange={(e) => setNSlug(e.target.value)}
              placeholder="slug-berita-terbaru"
              className="af-input font-mono"
            />
            <textarea
              rows={2}
              required
              minLength={10}
              value={nExcerpt}
              onChange={(e) => setNExcerpt(e.target.value)}
              placeholder="Ringkasan (1-2 kalimat)"
              className="af-input"
            />
            <BlobUploadField
              scope="cms-news"
              label="Gambar Utama Berita (Opsional)"
              helperText="Unggah foto berita PNG/JPG/WebP ke Vercel Blob (maks. 5 MB)"
              value={nImageUrl}
              onChange={setNImageUrl}
            />
            <textarea
              rows={5}
              required
              minLength={20}
              value={nContent}
              onChange={(e) => setNContent(e.target.value)}
              placeholder="Isi berita lengkap..."
              className="af-input"
            />
            <button type="submit" disabled={busy} className="af-btn-primary w-full">
              <Plus className="h-4 w-4" aria-hidden="true" />
              Publikasikan Berita
            </button>
          </form>

          <div className="space-y-2.5 lg:col-span-7">
            {newsList.map((item) => (
              <div
                key={item.id}
                className="af-card flex items-start justify-between gap-3 p-4"
              >
                <div>
                  <p className="font-heading text-sm font-bold text-slate-900">{item.title}</p>
                  <p className="mt-1 text-xs text-slate-600">{item.excerpt}</p>
                  <p className="mt-1 font-mono text-[11px] text-slate-400">
                    /{item.slug} &middot; {formatDateId(item.publishedAt)} &middot; {item.viewCount}{" "}
                    dilihat
                  </p>
                </div>
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => void runAction(() => deleteNewsAction(item.id))}
                  aria-label={`Hapus berita ${item.title}`}
                  className="rounded-lg border border-rose-200 p-2 text-rose-600 hover:bg-rose-50"
                >
                  <Trash2 className="h-4 w-4" aria-hidden="true" />
                </button>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* OPERATIONAL HOURS / LAYANAN */}
      {tab === "hours" && (
        <div className="space-y-5">
          {/* Tambah Layanan / Zona Baru */}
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
            className="af-card p-5 space-y-3"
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

          {/* Daftar Layanan (Edit Penuh + Hapus) */}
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
                  onRequestDelete={() => setDeleteHourTarget(zone)}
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
                    name: rName,
                    category: rCategory,
                    logoText: rLogoText,
                    url: rUrl,
                    description: rDesc,
                    isActive: true,
                    displayOrder: resources.length + 1,
                  }),
                () => {
                  setRName("");
                  setRCategory("");
                  setRLogoText("");
                  setRUrl("");
                  setRDesc("");
                }
              );
            }}
            className="af-card p-5 space-y-3 lg:col-span-5"
          >
            <h2 className="font-heading text-base font-bold text-slate-900">Tambah E-Resource</h2>
            <input
              type="text"
              required
              value={rName}
              onChange={(e) => setRName(e.target.value)}
              placeholder="Nama portal / basis data"
              className="af-input"
            />
            <div className="grid grid-cols-2 gap-2.5">
              <input
                type="text"
                required
                value={rCategory}
                onChange={(e) => setRCategory(e.target.value)}
                placeholder="Kategori (Jurnal)"
                className="af-input"
              />
              <input
                type="text"
                required
                maxLength={6}
                value={rLogoText}
                onChange={(e) => setRLogoText(e.target.value)}
                placeholder="Singkatan (DOAJ)"
                className="af-input font-mono uppercase"
              />
            </div>
            <input
              type="url"
              required
              value={rUrl}
              onChange={(e) => setRUrl(e.target.value)}
              placeholder="https://..."
              className="af-input"
            />
            <textarea
              rows={2}
              value={rDesc}
              onChange={(e) => setRDesc(e.target.value)}
              placeholder="Deskripsi singkat"
              className="af-input"
            />
            <button type="submit" disabled={busy} className="af-btn-primary w-full">
              <Plus className="h-4 w-4" aria-hidden="true" />
              Simpan E-Resource
            </button>
          </form>

          <div className="space-y-2.5 lg:col-span-7">
            {resources.map((r) => (
              <div
                key={r.id}
                className="af-card flex items-start justify-between gap-3 p-4"
              >
                <div>
                  <p className="font-heading text-sm font-bold text-slate-900">
                    [{r.logoText}] {r.name}
                  </p>
                  <p className="text-xs text-brand-deep font-semibold">{r.category}</p>
                  <p className="mt-1 font-mono text-[11px] text-slate-500">{r.url}</p>
                </div>
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => void runAction(() => deleteEResourceAction(r.id))}
                  aria-label={`Hapus ${r.name}`}
                  className="rounded-lg border border-rose-200 p-2 text-rose-600 hover:bg-rose-50"
                >
                  <Trash2 className="h-4 w-4" aria-hidden="true" />
                </button>
              </div>
            ))}
          </div>
        </div>
      )}
      <ConfirmModal
        open={Boolean(deleteHourTarget)}
        title="Hapus Zona Layanan"
        description={`Hapus zona "${deleteHourTarget?.zoneName ?? ""}" dari daftar Jam Layanan Operasional portal?`}
        confirmLabel="Hapus Layanan"
        variant="danger"
        loading={busy}
        onCancel={() => setDeleteHourTarget(null)}
        onConfirm={() => {
          if (!deleteHourTarget) return;
          const targetId = deleteHourTarget.id;
          void runAction(
            () => deleteOperationalHourAction(targetId),
            () => setDeleteHourTarget(null)
          );
        }}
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
        <div className="col-span-2 flex items-center justify-end gap-2 sm:col-span-3">
          <button
            type="submit"
            disabled={busy}
            className="af-btn-primary flex-1 py-1.5 px-3 text-xs"
          >
            <Save className="h-3.5 w-3.5" aria-hidden="true" />
            Simpan
          </button>
          <button
            type="button"
            disabled={busy}
            onClick={onRequestDelete}
            aria-label={`Hapus ${zone.zoneName}`}
            className="inline-flex items-center justify-center rounded-xl border border-rose-200 p-2 text-rose-600 hover:bg-rose-50 disabled:opacity-50"
          >
            <Trash2 className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>
      </div>
    </form>
  );
}

