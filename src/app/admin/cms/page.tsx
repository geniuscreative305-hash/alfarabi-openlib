import { asc, desc } from "drizzle-orm";
import type { Metadata } from "next";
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
  await requireRole(["ADMIN", "STAFF"], { redirectTo: "/dashboard" });

  const [allBanners, allEvents, allNews, allHours, allResources] = await Promise.all([
    db.select().from(banners).orderBy(asc(banners.displayOrder), desc(banners.createdAt)),
    db.select().from(events).orderBy(desc(events.eventDate)),
    db.select().from(news).orderBy(desc(news.publishedAt)),
    db.select().from(operationalHours).orderBy(asc(operationalHours.displayOrder)),
    db.select().from(eResources).orderBy(asc(eResources.displayOrder)),
  ]);

  return (
    <div className="space-y-5">
      <div>
        <h1 className="font-heading text-2xl font-extrabold text-slate-900">
          CMS Portal &amp; Jam Layanan
        </h1>
        <p className="mt-1 text-sm text-slate-600">
          Setiap perubahan otomatis menyegarkan cache beranda (revalidateTag) tanpa membebani
          database.
        </p>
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

