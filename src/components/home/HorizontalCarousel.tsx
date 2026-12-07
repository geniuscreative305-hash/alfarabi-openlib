"use client";

import { ChevronLeft, ChevronRight } from "lucide-react";
import { useRef } from "react";

interface HorizontalCarouselProps {
  ariaLabel: string;
  children: React.ReactNode;
}

export function HorizontalCarousel({ ariaLabel, children }: HorizontalCarouselProps) {
  const scrollerRef = useRef<HTMLDivElement>(null);

  function scrollByDir(direction: -1 | 1) {
    const el = scrollerRef.current;
    if (!el) return;
    const distance = Math.max(260, Math.round(el.clientWidth * 0.78));
    el.scrollBy({ left: direction * distance, behavior: "smooth" });
  }

  return (
    <div className="relative">
      <div className="mb-3 flex justify-end gap-1.5">
        <button
          type="button"
          onClick={() => scrollByDir(-1)}
          aria-label={`Geser ${ariaLabel} ke kiri`}
          className="flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-600 transition-colors hover:border-brand hover:text-brand-deep"
        >
          <ChevronLeft className="h-4 w-4" aria-hidden="true" />
        </button>
        <button
          type="button"
          onClick={() => scrollByDir(1)}
          aria-label={`Geser ${ariaLabel} ke kanan`}
          className="flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-600 transition-colors hover:border-brand hover:text-brand-deep"
        >
          <ChevronRight className="h-4 w-4" aria-hidden="true" />
        </button>
      </div>

      <div
        ref={scrollerRef}
        aria-label={ariaLabel}
        className="flex snap-x snap-mandatory gap-4 overflow-x-auto pb-3 [scrollbar-width:thin]"
      >
        {children}
      </div>
    </div>
  );
}

