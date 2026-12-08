import { asc, desc } from "drizzle-orm";
import { Settings } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { CmsManager } from "@/components/admin/CmsManager";
import { dbRead as db } from "@/db";
import {
  banners,
  eResources,
  events,
  news,
  operationalHours,
} from "@/db/schema";
import { requireRole } from "@/lib/auth";

export const metadata: Metadata = {
  title: "CMS Portal",
};

export const dynamic = "force-dynamic";

export default async function AdminCmsPage() {
  const session = await requireRole(["ADMIN", "STAFF"], { redirectTo: "/dashboard" });

  const [allBanners, allEvents, allNews, allHours, allResources] = await Promise.all([
    db.select().from(banners).orderBy(asc(banners.displayOrder), desc(banners.createdAt)),
    db.select().from(events).orderBy(desc(events.eventDate)),
    db.select().from(news).orderBy(desc(news.publishedAt)),
    db.select().from(operationalHours).orderBy(asc(operationalHours.displayOrder), asc(operationalHours.id)),
    db.select().from(eResources).orderBy(asc(eResources.displayOrder), asc(eResources.id)),
  ]);

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="font-heading text-2xl font-extrabold text-slate-900">
            CMS Portal &amp; Jam Layanan
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Tambah, ubah, dan hapus banner, agenda, berita, jam operasional, serta E-Resources.
            Setiap perubahan otomatis menyegarkan cache beranda.
          </p>
        </div>

        {session.user.role === "ADMIN" && (
          <Link
            href="/admin/settings"
            className="af-btn-secondary shrink-0 text-xs"
          >
            <Settings className="h-4 w-4" aria-hidden="true" />
            Edit Footer &amp; Logo Situs
          </Link>
        )}
      </div>

      <CmsManager
        banners={allBanners}
        events={allEvents.map((e) => ({
          id: e.id,
          title: e.title,
          slug: e.slug,
          description: e.description,
          posterUrl: e.posterUrl,
          eventDate: e.eventDate.toISOString(),
          location: e.location,
          status: e.status,
          registrationUrl: e.registrationUrl,
        }))}
        newsList={allNews.map((n) => ({
          id: n.id,
          title: n.title,
          slug: n.slug,
          excerpt: n.excerpt,
          content: n.content,
          imageUrl: n.imageUrl,
          viewCount: n.viewCount,
          publishedAt: n.publishedAt.toISOString(),
          isPublished: n.isPublished,
        }))}
        hours={allHours}
        resources={allResources}
      />
    </div>
  );
}
