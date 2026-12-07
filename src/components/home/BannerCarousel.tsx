"use client";

import { ArrowRight, ChevronLeft, ChevronRight, Pause, Play } from "lucide-react";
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
      className="relative overflow-hidden rounded-2xl border border-brand-deep/15 bg-brand-deep text-white shadow-card"
    >
      {/* Full-bleed Background Image (when uploaded) or Default Brand Pattern */}
      {current.imageUrl ? (
        <>
          <Image
            src={current.imageUrl}
            alt={current.title}
            fill
            priority={index === 0}
            sizes="(max-width: 1280px) 100vw, 1280px"
            quality={85}
            unoptimized={!isOptimizableBlobUrl(current.imageUrl)}
            className="object-cover object-center"
          />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 bg-gradient-to-r from-slate-950/60 via-slate-950/30 to-slate-950/10"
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

      <div className="relative z-10 flex min-h-[195px] flex-col justify-center p-4 sm:min-h-[240px] sm:p-7 lg:min-h-[300px] lg:p-10">
        <div className="max-w-xl lg:max-w-2xl">
          <span className="inline-flex items-center rounded-full bg-white/15 px-2.5 py-0.5 font-mono text-[10px] font-semibold uppercase tracking-wider text-blue-50 backdrop-blur-[2px] sm:px-3 sm:py-1 sm:text-[11px]">
            Pengumuman {String((index % count) + 1).padStart(2, "0")} /{" "}
            {String(count).padStart(2, "0")}
          </span>
          <h2 className="mt-2 font-heading text-lg font-extrabold leading-snug text-white drop-shadow-sm sm:mt-3 sm:text-2xl lg:text-[28px]">
            {current.title}
          </h2>
          {current.subtitle && (
            <p className="mt-1.5 line-clamp-2 max-w-xl text-xs leading-relaxed text-blue-50/95 drop-shadow-sm sm:mt-2 sm:line-clamp-3 sm:text-sm">
              {current.subtitle}
            </p>
          )}

          {current.linkUrl && (
            <div className="mt-3.5 sm:mt-5">
              {isExternal ? (
                <a
                  href={current.linkUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex min-h-[40px] touch-manipulation items-center gap-2 rounded-xl bg-white px-3.5 py-2 text-xs font-bold text-brand-deep shadow-sm transition-colors hover:bg-brand-soft sm:px-4 sm:py-2.5"
                >
                  Lihat Detail
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </a>
              ) : (
                <Link
                  href={current.linkUrl}
                  className="inline-flex min-h-[40px] touch-manipulation items-center gap-2 rounded-xl bg-white px-3.5 py-2 text-xs font-bold text-brand-deep shadow-sm transition-colors hover:bg-brand-soft sm:px-4 sm:py-2.5"
                >
                  Lihat Detail
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </Link>
              )}
            </div>
          )}
        </div>
      </div>

      {/* Controls & pagination dots */}
      {count > 1 && (
        <div className="relative z-10 flex items-center justify-between border-t border-white/15 bg-slate-950/25 px-4 py-2 backdrop-blur-[2px] sm:px-6 sm:py-2.5">
          <div className="flex items-center gap-2" role="tablist" aria-label="Pilih slide pengumuman">
            {banners.map((item, i) => (
              <button
                key={item.id}
                type="button"
                role="tab"
                aria-selected={i === index}
                aria-label={`Tampilkan pengumuman ${i + 1}`}
                onClick={() => setIndex(i)}
                className={`h-2 touch-manipulation rounded-full transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white ${
                  i === index ? "w-6 bg-white sm:w-7" : "w-2 bg-white/40 hover:bg-white/70"
                }`}
              />
            ))}
          </div>

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => setPaused((v) => !v)}
              aria-label={paused ? "Lanjutkan putar otomatis" : "Jeda putar otomatis"}
              className="flex h-9 w-9 touch-manipulation items-center justify-center rounded-lg bg-white/15 text-white hover:bg-white/25"
            >
              {paused ? (
                <Play className="h-3.5 w-3.5" aria-hidden="true" />
              ) : (
                <Pause className="h-3.5 w-3.5" aria-hidden="true" />
              )}
            </button>
            <button
              type="button"
              onClick={() => setIndex((prev) => (prev - 1 + count) % count)}
              aria-label="Pengumuman sebelumnya"
              className="flex h-9 w-9 touch-manipulation items-center justify-center rounded-lg bg-white/15 text-white hover:bg-white/25"
            >
              <ChevronLeft className="h-4 w-4" aria-hidden="true" />
            </button>
            <button
              type="button"
              onClick={() => setIndex((prev) => (prev + 1) % count)}
              aria-label="Pengumuman berikutnya"
              className="flex h-9 w-9 touch-manipulation items-center justify-center rounded-lg bg-white/15 text-white hover:bg-white/25"
            >
              <ChevronRight className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
        </div>
      )}
    </section>
  );
}

