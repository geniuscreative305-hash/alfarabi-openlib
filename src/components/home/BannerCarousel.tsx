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
      {/* Subtle geometric pattern */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 opacity-15"
        style={{
          backgroundImage:
            "radial-gradient(circle at 85% 25%, #4B9DEF 0%, transparent 48%), radial-gradient(circle at 12% 85%, #93C5FD 0%, transparent 40%)",
        }}
      />

      <div className="relative z-10 grid grid-cols-1 gap-6 p-6 sm:p-8 lg:grid-cols-12 lg:items-center">
        <div className={current.imageUrl ? "lg:col-span-7" : "lg:col-span-10"}>
          <span className="inline-flex items-center rounded-full bg-white/15 px-3 py-1 font-mono text-[11px] font-semibold uppercase tracking-wider text-blue-50">
            Pengumuman {String((index % count) + 1).padStart(2, "0")} /{" "}
            {String(count).padStart(2, "0")}
          </span>
          <h2 className="mt-3 font-heading text-xl font-extrabold leading-snug text-white sm:text-2xl">
            {current.title}
          </h2>
          {current.subtitle && (
            <p className="mt-2 max-w-2xl text-sm leading-relaxed text-blue-100">
              {current.subtitle}
            </p>
          )}

          {current.linkUrl && (
            <div className="mt-5">
              {isExternal ? (
                <a
                  href={current.linkUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-2 rounded-xl bg-white px-4 py-2.5 text-xs font-bold text-brand-deep transition-colors hover:bg-brand-soft"
                >
                  Lihat Detail
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </a>
              ) : (
                <Link
                  href={current.linkUrl}
                  className="inline-flex items-center gap-2 rounded-xl bg-white px-4 py-2.5 text-xs font-bold text-brand-deep transition-colors hover:bg-brand-soft"
                >
                  Lihat Detail
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </Link>
              )}
            </div>
          )}
        </div>

        {current.imageUrl && (
          <div className="lg:col-span-5">
            <div className="relative aspect-[16/9] overflow-hidden rounded-xl border border-white/20 bg-white/10">
              <Image
                src={current.imageUrl}
                alt={current.title}
                fill
                priority={index === 0}
                sizes="(max-width: 1024px) 100vw, 480px"
                quality={80}
                unoptimized={!isOptimizableBlobUrl(current.imageUrl)}
                className="object-cover"
              />
            </div>
          </div>
        )}
      </div>

      {/* Controls & pagination dots */}
      {count > 1 && (
        <div className="relative z-10 flex items-center justify-between border-t border-white/15 bg-black/10 px-6 py-3">
          <div className="flex items-center gap-2" role="tablist" aria-label="Pilih slide pengumuman">
            {banners.map((item, i) => (
              <button
                key={item.id}
                type="button"
                role="tab"
                aria-selected={i === index}
                aria-label={`Tampilkan pengumuman ${i + 1}`}
                onClick={() => setIndex(i)}
                className={`h-2 rounded-full transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white ${
                  i === index ? "w-7 bg-white" : "w-2 bg-white/40 hover:bg-white/70"
                }`}
              />
            ))}
          </div>

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => setPaused((v) => !v)}
              aria-label={paused ? "Lanjutkan putar otomatis" : "Jeda putar otomatis"}
              className="flex h-8 w-8 items-center justify-center rounded-lg bg-white/15 text-white hover:bg-white/25"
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
              className="flex h-8 w-8 items-center justify-center rounded-lg bg-white/15 text-white hover:bg-white/25"
            >
              <ChevronLeft className="h-4 w-4" aria-hidden="true" />
            </button>
            <button
              type="button"
              onClick={() => setIndex((prev) => (prev + 1) % count)}
              aria-label="Pengumuman berikutnya"
              className="flex h-8 w-8 items-center justify-center rounded-lg bg-white/15 text-white hover:bg-white/25"
            >
              <ChevronRight className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
        </div>
      )}
    </section>
  );
}

