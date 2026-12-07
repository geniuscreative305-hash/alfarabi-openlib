"use client";

import Image from "next/image";
import { useState } from "react";
import { isOptimizableBlobUrl } from "@/lib/blob";

interface BookCoverProps {
  title: string;
  author: string;
  callNumber: string;
  coverUrl?: string | null;
  format?: "PHYSICAL" | "EBOOK" | "HYBRID";
  className?: string;
}

function isRenderableHttpsUrl(url?: string | null): url is string {
  if (!url) return false;
  try {
    const parsed = new URL(url);
    return parsed.protocol === "https:";
  } catch {
    return false;
  }
}

function pickPalette(callNumber: string) {
  const palettes = [
    { bg: "#1E6CC7", accent: "#4B9DEF", spine: "#134B8E", light: "#EBF5FF" },
    { bg: "#0F3D6E", accent: "#38BDF8", spine: "#092747", light: "#E0F2FE" },
    { bg: "#1E4E79", accent: "#60A5FA", spine: "#133452", light: "#EFF6FF" },
    { bg: "#1B4332", accent: "#10B981", spine: "#102B20", light: "#ECFDF5" },
    { bg: "#334155", accent: "#4B9DEF", spine: "#1E293B", light: "#F1F5F9" },
  ];
  let hash = 0;
  for (let i = 0; i < callNumber.length; i += 1) {
    hash = (hash * 31 + callNumber.charCodeAt(i)) % palettes.length;
  }
  return palettes[Math.abs(hash) % palettes.length];
}

export function BookCover({
  title,
  author,
  callNumber,
  coverUrl,
  format = "PHYSICAL",
  className = "aspect-[3/4] w-full",
}: BookCoverProps) {
  const [imageFailed, setImageFailed] = useState(false);
  const [loaded, setLoaded] = useState(false);
  const validUrl = isRenderableHttpsUrl(coverUrl) && !imageFailed ? coverUrl : null;
  const palette = pickPalette(callNumber);

  if (validUrl) {
    const canOptimize = isOptimizableBlobUrl(validUrl);
    return (
      <div
        className={`relative overflow-hidden rounded-xl border border-slate-200 bg-slate-100 ${className}`}
      >
        {!loaded && (
          <div
            aria-hidden="true"
            className="absolute inset-0 animate-pulse bg-gradient-to-br from-slate-100 via-slate-200/70 to-slate-100"
          />
        )}
        <Image
          src={validUrl}
          alt={`Sampul buku ${title}`}
          fill
          sizes="(max-width: 640px) 46vw, (max-width: 1024px) 30vw, 220px"
          quality={75}
          unoptimized={!canOptimize}
          onLoad={() => setLoaded(true)}
          onError={() => setImageFailed(true)}
          className={`object-cover transition-all duration-300 group-hover:scale-[1.03] ${
            loaded ? "opacity-100" : "opacity-0"
          }`}
        />
      </div>
    );
  }

  return (
    <div
      className={`relative flex flex-col justify-between overflow-hidden rounded-xl border border-slate-200/80 px-3.5 pb-3.5 pt-8 text-white select-none sm:px-4 sm:pb-4 sm:pt-9 ${className}`}
      style={{ backgroundColor: palette.bg }}
      aria-label={`Sampul editorial ${title}`}
    >
      {/* Editorial spine stripe */}
      <div
        className="pointer-events-none absolute inset-y-0 left-0 w-2.5"
        style={{ backgroundColor: palette.spine }}
        aria-hidden="true"
      />
      {/* Subtle geometric bookplate ornament SVG */}
      <svg
        viewBox="0 0 120 120"
        className="pointer-events-none absolute -right-6 -bottom-6 h-32 w-32 opacity-15"
        aria-hidden="true"
      >
        <circle cx="60" cy="60" r="52" fill="none" stroke="white" strokeWidth="2" />
        <circle cx="60" cy="60" r="36" fill="none" stroke="white" strokeWidth="1.5" />
        <line x1="8" y1="60" x2="112" y2="60" stroke="white" strokeWidth="1" />
        <line x1="60" y1="8" x2="60" y2="112" stroke="white" strokeWidth="1" />
      </svg>

      <div className="relative z-10 pl-2">
        <div className="flex items-center justify-between gap-2">
          <span className="font-mono text-[10px] font-semibold tracking-wider uppercase text-white/80">
            AL FARABI LIB
          </span>
          <span
            className="rounded px-1.5 py-0.5 font-mono text-[10px] font-semibold"
            style={{ backgroundColor: palette.light, color: palette.spine }}
          >
            {format === "EBOOK" ? "E-BOOK" : format === "HYBRID" ? "HYBRID" : "FISIK"}
          </span>
        </div>
        <div
          className="mt-3 h-0.5 w-10 rounded-full"
          style={{ backgroundColor: palette.accent }}
        />
        <p className="mt-3 line-clamp-4 font-heading text-sm font-bold leading-snug text-white">
          {title}
        </p>
      </div>

      <div className="relative z-10 pl-2 pt-3 border-t border-white/15">
        <p className="line-clamp-1 text-xs font-medium text-white/90">{author}</p>
        <p className="mt-1 font-mono text-[11px] font-semibold text-white/75">{callNumber}</p>
      </div>
    </div>
  );
}

