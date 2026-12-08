"use client";

import {
  AlertCircle,
  BookOpen,
  CheckCircle2,
  Globe,
  Mail,
  MapPin,
  Phone,
  Save,
} from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { saveSiteSettingsAction } from "@/actions/site-settings";
import { BlobUploadField } from "@/components/ui/BlobUploadField";
import { useToast } from "@/components/ui/ToastProvider";
import type { SiteBranding } from "@/lib/queries";

interface SiteSettingsManagerProps {
  initialSettings: SiteBranding;
  blobConfigured: boolean;
}

export function SiteSettingsManager({
  initialSettings,
  blobConfigured,
}: SiteSettingsManagerProps) {
  const router = useRouter();
  const { notify } = useToast();

  const [siteName, setSiteName] = useState(initialSettings.siteName);
  const [logoUrl, setLogoUrl] = useState(initialSettings.logoUrl ?? "");
  const [faviconUrl, setFaviconUrl] = useState(initialSettings.faviconUrl ?? "");
  const [footerTagline, setFooterTagline] = useState(initialSettings.footerTagline);
  const [footerDescription, setFooterDescription] = useState(initialSettings.footerDescription);
  const [footerAddress, setFooterAddress] = useState(initialSettings.footerAddress);
  const [footerEmail, setFooterEmail] = useState(initialSettings.footerEmail);
  const [footerPhone, setFooterPhone] = useState(initialSettings.footerPhone);
  const [footerCopyright, setFooterCopyright] = useState(initialSettings.footerCopyright);
  const [footerNote, setFooterNote] = useState(initialSettings.footerNote);
  const [saving, setSaving] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await saveSiteSettingsAction({
        siteName,
        logoUrl: logoUrl || null,
        faviconUrl: faviconUrl || null,
        footerTagline,
        footerDescription,
        footerAddress,
        footerEmail,
        footerPhone,
        footerCopyright,
        footerNote,
      });
      notify(res.message, res.ok ? "success" : "error");
      if (res.ok) {
        router.refresh();
      }
    } catch {
      notify("Gagal menyimpan pengaturan situs dan footer.", "error");
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="space-y-6">
      {/* Vercel Blob Connection Status */}
      <div
        className={`flex items-start gap-3 rounded-2xl border p-4 text-xs sm:text-sm ${
          blobConfigured
            ? "border-emerald-200 bg-emerald-50/70 text-emerald-900"
            : "border-amber-200 bg-amber-50/80 text-amber-900"
        }`}
      >
        {blobConfigured ? (
          <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-emerald-600" aria-hidden="true" />
        ) : (
          <AlertCircle className="mt-0.5 h-5 w-5 shrink-0 text-amber-600" aria-hidden="true" />
        )}
        <div>
          <p className="font-bold">
            {blobConfigured
              ? "Vercel Blob Terhubung (Siap Unggah Langsung)"
              : "BLOB_READ_WRITE_TOKEN Belum Terdeteksi"}
          </p>
          <p className="mt-0.5 text-xs">
            {blobConfigured
              ? "Seluruh unggahan gambar sampul, berita, banner, logo E-Resource, PDF karya ilmiah, logo web, dan favicon langsung tersimpan aman di Vercel Blob."
              : "Hubungkan Vercel Blob Store pada dashboard Vercel agar tombol unggah berkas aktif. Sementara itu Anda tetap bisa menempel URL https://."}
          </p>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <form onSubmit={handleSubmit} className="space-y-6 lg:col-span-7">
          {/* Branding & Logo Card */}
          <div className="af-card space-y-4 p-5 sm:p-6">
            <div>
              <h2 className="font-heading text-base font-bold text-slate-900">
                Branding Logo &amp; Favicon
              </h2>
              <p className="mt-0.5 text-xs text-slate-500">
                Mengatur identitas visual pada Navbar, Sidebar Admin, tab browser, dan pratinjau
                tautan WhatsApp.
              </p>
            </div>

            <BlobUploadField
              scope="site-logo"
              label="Logo Web (Header Navbar & Sidebar Admin)"
              helperText="Gunakan gambar logo horizontal yang sudah memuat nama web (PNG/SVG/WebP transparan, maks. 2 MB)"
              value={logoUrl}
              onChange={setLogoUrl}
            />

            <BlobUploadField
              scope="site-favicon"
              label="Logo Tab Browser (Favicon & Ikon Footer)"
              helperText="Format PNG, ICO, atau SVG persegi 64x64 / 128x128 (maks. 1 MB)"
              value={faviconUrl}
              onChange={setFaviconUrl}
            />
          </div>

          {/* Footer Information & Contact Card */}
          <div className="af-card space-y-4 p-5 sm:p-6">
            <div>
              <h2 className="font-heading text-base font-bold text-slate-900">
                Informasi Footer &amp; Kontak
              </h2>
              <p className="mt-0.5 text-xs text-slate-500">
                Ubah nama portal, subjudul, deskripsi, alamat perpustakaan, email, nomor telepon,
                dan teks hak cipta yang tampil di bagian bawah seluruh halaman.
              </p>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  Nama Perpustakaan <span className="text-rose-600">*</span>
                </label>
                <input
                  type="text"
                  required
                  minLength={2}
                  maxLength={120}
                  value={siteName}
                  onChange={(e) => setSiteName(e.target.value)}
                  placeholder="Al Farabi Open Library"
                  className="af-input"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  Subjudul / Tagline Footer
                </label>
                <input
                  type="text"
                  maxLength={160}
                  value={footerTagline}
                  onChange={(e) => setFooterTagline(e.target.value)}
                  placeholder="Perpustakaan Terbuka & Repositori Pengetahuan Digital"
                  className="af-input"
                />
              </div>
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">
                Deskripsi Singkat Footer
              </label>
              <textarea
                rows={3}
                maxLength={600}
                value={footerDescription}
                onChange={(e) => setFooterDescription(e.target.value)}
                placeholder="Menyediakan akses koleksi tercetak, buku elektronik, jurnal terbuka..."
                className="af-input"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">
                Alamat Lengkap Perpustakaan
              </label>
              <input
                type="text"
                maxLength={260}
                value={footerAddress}
                onChange={(e) => setFooterAddress(e.target.value)}
                placeholder="Jl. Cendekia No. 42, Gedung Perpustakaan Pusat..."
                className="af-input"
              />
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  Email Layanan
                </label>
                <input
                  type="email"
                  maxLength={120}
                  value={footerEmail}
                  onChange={(e) => setFooterEmail(e.target.value)}
                  placeholder="layanan@alfarabi.lib"
                  className="af-input"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  Nomor Telepon / WhatsApp
                </label>
                <input
                  type="text"
                  maxLength={80}
                  value={footerPhone}
                  onChange={(e) => setFooterPhone(e.target.value)}
                  placeholder="(021) 5082-4190"
                  className="af-input"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  Teks Hak Cipta (Setelah Tahun)
                </label>
                <input
                  type="text"
                  maxLength={180}
                  value={footerCopyright}
                  onChange={(e) => setFooterCopyright(e.target.value)}
                  placeholder="Al Farabi Open Library. Seluruh hak cipta dilindungi."
                  className="af-input"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  Label Kanan Bawah
                </label>
                <input
                  type="text"
                  maxLength={120}
                  value={footerNote}
                  onChange={(e) => setFooterNote(e.target.value)}
                  placeholder="Open Library & Digital Repository Portal"
                  className="af-input font-mono text-xs"
                />
              </div>
            </div>

            <div className="flex justify-end border-t border-slate-100 pt-4">
              <button type="submit" disabled={saving} className="af-btn-primary">
                <Save className="h-4 w-4" aria-hidden="true" />
                {saving ? "Menyimpan..." : "Simpan Pengaturan & Footer"}
              </button>
            </div>
          </div>
        </form>

        {/* Live Previews */}
        <div className="space-y-4 lg:col-span-5">
          {/* Navbar Brand Preview */}
          <div className="af-card space-y-3 p-5">
            <p className="text-xs font-bold uppercase tracking-wide text-slate-500">
              Pratinjau Slot Logo di Navbar
            </p>
            <div className="flex items-center justify-between gap-3 rounded-2xl bg-brand-deep px-4 py-2 text-white shadow-sm">
              <div className="flex h-14 max-w-[235px] items-center overflow-hidden">
                {logoUrl ? (
                  <img
                    src={logoUrl}
                    alt="Pratinjau logo web"
                    className="h-full w-auto max-w-full object-contain"
                  />
                ) : (
                  <span className="inline-flex items-center gap-1.5 text-xs font-bold text-white/90">
                    <BookOpen className="h-4 w-4" aria-hidden="true" />
                    Area Logo (Transparan)
                  </span>
                )}
              </div>
              <div className="hidden items-center gap-2 text-[11px] font-medium text-blue-100 sm:flex">
                <span>Beranda</span>
                <span>Katalog</span>
                <span>Karya Ilmiah</span>
              </div>
            </div>
            <p className="text-[11px] text-slate-500">
              Logo tampil langsung tanpa kotak putih di atas latar biru Navbar (#1E6CC7). Disarankan
              memakai PNG/SVG transparan berwarna terang/putih agar kontras maksimal.
            </p>
          </div>

          {/* Browser Tab Favicon Preview */}
          <div className="af-card space-y-3 p-5">
            <p className="text-xs font-bold uppercase tracking-wide text-slate-500">
              Pratinjau Tab Browser (Favicon)
            </p>
            <div className="rounded-xl border border-slate-200 bg-slate-100 p-2">
              <div className="inline-flex max-w-full items-center gap-2 rounded-t-lg border border-b-0 border-slate-200 bg-white px-3 py-1.5 shadow-sm">
                <span className="flex h-4 w-4 shrink-0 items-center justify-center overflow-hidden rounded">
                  {faviconUrl ? (
                    <img
                      src={faviconUrl}
                      alt="Pratinjau favicon"
                      className="h-4 w-4 object-contain"
                    />
                  ) : (
                    <Globe className="h-3.5 w-3.5 text-brand-deep" aria-hidden="true" />
                  )}
                </span>
                <span className="max-w-[200px] truncate text-xs font-medium text-slate-800">
                  {siteName || "Al Farabi Open Library"}
                </span>
              </div>
              <div className="h-2 rounded-b bg-white" />
            </div>
            <p className="text-[11px] text-slate-500">
              Muat ulang penuh (Ctrl+Shift+R) setelah menyimpan agar cache favicon pada browser
              langsung diperbarui.
            </p>
          </div>

          {/* Live Footer Preview */}
          <div className="af-card space-y-3 p-5">
            <p className="text-xs font-bold uppercase tracking-wide text-slate-500">
              Pratinjau Bagian Footer
            </p>
            <div className="rounded-xl border border-slate-200 bg-white p-4">
              <div className="flex items-center gap-2.5">
                {faviconUrl ? (
                  <span className="flex h-9 w-9 shrink-0 items-center justify-center overflow-hidden rounded-xl border border-slate-200 bg-brand-soft/40 p-1">
                    <img
                      src={faviconUrl}
                      alt="Ikon footer"
                      className="h-full w-full object-contain"
                    />
                  </span>
                ) : (
                  <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-brand-deep text-white">
                    <BookOpen className="h-4 w-4" aria-hidden="true" />
                  </span>
                )}
                <div className="min-w-0">
                  <p className="truncate font-heading text-sm font-extrabold text-slate-900">
                    {siteName || "Al Farabi Open Library"}
                  </p>
                  {footerTagline && (
                    <p className="truncate text-[11px] text-slate-500">{footerTagline}</p>
                  )}
                </div>
              </div>
              {footerDescription && (
                <p className="mt-3 text-xs leading-relaxed text-slate-600">{footerDescription}</p>
              )}
              <div className="mt-3 space-y-1 text-[11px] text-slate-600">
                {footerAddress && (
                  <p className="flex items-start gap-1.5">
                    <MapPin className="mt-0.5 h-3.5 w-3.5 shrink-0 text-brand-deep" aria-hidden="true" />
                    <span>{footerAddress}</span>
                  </p>
                )}
                {footerEmail && (
                  <p className="flex items-center gap-1.5">
                    <Mail className="h-3.5 w-3.5 shrink-0 text-brand-deep" aria-hidden="true" />
                    <span>{footerEmail}</span>
                  </p>
                )}
                {footerPhone && (
                  <p className="flex items-center gap-1.5">
                    <Phone className="h-3.5 w-3.5 shrink-0 text-brand-deep" aria-hidden="true" />
                    <span>{footerPhone}</span>
                  </p>
                )}
              </div>
              <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-2.5 text-[10px] text-slate-400">
                <span>
                  &copy; {new Date().getFullYear()} {footerCopyright || siteName}
                </span>
                {footerNote && <span className="font-mono">{footerNote}</span>}
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
