import {
  ArrowRight,
  BookOpenCheck,
  BookPlus,
  Building2,
  CalendarDays,
  Clock,
  CreditCard,
  ExternalLink,
  Eye,
  Globe,
  HelpCircle,
  MessageSquarePlus,
  QrCode,
  Sparkles,
  TrendingUp,
} from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { Suspense } from "react";
import { BookCover } from "@/components/catalog/BookCover";
import { BannerCarousel } from "@/components/home/BannerCarousel";
import { HeroSearchCard } from "@/components/home/HeroSearchCard";
import { getSession } from "@/lib/auth";
import { isOptimizableBlobUrl } from "@/lib/blob";
import {
  formatBookFormatLabel,
  formatDateId,
  getJakartaParts,
  isZoneOpenNow,
} from "@/lib/format";
import { getPopularTopics } from "@/lib/popular-topics";
import {
  getActiveBanners,
  getActiveEResources,
  getAllCategories,
  getLatestCatalogBooks,
  getLatestEvents,
  getLatestNews,
  getOperationalHours,
  getPersonalizedRecommendations,
  getPortalStats,
  getTodayAnalytics,
} from "@/lib/queries";

export const dynamic = "force-dynamic";

const QUICK_ACCESS_ITEMS = [
  {
    title: "Reservasi Ruangan",
    desc: "Pesan ruang diskusi kelompok",
    href: "/dashboard#reservasi",
    icon: Building2,
  },
  {
    title: "Cek & Status Denda",
    desc: "Pantau jatuh tempo pinjaman",
    href: "/dashboard#pinjaman",
    icon: CreditCard,
  },
  {
    title: "Usulan Bahan Pustaka",
    desc: "Ajukan judul buku baru",
    href: "/layanan#usulan",
    icon: BookPlus,
  },
  {
    title: "Kartu Anggota QR",
    desc: "Tampilkan kode QR keanggotaan",
    href: "/dashboard#kartu-qr",
    icon: QrCode,
  },
  {
    title: "Kotak Saran",
    desc: "Kirim masukan layanan",
    href: "/layanan#saran",
    icon: MessageSquarePlus,
  },
  {
    title: "Panduan & FAQ",
    desc: "Tata tertib & cara meminjam",
    href: "/panduan",
    icon: HelpCircle,
  },
];

async function PersonalizedRecommendationsSection({ userId }: { userId: string }) {
  const personalized = await getPersonalizedRecommendations(userId, 6);
  if (!personalized || personalized.items.length === 0) return null;

  return (
    <section aria-labelledby="personalized-heading" className="space-y-4">
      <div className="flex items-end justify-between gap-2">
        <div className="min-w-0">
          <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-brand-deep">
            <Sparkles className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span className="truncate">
              {personalized.isPersonalized
                ? "Berdasarkan riwayat baca & pinjaman Anda"
                : "Koleksi paling banyak dibaca"}
            </span>
          </div>
          <h2
            id="personalized-heading"
            className="mt-0.5 font-heading text-lg font-extrabold text-slate-900 sm:text-xl"
          >
            Rekomendasi Buku untuk Anda
          </h2>
        </div>
        <Link
          href="/catalog?sort=popular"
          className="inline-flex shrink-0 items-center gap-1 whitespace-nowrap text-xs font-bold text-brand-deep hover:underline"
        >
          Jelajahi <span className="hidden sm:inline">Katalog</span>
          <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
        </Link>
      </div>

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6 lg:gap-4">
        {personalized.items.map((book) => (
          <Link
            key={book.id}
            href={`/catalog/${book.id}`}
            className="group af-card flex flex-col overflow-hidden p-3 transition-all duration-200 hover:-translate-y-0.5 hover:border-brand/50 hover:shadow-md"
          >
            <BookCover
              title={book.title}
              author={book.author}
              callNumber={book.callNumber}
              coverUrl={book.coverUrl}
              format={book.format}
            />
            <div className="mt-2.5 flex flex-1 flex-col">
              <span className="text-[11px] font-semibold text-brand-deep">
                {book.categoryName}
              </span>
              <h3 className="mt-1 line-clamp-2 font-heading text-xs font-bold text-slate-900 group-hover:text-brand-deep">
                {book.title}
              </h3>
              <p className="mt-auto pt-2 text-[11px] text-slate-500 line-clamp-1">{book.author}</p>
            </div>
          </Link>
        ))}
      </div>
    </section>
  );
}

export default async function HomePage() {
  const [
    session,
    stats,
    categories,
    activeBanners,
    latestBooks,
    latestEvents,
    hours,
    latestNews,
    resources,
    analytics,
    popularTopics,
  ] = await Promise.all([
    getSession(),
    getPortalStats(),
    getAllCategories(),
    getActiveBanners(),
    getLatestCatalogBooks(10),
    getLatestEvents(8),
    getOperationalHours(),
    getLatestNews(6),
    getActiveEResources(),
    getTodayAnalytics(),
    getPopularTopics(5),
  ]);

  const jakartaNow = getJakartaParts();

  return (
    <div className="space-y-6 pb-8 sm:space-y-8 lg:space-y-10">
      {/* 2. Hero Search Card */}
      <HeroSearchCard stats={stats} categories={categories} popularTopics={popularTopics} />

      {/* 3. Banner Carousel */}
      <BannerCarousel banners={activeBanners} />

      {/* 4. Post-Login Personalized Section (streamed via Suspense) */}
      {session && (
        <Suspense
          fallback={
            <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-6">
              {Array.from({ length: 6 }).map((_, idx) => (
                <div key={idx} className="af-card h-56 animate-pulse bg-slate-100/80" />
              ))}
            </div>
          }
        >
          <PersonalizedRecommendationsSection userId={session.user.id} />
        </Suspense>
      )}

      {/* 5. Quick Access Menu (3-col mobile unified card, 6-col desktop) */}
      <section
        aria-labelledby="quick-access-heading"
        className="af-card p-4 sm:p-5 md:border-0 md:bg-transparent md:p-0 md:shadow-none"
      >
        <div className="mb-3.5 flex items-center justify-between gap-2 sm:mb-4">
          <h2
            id="quick-access-heading"
            className="font-heading text-base font-extrabold text-slate-900 sm:text-lg"
          >
            Akses Cepat Layanan
          </h2>
          <Link
            href="/layanan"
            className="inline-flex shrink-0 items-center gap-1 whitespace-nowrap text-xs font-bold text-brand-deep hover:underline"
          >
            Semua Layanan <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
          </Link>
        </div>
        <div className="grid grid-cols-3 gap-2.5 sm:grid-cols-3 md:grid-cols-6 md:gap-4">
          {QUICK_ACCESS_ITEMS.map((item) => {
            const Icon = item.icon;
            return (
              <Link
                key={item.title}
                href={item.href}
                className="group flex flex-col items-center rounded-xl border border-slate-100 bg-canvas/70 p-2.5 text-center touch-manipulation transition-all duration-200 hover:-translate-y-0.5 hover:border-brand hover:bg-brand-soft/40 sm:items-start sm:rounded-2xl sm:border-slate-200 sm:bg-white sm:p-4 sm:text-left sm:shadow-card"
              >
                <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-brand-soft text-brand-deep transition-colors group-hover:bg-brand-deep group-hover:text-white">
                  <Icon className="h-5 w-5" aria-hidden="true" />
                </span>
                <span className="mt-2 line-clamp-2 font-heading text-xs font-semibold leading-tight text-slate-900 sm:mt-3 sm:font-bold sm:text-sm">
                  {item.title}
                </span>
                <span className="mt-1 hidden text-xs leading-snug text-slate-500 sm:block">
                  {item.desc}
                </span>
              </Link>
            );
          })}
        </div>
      </section>

      {/* 6a. Latest Catalog (2-col mobile grid inside unified white card -> 3-col tablet -> 5-col desktop) */}
      <section
        aria-labelledby="latest-catalog-heading"
        className="af-card p-4 sm:p-5 lg:border-0 lg:bg-transparent lg:p-0 lg:shadow-none"
      >
        <div className="mb-4 flex items-end justify-between gap-3">
          <div className="min-w-0">
            <h2
              id="latest-catalog-heading"
              className="font-heading text-lg font-extrabold text-slate-900 sm:text-xl"
            >
              Koleksi Terbaru
            </h2>
            <p className="text-xs text-slate-500">
              Judul buku tercetak dan e-book yang baru masuk katalog.
            </p>
          </div>
          <Link
            href="/catalog"
            className="hidden shrink-0 items-center gap-1 whitespace-nowrap text-xs font-bold text-brand-deep hover:underline sm:inline-flex"
          >
            Lihat Semua <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
          </Link>
        </div>

        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5 lg:gap-4">
          {latestBooks.map((book, idx) => {
            const isAvailable = book.format === "EBOOK" || book.availableCopies > 0;
            const d = new Date(book.createdAt);
            const shortDate = `${String(d.getDate()).padStart(2, "0")}/${String(
              d.getMonth() + 1
            ).padStart(2, "0")}`;
            return (
              <Link
                key={book.id}
                href={`/catalog/${book.id}`}
                className={`group flex flex-col rounded-2xl border border-slate-200 bg-white p-2.5 shadow-card touch-manipulation transition-all duration-200 hover:-translate-y-0.5 hover:border-brand/50 hover:shadow-md sm:p-3.5 ${
                  idx >= 6 ? "hidden lg:flex" : ""
                }`}
              >
                <div className="relative">
                  <BookCover
                    title={book.title}
                    author={book.author}
                    callNumber={book.callNumber}
                    coverUrl={book.coverUrl}
                    format={book.format}
                  />
                  <span className="pointer-events-none absolute right-2 top-2 z-20 rounded-md bg-slate-900/80 px-2 py-0.5 font-mono text-[10px] font-semibold text-white backdrop-blur-[1px]">
                    <span className="sm:hidden">{shortDate}</span>
                    <span className="hidden sm:inline">{formatDateId(book.createdAt)}</span>
                  </span>
                </div>

                <div className="mt-2.5 flex flex-wrap items-center justify-between gap-1">
                  <span className="rounded-md bg-brand-soft px-1.5 py-0.5 text-[10px] font-bold text-brand-deep sm:px-2 sm:text-[11px]">
                    {formatBookFormatLabel(book.format)}
                  </span>
                  <span
                    className={`rounded-md px-1.5 py-0.5 text-[10px] font-semibold sm:px-2 sm:text-[11px] ${
                      isAvailable
                        ? "bg-emerald-50 text-emerald-700"
                        : "bg-amber-50 text-amber-700"
                    }`}
                  >
                    {book.format === "EBOOK"
                      ? "Digital"
                      : book.availableCopies > 0
                        ? `Tersedia (${book.availableCopies})`
                        : "Dipinjam"}
                  </span>
                </div>

                <h3 className="mt-2 line-clamp-2 font-heading text-xs font-bold leading-snug text-slate-900 group-hover:text-brand-deep sm:text-sm">
                  {book.title}
                </h3>
                <p className="mt-1 line-clamp-1 text-[11px] text-slate-500 sm:text-xs">
                  {book.author}
                </p>
                <p className="mt-auto pt-2 font-mono text-[10px] text-slate-400 sm:text-[11px]">
                  {book.callNumber}
                </p>
              </Link>
            );
          })}
        </div>

        <div className="mt-4 sm:hidden">
          <Link href="/catalog" className="af-btn-secondary w-full justify-center text-xs">
            Lihat Semua Koleksi
            <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
          </Link>
        </div>
      </section>

      {/* 6b. Latest Events (2-col mobile grid inside unified white card -> 4-col desktop) */}
      <section
        aria-labelledby="latest-events-heading"
        className="af-card p-4 sm:p-5 lg:border-0 lg:bg-transparent lg:p-0 lg:shadow-none"
      >
        <div className="mb-4 flex items-end justify-between gap-3">
          <div className="min-w-0">
            <h2
              id="latest-events-heading"
              className="font-heading text-lg font-extrabold text-slate-900 sm:text-xl"
            >
              Agenda &amp; Kegiatan Terbaru
            </h2>
            <p className="text-xs text-slate-500">
              Bedah buku, lokakarya sitasi, dan pameran arsip perpustakaan.
            </p>
          </div>
          <Link
            href="/berita#agenda"
            className="hidden shrink-0 items-center gap-1 whitespace-nowrap text-xs font-bold text-brand-deep hover:underline sm:inline-flex"
          >
            Lihat Semua <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
          </Link>
        </div>

        <div className="grid grid-cols-2 gap-3 sm:grid-cols-2 lg:grid-cols-4 lg:gap-4">
          {latestEvents.map((ev, idx) => (
            <article
              key={ev.id}
              className={`flex flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-card ${
                idx >= 4 ? "hidden lg:flex" : ""
              }`}
            >
              <div className="relative flex aspect-[4/3] flex-col justify-between bg-brand-deep p-3 text-white sm:p-4">
                {ev.posterUrl ? (
                  <Image
                    src={ev.posterUrl}
                    alt={ev.title}
                    fill
                    sizes="(max-width: 640px) 46vw, (max-width: 1024px) 45vw, 288px"
                    quality={75}
                    unoptimized={!isOptimizableBlobUrl(ev.posterUrl)}
                    className="object-cover"
                  />
                ) : null}
                <div className="relative z-10 flex flex-wrap items-center justify-between gap-1.5">
                  <span className="inline-flex items-center gap-1 rounded-md bg-slate-900/75 px-2 py-0.5 font-mono text-[10px] font-semibold text-white">
                    <CalendarDays className="h-3 w-3" aria-hidden="true" />
                    {formatDateId(ev.eventDate)}
                  </span>
                  <span
                    className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                      ev.status === "OPEN"
                        ? "bg-emerald-500 text-white"
                        : "bg-rose-500 text-white"
                    }`}
                  >
                    {ev.status === "OPEN" ? "Open" : "Closed"}
                  </span>
                </div>
                {!ev.posterUrl && (
                  <p className="relative z-10 line-clamp-2 font-heading text-xs font-bold text-white sm:text-sm">
                    {ev.title}
                  </p>
                )}
              </div>

              <div className="flex flex-1 flex-col p-3 sm:p-4">
                <h3 className="line-clamp-2 font-heading text-xs font-bold leading-snug text-slate-900 sm:text-sm">
                  {ev.title}
                </h3>
                <p className="mt-1.5 hidden line-clamp-2 text-xs leading-relaxed text-slate-600 sm:block">
                  {ev.description}
                </p>
                <p className="mt-2 line-clamp-1 text-[11px] font-medium text-slate-500">
                  {ev.location}
                </p>
                <div className="mt-auto pt-2.5">
                  {ev.status === "OPEN" && ev.registrationUrl ? (
                    <a
                      href={ev.registrationUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 text-xs font-bold text-brand-deep hover:underline"
                    >
                      Daftar <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                    </a>
                  ) : (
                    <Link
                      href="/berita#agenda"
                      className="text-xs font-semibold text-slate-500 hover:text-brand-deep"
                    >
                      Detail &rarr;
                    </Link>
                  )}
                </div>
              </div>
            </article>
          ))}
        </div>

        <div className="mt-4 sm:hidden">
          <Link href="/berita#agenda" className="af-btn-secondary w-full justify-center text-xs">
            Lihat Semua Event
            <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
          </Link>
        </div>
      </section>

      {/* 7. Today's Operational Hours */}
      <section aria-labelledby="hours-heading" className="space-y-4">
        <div className="flex flex-wrap items-end justify-between gap-2">
          <div>
            <h2 id="hours-heading" className="font-heading text-xl font-extrabold text-slate-900">
              Jam Layanan Hari Ini
            </h2>
            <p className="text-xs text-slate-500">
              Status langsung mengikuti waktu WIB (Asia/Jakarta) saat ini:{" "}
              <span className="font-mono font-semibold text-slate-700">
                {jakartaNow.timeHHmm} WIB
              </span>
            </p>
          </div>
          <Link
            href="/panduan#jam-layanan"
            className="shrink-0 whitespace-nowrap text-xs font-bold text-brand-deep hover:underline"
          >
            Jadwal Lengkap &rarr;
          </Link>
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-5">
          {hours.map((zone) => {
            const openNow = isZoneOpenNow(zone);
            return (
              <div
                key={zone.id}
                className="af-card flex flex-col justify-between p-4"
              >
                <div className="flex items-start justify-between gap-2">
                  <h3 className="font-heading text-sm font-bold text-slate-900">
                    {zone.zoneName}
                  </h3>
                  <span
                    className={`shrink-0 rounded-full px-2.5 py-0.5 text-[11px] font-bold ${
                      openNow
                        ? "bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200"
                        : "bg-rose-50 text-rose-700 ring-1 ring-rose-200"
                    }`}
                  >
                    {openNow ? "BUKA" : "TUTUP"}
                  </span>
                </div>
                <p className="mt-1.5 text-xs text-slate-500">{zone.locationLabel}</p>
                <div className="mt-4 flex items-center justify-between border-t border-slate-100 pt-2.5 text-xs">
                  <span className="text-slate-500">{zone.dayType}</span>
                  <span className="inline-flex items-center gap-1 font-mono font-semibold text-slate-800">
                    <Clock className="h-3.5 w-3.5 text-brand-deep" aria-hidden="true" />
                    {zone.openTime} - {zone.closeTime}
                  </span>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* 8. Berita & Informasi (Full-Width Card Grid, max 6 desktop / 4 mobile) */}
      <section
        aria-labelledby="news-heading"
        className="af-card p-4 sm:p-6 md:border-0 md:bg-transparent md:p-0 md:shadow-none"
      >
        <div className="mb-4 flex items-end justify-between gap-3">
          <div className="min-w-0">
            <h2
              id="news-heading"
              className="font-heading text-lg font-extrabold text-slate-900 sm:text-xl"
            >
              Berita &amp; Informasi
            </h2>
            <p className="text-xs text-slate-500">
              Pembaruan layanan, koleksi baru, dan kebijakan perpustakaan.
            </p>
          </div>
          <Link
            href="/berita"
            className="hidden shrink-0 items-center gap-1 whitespace-nowrap text-xs font-bold text-brand-deep hover:underline sm:inline-flex"
          >
            Lihat Semua <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
          </Link>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {latestNews.map((item, idx) => (
            <article
              key={item.id}
              className={`group flex flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-card transition-all hover:border-brand hover:shadow-floating ${
                idx >= 4 ? "hidden sm:flex" : ""
              }`}
            >
              <Link href={`/berita/${item.slug}`} className="flex flex-1 flex-col">
                {item.imageUrl && (
                  <div className="relative aspect-[16/9] w-full overflow-hidden bg-slate-100">
                    <Image
                      src={item.imageUrl}
                      alt={item.title}
                      fill
                      sizes="(max-width: 640px) 92vw, (max-width: 1024px) 46vw, 390px"
                      quality={75}
                      unoptimized={!isOptimizableBlobUrl(item.imageUrl)}
                      className="object-cover transition-transform duration-300 group-hover:scale-[1.03]"
                    />
                  </div>
                )}

                <div className="flex flex-1 flex-col p-4 sm:p-5">
                  <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] font-medium text-slate-400">
                    <span className="inline-flex items-center gap-1 font-mono text-slate-500">
                      <CalendarDays className="h-3.5 w-3.5 text-brand-deep" aria-hidden="true" />
                      {formatDateId(item.publishedAt)}
                    </span>
                    <span className="inline-flex items-center gap-1 font-mono">
                      <Eye className="h-3.5 w-3.5" aria-hidden="true" />
                      {item.viewCount.toLocaleString("id-ID")} dibaca
                    </span>
                  </div>

                  <h3 className="mt-2.5 line-clamp-2 font-heading text-sm font-bold leading-snug text-slate-900 group-hover:text-brand-deep sm:text-base">
                    {item.title}
                  </h3>
                  <p className="mt-2 line-clamp-3 text-xs leading-relaxed text-slate-600 sm:text-sm">
                    {item.excerpt}
                  </p>

                  <div className="mt-auto pt-4">
                    <span className="inline-flex items-center gap-1 text-xs font-bold text-brand-deep group-hover:underline">
                      Baca selengkapnya <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                    </span>
                  </div>
                </div>
              </Link>
            </article>
          ))}
        </div>

        <div className="mt-4 sm:hidden">
          <Link href="/berita" className="af-btn-secondary w-full justify-center text-xs">
            Lihat Semua Berita
            <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
          </Link>
        </div>
      </section>

      {/* 9. E-Resources & Jejaring Jurnal (Full-Width Spacious Logo Cards) */}
      <section aria-labelledby="eresources-heading" className="af-card p-5 sm:p-6">
        <div className="flex items-center justify-between gap-3 border-b border-slate-100 pb-4">
          <div className="min-w-0">
            <h2
              id="eresources-heading"
              className="font-heading text-lg font-extrabold text-slate-900 sm:text-xl"
            >
              E-Resources &amp; Jejaring Jurnal
            </h2>
            <p className="text-xs text-slate-500 sm:text-sm">
              Akses langsung basis data ilmiah, indeks riset, dan repositori mitra
            </p>
          </div>
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-brand-soft text-brand-deep">
            <Globe className="h-5 w-5" aria-hidden="true" />
          </span>
        </div>

        <div className="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {resources.map((res) => (
            <a
              key={res.id}
              href={res.url}
              target="_blank"
              rel="noopener noreferrer"
              className="group flex flex-col rounded-2xl border border-slate-200 bg-canvas/70 p-4 transition-all hover:border-brand hover:bg-brand-soft/35 hover:shadow-card"
            >
              <div className="flex h-20 w-full items-center justify-center overflow-hidden rounded-xl border border-slate-200/80 bg-white px-5 py-3">
                {res.logoUrl ? (
                  <Image
                    src={res.logoUrl}
                    alt={`Logo ${res.name}`}
                    width={180}
                    height={56}
                    unoptimized={!isOptimizableBlobUrl(res.logoUrl)}
                    className="max-h-12 w-auto max-w-[180px] object-contain transition-transform duration-200 group-hover:scale-[1.03]"
                  />
                ) : (
                  <span className="inline-flex h-12 min-w-[76px] items-center justify-center rounded-xl bg-brand-deep px-4 font-mono text-sm font-extrabold tracking-wide text-white">
                    {res.logoText}
                  </span>
                )}
              </div>

              <div className="mt-3.5 flex flex-1 flex-col">
                <div className="flex items-center justify-between gap-2">
                  <span className="inline-flex rounded-full bg-brand-soft px-2.5 py-0.5 text-[11px] font-semibold text-brand-deep">
                    {res.category}
                  </span>
                  <ExternalLink
                    className="h-4 w-4 shrink-0 text-slate-400 transition-colors group-hover:text-brand-deep"
                    aria-hidden="true"
                  />
                </div>
                <h3 className="mt-2 font-heading text-base font-bold text-slate-900 group-hover:text-brand-deep">
                  {res.name}
                </h3>
                <p className="mt-1.5 line-clamp-2 text-xs leading-relaxed text-slate-600 sm:text-sm">
                  {res.description}
                </p>
              </div>
            </a>
          ))}
        </div>
      </section>

      {/* 9. Today's Analytics Card */}
      <section
        aria-labelledby="analytics-heading"
        className="overflow-hidden rounded-2xl bg-brand-deep p-6 text-white shadow-floating sm:p-7"
      >
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-blue-100">
              <TrendingUp className="h-4 w-4" aria-hidden="true" />
              Statistik Harian Langsung ({analytics.dateYmd} WIB)
            </div>
            <h2 id="analytics-heading" className="mt-1 font-heading text-xl font-extrabold text-white">
              Aktivitas Perpustakaan Hari Ini
            </h2>
          </div>
          <span className="inline-flex items-center gap-1.5 rounded-full bg-white/15 px-3 py-1 font-mono text-xs font-semibold text-white">
            <BookOpenCheck className="h-3.5 w-3.5" aria-hidden="true" />
            Data Real-Time Neon DB
          </span>
        </div>

        <div className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
          {[
            { label: "Pengunjung Fisik", value: analytics.physicalVisitors },
            { label: "Peminjaman Buku", value: analytics.loansToday },
            { label: "Pengembalian Buku", value: analytics.returnsToday },
            { label: "Reservasi Ruangan", value: analytics.roomReservationsToday },
            { label: "Akses Koleksi Digital", value: analytics.digitalAccessToday },
          ].map((metric) => (
            <div
              key={metric.label}
              className="rounded-xl bg-white/12 p-4 ring-1 ring-white/15"
            >
              <p className="text-xs font-medium text-blue-100">{metric.label}</p>
              <p className="mt-1.5 font-mono text-2xl font-extrabold text-white">
                {metric.value.toLocaleString("id-ID")}
              </p>
            </div>
          ))}
        </div>

        {analytics.zoneBreakdown.length > 0 && (
          <div className="mt-5 border-t border-white/15 pt-4">
            <p className="text-xs font-semibold uppercase tracking-wider text-blue-100">
              Distribusi Kunjungan per Zona Hari Ini
            </p>
            <div className="mt-2.5 grid grid-cols-2 gap-2.5 sm:grid-cols-3 lg:grid-cols-5">
              {analytics.zoneBreakdown.map((z) => (
                <div
                  key={z.zoneName}
                  className="flex items-center justify-between rounded-xl bg-white px-3.5 py-2.5 text-slate-900"
                >
                  <span className="truncate text-xs font-semibold text-slate-700">
                    {z.zoneName}
                  </span>
                  <span className="ml-2 font-mono text-sm font-extrabold text-brand-deep">
                    {z.total}
                  </span>
                </div>
              ))}
            </div>
          </div>
        )}
      </section>
    </div>
  );
}

