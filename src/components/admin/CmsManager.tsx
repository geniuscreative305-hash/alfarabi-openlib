"use client";

import { Plus, Save, Trash2 } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import {
  deleteBannerAction,
  deleteEResourceAction,
  deleteEventAction,
  deleteNewsAction,
  saveBannerAction,
  saveEResourceAction,
  saveEventAction,
  saveNewsAction,
  saveOperationalHourAction,
} from "@/actions/admin-cms";
import { BlobUploadField } from "@/components/ui/BlobUploadField";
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

      {/* OPERATIONAL HOURS */}
      {tab === "hours" && (
        <div className="space-y-3">
          {hours.map((zone) => (
            <OperationalHourRowEditor
              key={zone.id}
              zone={zone}
              busy={busy}
              onSave={(payload) => void runAction(() => saveOperationalHourAction(payload))}
            />
          ))}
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
    </div>
  );
}

function OperationalHourRowEditor({
  zone,
  busy,
  onSave,
}: {
  zone: OperationalHour;
  busy: boolean;
  onSave: (payload: Record<string, unknown>) => void;
}) {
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
          zoneName: zone.zoneName,
          locationLabel: zone.locationLabel,
          dayType: zone.dayType,
          openTime,
          closeTime,
          isOpenOverride: overrideVal === "auto" ? null : overrideVal === "open",
          displayOrder: zone.displayOrder,
        });
      }}
      className="af-card grid grid-cols-1 gap-3 p-4 sm:grid-cols-12 sm:items-center"
    >
      <div className="sm:col-span-4">
        <p className="font-heading text-sm font-bold text-slate-900">{zone.zoneName}</p>
        <p className="text-xs text-slate-500">
          {zone.locationLabel} &middot; {zone.dayType}
        </p>
      </div>
      <div className="sm:col-span-2">
        <input
          type="time"
          value={openTime}
          onChange={(e) => setOpenTime(e.target.value)}
          className="af-input py-1.5 font-mono text-xs"
        />
      </div>
      <div className="sm:col-span-2">
        <input
          type="time"
          value={closeTime}
          onChange={(e) => setCloseTime(e.target.value)}
          className="af-input py-1.5 font-mono text-xs"
        />
      </div>
      <div className="sm:col-span-2">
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
      <div className="sm:col-span-2 flex justify-end">
        <button type="submit" disabled={busy} className="af-btn-primary py-1.5 px-3 text-xs w-full">
          <Save className="h-3.5 w-3.5" aria-hidden="true" />
          Simpan
        </button>
      </div>
    </form>
  );
}

