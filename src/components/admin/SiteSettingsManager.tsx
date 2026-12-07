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

  const [logoUrl, setLogoUrl] = useState(initialSettings.logoUrl ?? "");
  const [faviconUrl, setFaviconUrl] = useState(initialSettings.faviconUrl ?? "");
  const [saving, setSaving] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await saveSiteSettingsAction({
        logoUrl: logoUrl || null,
        faviconUrl: faviconUrl || null,
      });
      notify(res.message, res.ok ? "success" : "error");
      if (res.ok) {
        router.refresh();
      }
    } catch {
      notify("Gagal menyimpan pengaturan logo situs.", "error");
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
        <form onSubmit={handleSubmit} className="af-card space-y-5 p-6 lg:col-span-7">
          <div className="space-y-4">
            <BlobUploadField
              scope="site-logo"
              label="Logo Web (Header Navbar & Sidebar Admin)"
              helperText="Gunakan gambar logo horizontal yang sudah memuat nama web (PNG/SVG/WebP transparan, maks. 2 MB)"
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
              {saving ? "Menyimpan..." : "Simpan Logo & Favicon"}
            </button>
          </div>
        </form>

        {/* Live Previews */}
        <div className="space-y-4 lg:col-span-5">
          {/* Navbar Brand Preview */}
          <div className="af-card space-y-3 p-5">
            <p className="text-xs font-bold uppercase tracking-wide text-slate-500">
              Pratinjau Slot Logo di Navbar
            </p>
            <div className="flex items-center justify-between gap-3 rounded-2xl bg-brand-deep px-4 py-2.5 text-white shadow-sm">
              <div className="flex h-10 max-w-[200px] items-center justify-center overflow-hidden rounded-xl bg-white px-2.5 py-1 shadow-sm">
                {logoUrl ? (
                  <img
                    src={logoUrl}
                    alt="Pratinjau logo web"
                    className="h-full w-auto max-w-full object-contain"
                  />
                ) : (
                  <span className="inline-flex items-center gap-1.5 px-1 text-xs font-bold text-brand-deep">
                    <BookOpen className="h-4 w-4" aria-hidden="true" />
                    Area Logo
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
              Tidak ada teks tambahan di samping gambar. Ruang putih di kiri Navbar akan menyesuaikan lebar gambar logo Anda secara proporsional.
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
                  Al Farabi Open Library
                </span>
              </div>
              <div className="h-2 rounded-b bg-white" />
            </div>
            <p className="text-[11px] text-slate-500">
              Muat ulang penuh (Ctrl+Shift+R) setelah menyimpan agar cache favicon pada browser langsung diperbarui.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
