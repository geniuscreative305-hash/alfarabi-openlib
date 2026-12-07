import { and, eq, sql } from "drizzle-orm";
import { ArrowLeft, Calendar, Eye } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import { db } from "@/db";
import { news } from "@/db/schema";
import { isOptimizableBlobUrl } from "@/lib/blob";
import { formatDateTimeId } from "@/lib/format";

export const dynamic = "force-dynamic";

export default async function BeritaDetailPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;

  const found = await db
    .select()
    .from(news)
    .where(and(eq(news.slug, slug), eq(news.isPublished, true)))
    .limit(1);

  const article = found[0];
  if (!article) {
    notFound();
  }

  await db
    .update(news)
    .set({ viewCount: sql`${news.viewCount} + 1` })
    .where(eq(news.id, article.id));

  const paragraphs = article.content
    .split(/\n\s*\n/)
    .map((p) => p.trim())
    .filter(Boolean);

  return (
    <div className="mx-auto max-w-3xl space-y-6 pb-10">
      <Link
        href="/berita"
        className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-600 hover:text-brand-deep"
      >
        <ArrowLeft className="h-4 w-4" aria-hidden="true" />
        Kembali ke Berita &amp; Event
      </Link>

      <article className="af-card p-6 sm:p-8">
        <div className="flex flex-wrap items-center gap-4 font-mono text-xs text-slate-500">
          <span className="inline-flex items-center gap-1.5">
            <Calendar className="h-3.5 w-3.5 text-brand-deep" aria-hidden="true" />
            {formatDateTimeId(article.publishedAt)}
          </span>
          <span className="inline-flex items-center gap-1.5">
            <Eye className="h-3.5 w-3.5 text-brand-deep" aria-hidden="true" />
            {(article.viewCount + 1).toLocaleString("id-ID")} kali dibaca
          </span>
        </div>

        <h1 className="mt-3 font-heading text-2xl font-extrabold leading-snug text-slate-900 sm:text-3xl">
          {article.title}
        </h1>
        <p className="mt-3 text-base font-medium leading-relaxed text-slate-600">
          {article.excerpt}
        </p>

        {article.imageUrl && (
          <div className="relative mt-6 aspect-[16/9] overflow-hidden rounded-xl border border-slate-200 bg-slate-100">
            <Image
              src={article.imageUrl}
              alt={article.title}
              fill
              priority
              sizes="(max-width: 768px) 100vw, 768px"
              quality={80}
              unoptimized={!isOptimizableBlobUrl(article.imageUrl)}
              className="object-cover"
            />
          </div>
        )}

        <div className="mt-6 space-y-4 border-t border-slate-100 pt-6 text-sm leading-7 text-slate-700">
          {paragraphs.map((para, idx) => (
            <p key={idx}>{para}</p>
          ))}
        </div>
      </article>
    </div>
  );
}

