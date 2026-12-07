import { CalendarDays, ExternalLink, Eye, MapPin, Newspaper } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { formatDateId, formatDateTimeId } from "@/lib/format";
import { getLatestEvents, getLatestNews } from "@/lib/queries";

export const metadata: Metadata = {
  title: "Berita & Event",
};

export const dynamic = "force-dynamic";

export default async function BeritaPage() {
  const [articles, allEvents] = await Promise.all([getLatestNews(20), getLatestEvents(20)]);

  return (
    <div className="space-y-10 pb-8">
      <div>
        <h1 className="font-heading text-2xl font-extrabold text-slate-900 sm:text-3xl">
          Berita &amp; Agenda Perpustakaan
        </h1>
        <p className="mt-1.5 max-w-2xl text-sm text-slate-600">
          Pengumuman layanan terbaru, jadwal bedah buku, lokakarya literasi informasi, dan kegiatan
          terbuka di Al Farabi Open Library.
        </p>
      </div>

      {/* News list */}
      <section className="space-y-4">
        <div className="flex items-center gap-2">
          <Newspaper className="h-5 w-5 text-brand-deep" aria-hidden="true" />
          <h2 className="font-heading text-xl font-extrabold text-slate-900">
            Berita &amp; Pembaruan
          </h2>
        </div>

        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
          {articles.map((article) => (
            <Link
              key={article.id}
              href={`/berita/${article.slug}`}
              className="group af-card flex flex-col justify-between p-5 transition-all hover:-translate-y-0.5 hover:border-brand/50"
            >
              <div>
                <div className="flex items-center justify-between text-xs text-slate-400 font-mono">
                  <span>{formatDateId(article.publishedAt)}</span>
                  <span className="inline-flex items-center gap-1">
                    <Eye className="h-3.5 w-3.5" aria-hidden="true" />
                    {article.viewCount}
                  </span>
                </div>
                <h3 className="mt-2.5 font-heading text-base font-bold text-slate-900 group-hover:text-brand-deep">
                  {article.title}
                </h3>
                <p className="mt-2 line-clamp-3 text-xs leading-relaxed text-slate-600">
                  {article.excerpt}
                </p>
              </div>
              <span className="mt-4 text-xs font-bold text-brand-deep">Baca selengkapnya &rarr;</span>
            </Link>
          ))}
        </div>
      </section>

      {/* Events section */}
      <section id="agenda" className="space-y-4">
        <div className="flex items-center gap-2">
          <CalendarDays className="h-5 w-5 text-brand-deep" aria-hidden="true" />
          <h2 className="font-heading text-xl font-extrabold text-slate-900">
            Agenda &amp; Kegiatan
          </h2>
        </div>

        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {allEvents.map((ev) => (
            <article key={ev.id} className="af-card flex flex-col justify-between p-5">
              <div>
                <div className="flex items-center justify-between gap-2">
                  <span className="font-mono text-xs font-semibold text-brand-deep">
                    {formatDateTimeId(ev.eventDate)}
                  </span>
                  <span
                    className={`rounded-full px-2.5 py-0.5 text-xs font-bold ${
                      ev.status === "OPEN"
                        ? "bg-emerald-50 text-emerald-700"
                        : "bg-rose-50 text-rose-700"
                    }`}
                  >
                    {ev.status === "OPEN" ? "Open" : "Closed"}
                  </span>
                </div>
                <h3 className="mt-2 font-heading text-base font-bold text-slate-900">{ev.title}</h3>
                <p className="mt-2 text-xs leading-relaxed text-slate-600">{ev.description}</p>
              </div>

              <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-3">
                <span className="inline-flex items-center gap-1.5 text-xs text-slate-500">
                  <MapPin className="h-3.5 w-3.5 text-brand-deep" aria-hidden="true" />
                  {ev.location}
                </span>
                {ev.status === "OPEN" && ev.registrationUrl && (
                  <a
                    href={ev.registrationUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="af-btn-primary py-1.5 px-3 text-xs"
                  >
                    Daftar <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                  </a>
                )}
              </div>
            </article>
          ))}
        </div>
      </section>
    </div>
  );
}

