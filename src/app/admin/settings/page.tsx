import type { Metadata } from "next";
import { SiteSettingsManager } from "@/components/admin/SiteSettingsManager";
import { requireRole } from "@/lib/auth";
import { isBlobConfigured } from "@/lib/blob-server";
import { getSiteSettings } from "@/lib/queries";

export const metadata: Metadata = {
  title: "Pengaturan Situs & Branding",
};

export const dynamic = "force-dynamic";

export default async function AdminSiteSettingsPage() {
  await requireRole(["ADMIN"], { redirectTo: "/admin" });

  const [settings, blobConfigured] = await Promise.all([
    getSiteSettings(),
    Promise.resolve(isBlobConfigured()),
  ]);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-heading text-2xl font-extrabold text-slate-900">
          Pengaturan Situs &amp; Branding
        </h1>
        <p className="mt-1 text-sm text-slate-600">
          Unggah gambar logo web (untuk Navbar &amp; Sidebar Admin) dan logo tab browser (favicon) secara langsung melalui Vercel Blob.
        </p>
      </div>

      <SiteSettingsManager initialSettings={settings} blobConfigured={blobConfigured} />
    </div>
  );
}

