"use client";

import type { PDFDocumentProxy, RenderTask } from "pdfjs-dist";
import { forwardRef, useEffect, useRef, useState } from "react";
import { PdfPageLruCache } from "./page-cache";

interface FlipbookPageProps {
  pdfDoc: PDFDocumentProxy;
  pageCache: PdfPageLruCache;
  pageNumber: number;
  pageWidth: number;
  pageHeight: number;
  shouldRender: boolean;
  isBookReady: boolean;
  renderScale: number;
  isLeftPage: boolean;
  isSingleMode: boolean;
}

export const FlipbookPage = forwardRef<HTMLDivElement, FlipbookPageProps>(function FlipbookPage(
  {
    pdfDoc,
    pageCache,
    pageNumber,
    pageWidth,
    pageHeight,
    shouldRender,
    isBookReady,
    renderScale,
    isLeftPage,
    isSingleMode,
  },
  ref
) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [rendered, setRendered] = useState(false);
  const [pageError, setPageError] = useState(false);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    // Release visible canvas backing store when page moves outside active render window
    if (!shouldRender || !isBookReady || pageWidth <= 0 || pageHeight <= 0) {
      if (!shouldRender && (canvas.width > 0 || canvas.height > 0)) {
        canvas.width = 0;
        canvas.height = 0;
        setRendered(false);
      }
      return;
    }

    // Cap at 2x DPR for crisp Retina text while preventing iOS Safari canvas RAM limit crashes
    const dpr = Math.min(Math.max(window.devicePixelRatio || 1, 2), 2);
    const cacheKey = PdfPageLruCache.makeKey(
      pageNumber,
      pageWidth,
      pageHeight,
      renderScale,
      dpr
    );

    // Fast path: blit instantly from in-memory LRU cache (0ms flicker-free)
    const cached = pageCache.get(cacheKey);
    if (cached) {
      canvas.width = cached.pixelWidth;
      canvas.height = cached.pixelHeight;
      const ctx = canvas.getContext("2d", { alpha: false });
      if (ctx) {
        ctx.setTransform(1, 0, 0, 1, 0, 0);
        ctx.clearRect(0, 0, canvas.width, canvas.height);
        ctx.drawImage(cached.canvas, 0, 0);
        setPageError(false);
        setRendered(true);
        return;
      }
    }

    let cancelled = false;
    let renderTask: RenderTask | null = null;

    async function renderPdfPage() {
      try {
        setPageError(false);
        const page = await pdfDoc.getPage(pageNumber);
        if (cancelled) return;

        const baseViewport = page.getViewport({ scale: 1 });
        const fitScale = Math.min(
          pageWidth / baseViewport.width,
          pageHeight / baseViewport.height
        );

        const cssViewport = page.getViewport({
          scale: Math.max(0.5, fitScale * renderScale),
        });

        const targetCanvas = canvasRef.current;
        if (!targetCanvas || cancelled) return;

        const pixelWidth = Math.max(1, Math.floor(cssViewport.width * dpr));
        const pixelHeight = Math.max(1, Math.floor(cssViewport.height * dpr));

        targetCanvas.width = pixelWidth;
        targetCanvas.height = pixelHeight;

        const ctx = targetCanvas.getContext("2d", { alpha: false });
        if (!ctx) return;

        ctx.setTransform(1, 0, 0, 1, 0, 0);
        ctx.clearRect(0, 0, pixelWidth, pixelHeight);
        ctx.fillStyle = "#FDFCFA";
        ctx.fillRect(0, 0, pixelWidth, pixelHeight);

        renderTask = page.render({
          canvasContext: ctx,
          viewport: cssViewport,
          transform: [dpr, 0, 0, dpr, 0, 0],
          canvas: targetCanvas,
        });

        await renderTask.promise;
        if (cancelled) return;

        // Snapshot crisp rendered bitmap into bounded LRU cache for instant revisits
        const snapshot = document.createElement("canvas");
        snapshot.width = pixelWidth;
        snapshot.height = pixelHeight;
        const snapCtx = snapshot.getContext("2d", { alpha: false });
        if (snapCtx) {
          snapCtx.drawImage(targetCanvas, 0, 0);
          pageCache.set(cacheKey, {
            canvas: snapshot,
            pixelWidth,
            pixelHeight,
          });
        }

        setRendered(true);
      } catch (err) {
        const name = err instanceof Error ? err.name : "";
        if (!cancelled && name !== "RenderingCancelledException") {
          setPageError(true);
        }
      }
    }

    void renderPdfPage();

    return () => {
      cancelled = true;
      if (renderTask) {
        try {
          renderTask.cancel();
        } catch {
          // ignore cancellation race
        }
      }
    };
  }, [pdfDoc, pageCache, pageNumber, pageWidth, pageHeight, shouldRender, isBookReady, renderScale]);

  return (
    <div
      ref={ref}
      className="relative overflow-hidden select-none bg-[#FDFCFA]"
      style={{ width: pageWidth, height: pageHeight }}
      data-density={pageNumber === 1 ? "hard" : "soft"}
    >
      {/* Crisp High-DPI PDF Canvas */}
      <div className="flex h-full w-full items-center justify-center bg-[#FDFCFA]">
        <canvas
          ref={canvasRef}
          className={`max-h-full max-w-full object-contain transition-opacity duration-150 ${
            rendered ? "opacity-100" : "opacity-0"
          }`}
          style={{
            width: "100%",
            height: "100%",
            objectFit: "contain",
            imageRendering: "-webkit-optimize-contrast",
            backfaceVisibility: "hidden",
            WebkitBackfaceVisibility: "hidden",
          }}
        />
      </div>

      {/* Skeleton shimmer while page is loading inside window */}
      {!rendered && !pageError && (
        <div className="pointer-events-none absolute inset-0 flex flex-col justify-between bg-[#FAF8F4] p-7">
          <div className="space-y-3 animate-pulse">
            <div className="h-3 w-2/3 rounded bg-slate-200/80" />
            <div className="h-2.5 w-full rounded bg-slate-200/60" />
            <div className="h-2.5 w-11/12 rounded bg-slate-200/60" />
            <div className="h-2.5 w-4/5 rounded bg-slate-200/60" />
            <div className="mt-6 h-32 w-full rounded-lg bg-slate-200/50" />
            <div className="h-2.5 w-full rounded bg-slate-200/60" />
            <div className="h-2.5 w-5/6 rounded bg-slate-200/60" />
          </div>
          <div className="flex items-center justify-center">
            <span className="rounded-full bg-slate-200/80 px-2.5 py-0.5 font-mono text-[10px] font-semibold text-slate-500">
              Memuat hal. {pageNumber}...
            </span>
          </div>
        </div>
      )}

      {pageError && (
        <div className="absolute inset-0 flex flex-col items-center justify-center bg-[#FAF8F4] p-6 text-center">
          <p className="text-xs font-semibold text-slate-600">
            Halaman {pageNumber} tidak dapat dirender.
          </p>
        </div>
      )}

      {/* Realistic Book Spine Shadow (double-page spread) */}
      {!isSingleMode && (
        <div
          aria-hidden="true"
          className={`pointer-events-none absolute inset-y-0 w-9 ${
            isLeftPage
              ? "right-0 bg-gradient-to-l from-slate-950/20 via-slate-900/5 to-transparent"
              : "left-0 bg-gradient-to-r from-slate-950/20 via-slate-900/5 to-transparent"
          }`}
        />
      )}

      {/* Subtle Paper Folio Number */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute bottom-2 inset-x-0 flex justify-center"
      >
        <span className="rounded bg-white/75 px-1.5 py-0.5 font-mono text-[10px] font-medium text-slate-500 backdrop-blur-[1px]">
          {pageNumber}
        </span>
      </div>
    </div>
  );
});
