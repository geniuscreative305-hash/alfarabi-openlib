"use client";

import { AlertCircle, BookOpen, CheckCircle2, Globe, Save } from "lucide-react";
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
  const [siteTagline, setSiteTagline] = useState(initialSettings.siteTagline);
  const [siteDescription, setSiteDescription] = useState(initialSettings.siteDescription);
  const [logoUrl, setLogoUrl] = useState(initialSettings.logoUrl ?? "");
  const [faviconUrl, setFaviconUrl] = useState(initialSettings.faviconUrl ?? "");
  const [saving, setSaving] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await saveSiteSettingsAction({
        siteName,
        siteTagline,
        siteDescription,
        logoUrl: logoUrl || null,
        faviconUrl: faviconUrl || null,
      });
      notify(res.message, res.ok ? "success" : "error");
      if (res.ok) {
        router.refresh();
      }
    } catch {
      notify("Gagal menyimpan pengaturan situs.", "error");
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
              ? "Seluruh unggahan gambar sampul, berita, banner, PDF karya ilmiah, logo web, dan favicon langsung tersimpan aman di Vercel Blob."
              : "Hubungkan Vercel Blob Store pada dashboard Vercel agar tombol unggah berkas aktif. Sementara itu Anda tetap bisa menempel URL https://."}
          </p>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <form onSubmit={handleSubmit} className="af-card p-6 space-y-5 lg:col-span-7">
          <div className="space-y-4">
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">
                Nama Portal / Situs <span className="text-rose-600">*</span>
              </label>
              <input
                type="text"
                required
                minLength={3}
                maxLength={100}
                value={siteName}
                onChange={(e) => setSiteName(e.target.value)}
                className="af-input"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">
                Subjudul / Tagline Navbar <span className="text-rose-600">*</span>
              </label>
              <input
                type="text"
                required
                minLength={2}
                maxLength={80}
                value={siteTagline}
                onChange={(e) => setSiteTagline(e.target.value)}
                className="af-input"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">
                Deskripsi Meta Situs <span className="text-rose-600">*</span>
              </label>
              <textarea
                rows={3}
                required
                minLength={10}
                maxLength={400}
                value={siteDescription}
                onChange={(e) => setSiteDescription(e.target.value)}
                className="af-input"
              />
            </div>

            <BlobUploadField
              scope="site-logo"
              label="Logo Web (Header Navbar & Sidebar Admin)"
              helperText="Disarankan PNG/SVG transparan persegi (maks. 2 MB)"
              value={logoUrl}
              onChange={setLogoUrl}
            />

            <BlobUploadField
              scope="site-favicon"
              label="Logo Tab Browser (Favicon)"
              helperText="Format PNG, ICO, atau SVG persegi 64x64 / 128x128 (maks. 1 MB)"
              value={faviconUrl}
              onChange={setFaviconUrl}
            />
          </div>

          <div className="flex justify-end border-t border-slate-100 pt-4">
            <button type="submit" disabled={saving} className="af-btn-primary">
              <Save className="h-4 w-4" aria-hidden="true" />
              {saving ? "Menyimpan..." : "Simpan Pengaturan Situs"}
            </button>
          </div>
        </form>

        {/* Live Previews */}
        <div className="space-y-4 lg:col-span-5">
          {/* Navbar Brand Preview */}
          <div className="af-card p-5 space-y-3">
            <p className="text-xs font-bold uppercase tracking-wide text-slate-500">
              Pratinjau Header Navbar
            </p>
            <div className="rounded-2xl bg-brand-deep px-4 py-3 text-white shadow-sm">
              <div className="flex items-center gap-2.5">
                <span className="flex h-9 w-9 items-center justify-center overflow-hidden rounded-xl bg-white p-1 text-brand-deep shadow-sm">
                  {logoUrl ? (
                    <img
                      src={logoUrl}
                      alt="Pratinjau logo"
                      className="h-full w-full object-contain"
                    />
                  ) : (
                    <BookOpen className="h-5 w-5" aria-hidden="true" />
                  )}
                </span>
                <div className="min-w-0 leading-tight">
                  <span className="block truncate font-heading text-sm font-extrabold text-white">
                    {siteName || "Al Farabi Open Library"}
                  </span>
                  <span className="block truncate text-[11px] font-medium text-blue-100">
                    {siteTagline || "Open Library"}
                  </span>
                </div>
              </div>
            </div>
          </div>

          {/* Browser Tab Favicon Preview */}
          <div className="af-card p-5 space-y-3">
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
              Catatan: sebagian browser menyimpan cache favicon sebentar. Muat ulang penuh (Ctrl+Shift+R) setelah menyimpan agar ikon tab langsung berubah.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}

