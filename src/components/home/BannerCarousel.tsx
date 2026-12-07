"use client";

import { ArrowRight, ChevronLeft, ChevronRight } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { useEffect, useState } from "react";
import type { Banner } from "@/db/schema";
import { isOptimizableBlobUrl } from "@/lib/blob";

export function BannerCarousel({ banners }: { banners: Banner[] }) {
  const [index, setIndex] = useState(0);
  const [paused, setPaused] = useState(false);

  const count = banners.length;

  useEffect(() => {
    if (count <= 1 || paused) return;
    const media = window.matchMedia("(prefers-reduced-motion: reduce)");
    if (media.matches) return;

    const timer = window.setInterval(() => {
      setIndex((prev) => (prev + 1) % count);
    }, 6500);
    return () => window.clearInterval(timer);
  }, [count, paused]);

  if (count === 0) return null;

  const current = banners[index % count];
  const isExternal = current.linkUrl?.startsWith("https://");

  return (
    <section
      aria-roledescription="carousel"
      aria-label="Pengumuman perpustakaan"
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      onFocus={() => setPaused(true)}
      onBlur={() => setPaused(false)}
      className="relative flex aspect-[12/5] min-h-[148px] w-full flex-col justify-center overflow-hidden rounded-2xl border border-brand-deep/15 bg-brand-deep text-white shadow-card sm:aspect-[16/5] sm:min-h-[210px] lg:aspect-[21/6] lg:min-h-[260px]"
    >
      {/* Full-bleed Panoramic Background Image or Default Brand Pattern */}
      {current.imageUrl ? (
        <>
          <Image
            src={current.imageUrl}
            alt={current.title}
            fill
            priority={index === 0}
            sizes="(max-width: 640px) 100vw, (max-width: 1280px) 96vw, 1280px"
            quality={85}
            unoptimized={!isOptimizableBlobUrl(current.imageUrl)}
            className="object-cover object-center"
          />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 bg-gradient-to-r from-slate-950/65 via-slate-950/35 to-transparent"
          />
        </>
      ) : (
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 opacity-15"
          style={{
            backgroundImage:
              "radial-gradient(circle at 85% 25%, #4B9DEF 0%, transparent 48%), radial-gradient(circle at 12% 85%, #93C5FD 0%, transparent 40%)",
          }}
        />
      )}

      {/* Text Content Overlay */}
      <div className="relative z-10 flex w-full items-center px-9 pb-6 pt-3.5 sm:px-14 sm:pb-8 sm:pt-6 lg:px-16">
        <div className={current.imageUrl ? "max-w-[74%] sm:max-w-[60%]" : "max-w-xl lg:max-w-2xl"}>
          <span className="hidden items-center rounded-full bg-white/15 px-3 py-0.5 font-mono text-[11px] font-semibold uppercase tracking-wider text-blue-50 backdrop-blur-[2px] sm:inline-flex">
            Pengumuman {String((index % count) + 1).padStart(2, "0")} /{" "}
            {String(count).padStart(2, "0")}
          </span>

          <h2 className="line-clamp-2 font-heading text-sm font-extrabold leading-tight text-white drop-shadow-sm sm:mt-2 sm:text-xl sm:leading-snug lg:text-[26px]">
            {current.title}
          </h2>

          {current.subtitle && (
            <p className="mt-1 line-clamp-2 text-[11px] leading-snug text-blue-50/95 drop-shadow-sm sm:mt-1.5 sm:text-sm sm:leading-relaxed">
              {current.subtitle}
            </p>
          )}

          {current.linkUrl && (
            <div className="mt-2 sm:mt-4">
              {isExternal ? (
                <a
                  href={current.linkUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex touch-manipulation items-center gap-1.5 rounded-lg bg-white px-2.5 py-1 text-[11px] font-bold text-brand-deep shadow-sm transition-colors hover:bg-brand-soft sm:min-h-[38px] sm:rounded-xl sm:px-4 sm:py-2 sm:text-xs"
                >
                  Lihat Detail
                  <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                </a>
              ) : (
                <Link
                  href={current.linkUrl}
                  className="inline-flex touch-manipulation items-center gap-1.5 rounded-lg bg-white px-2.5 py-1 text-[11px] font-bold text-brand-deep shadow-sm transition-colors hover:bg-brand-soft sm:min-h-[38px] sm:rounded-xl sm:px-4 sm:py-2 sm:text-xs"
                >
                  Lihat Detail
                  <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                </Link>
              )}
            </div>
          )}
        </div>
      </div>

      {/* Left & Right Floating Arrows (Reference Panoramic Style) */}
      {count > 1 && (
        <>
          <button
            type="button"
            onClick={() => setIndex((prev) => (prev - 1 + count) % count)}
            aria-label="Pengumuman sebelumnya"
            className="absolute left-1.5 top-1/2 z-20 flex h-8 w-8 -translate-y-1/2 touch-manipulation items-center justify-center rounded-full bg-slate-950/30 text-white backdrop-blur-[2px] transition-colors hover:bg-slate-950/55 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white sm:left-3 sm:h-10 sm:w-10"
          >
            <ChevronLeft className="h-4 w-4 sm:h-5 sm:w-5" aria-hidden="true" />
          </button>

          <button
            type="button"
            onClick={() => setIndex((prev) => (prev + 1) % count)}
            aria-label="Pengumuman berikutnya"
            className="absolute right-1.5 top-1/2 z-20 flex h-8 w-8 -translate-y-1/2 touch-manipulation items-center justify-center rounded-full bg-slate-950/30 text-white backdrop-blur-[2px] transition-colors hover:bg-slate-950/55 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white sm:right-3 sm:h-10 sm:w-10"
          >
            <ChevronRight className="h-4 w-4 sm:h-5 sm:w-5" aria-hidden="true" />
          </button>

          {/* Compact Floating Pagination Dots at Bottom Center */}
          <div
            className="absolute bottom-2 left-1/2 z-20 flex -translate-x-1/2 items-center gap-1.5 rounded-full bg-slate-950/25 px-2.5 py-1 backdrop-blur-[2px] sm:bottom-3"
            role="tablist"
            aria-label="Pilih slide pengumuman"
          >
            {banners.map((item, i) => (
              <button
                key={item.id}
                type="button"
                role="tab"
                aria-selected={i === index}
                aria-label={`Tampilkan pengumuman ${i + 1}`}
                onClick={() => setIndex(i)}
                className={`h-1.5 touch-manipulation rounded-full transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white sm:h-2 ${
                  i === index ? "w-5 bg-white sm:w-6" : "w-1.5 bg-white/45 hover:bg-white/80 sm:w-2"
                }`}
              />
            ))}
          </div>
        </>
      )}
    </section>
  );
}
