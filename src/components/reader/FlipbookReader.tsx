"use client";

import {
  AlertTriangle,
  ArrowLeft,
  BookOpen,
  ChevronLeft,
  ChevronRight,
  ExternalLink,
  Loader2,
  Maximize2,
  Minimize2,
  RotateCcw,
  Volume2,
  VolumeX,
  ZoomIn,
  ZoomOut,
} from "lucide-react";
import Link from "next/link";
import type { PDFDocumentProxy, RenderTask } from "pdfjs-dist";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import HTMLFlipBook from "react-pageflip";
import { FlipbookPage } from "./FlipbookPage";
import { PdfPageLruCache } from "./page-cache";

export interface FlipbookReaderProps {
  title: string;
  subtitle?: string;
  backHref: string;
  backLabel?: string;
  pdfApiUrl: string;
  fallbackStandardPdfUrl?: string | null;
}

interface FlipBookHandle {
  pageFlip: () => {
    flipNext: (corner?: "top" | "bottom") => void;
    flipPrev: (corner?: "top" | "bottom") => void;
    turnToPage: (pageIndex: number) => void;
    flip: (pageIndex: number, corner?: "top" | "bottom") => void;
  };
}

/**
 * Synthesizes a subtle paper-turn sound via Web Audio API.
 */
function playPaperFlipSound(audioCtxRef: React.MutableRefObject<AudioContext | null>) {
  try {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;

    if (!audioCtxRef.current) {
      audioCtxRef.current = new AudioCtx();
    }
    const ctx = audioCtxRef.current;
    if (ctx.state === "suspended") {
      void ctx.resume();
    }

    const duration = 0.13;
    const sampleRate = ctx.sampleRate;
    const bufferSize = Math.floor(sampleRate * duration);
    const buffer = ctx.createBuffer(1, bufferSize, sampleRate);
    const data = buffer.getChannelData(0);

    for (let i = 0; i < bufferSize; i++) {
      const progress = i / bufferSize;
      const env = Math.sin(progress * Math.PI) * (1 - progress * 0.45);
      data[i] = (Math.random() * 2 - 1) * env * 0.22;
    }

    const noise = ctx.createBufferSource();
    noise.buffer = buffer;

    const filter = ctx.createBiquadFilter();
    filter.type = "bandpass";
    filter.frequency.setValueAtTime(1600, ctx.currentTime);
    filter.frequency.exponentialRampToValueAtTime(850, ctx.currentTime + duration);
    filter.Q.value = 1.1;

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.28, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.01, ctx.currentTime + duration);

    noise.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);
    noise.start();
  } catch {
    // Ignore audio errors if autoplay policy blocks sound
  }
}

export function FlipbookReader({
  title,
  subtitle,
  backHref,
  backLabel = "Kembali ke Detail",
  pdfApiUrl,
  fallbackStandardPdfUrl,
}: FlipbookReaderProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const stageRef = useRef<HTMLElement | null>(null);
  const flipBookRef = useRef<FlipBookHandle | null>(null);
  const audioCtxRef = useRef<AudioContext | null>(null);
  const pageCacheRef = useRef<PdfPageLruCache>(new PdfPageLruCache(12));

  const [pdfDoc, setPdfDoc] = useState<PDFDocumentProxy | null>(null);
  const [totalPages, setTotalPages] = useState(0);
  const [aspectRatio, setAspectRatio] = useState(0.707);
  const [loadProgress, setLoadProgress] = useState(0);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const [currentPageIndex, setCurrentPageIndex] = useState(0);
  const [goToInput, setGoToInput] = useState("1");
  const [zoom, setZoom] = useState(1);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [soundEnabled, setSoundEnabled] = useState(true);
  const [isBookReady, setIsBookReady] = useState(false);

  const [stageSize, setStageSize] = useState({ width: 0, height: 0 });

  // Observe actual reading stage container with 120ms debounce for exact High-DPI dimensions
  useEffect(() => {
    const el = stageRef.current;
    if (!el) return;

    let timerId: number | null = null;
    const commitSize = (w: number, h: number) => {
      if (w <= 0 || h <= 0) return;
      setStageSize((prev) =>
        Math.abs(prev.width - w) < 2 && Math.abs(prev.height - h) < 2
          ? prev
          : { width: Math.floor(w), height: Math.floor(h) }
      );
    };

    // Measure immediately on mount so page 1 renders without waiting
    const initialRect = el.getBoundingClientRect();
    commitSize(initialRect.width, initialRect.height);

    const observer = new ResizeObserver((entries) => {
      const entry = entries[0];
      if (!entry) return;
      const { width, height } = entry.contentRect;
      if (timerId !== null) window.clearTimeout(timerId);
      timerId = window.setTimeout(() => {
        commitSize(width, height);
      }, 120);
    });

    observer.observe(el);
    return () => {
      if (timerId !== null) window.clearTimeout(timerId);
      observer.disconnect();
    };
  }, []);

  // Track native fullscreen changes
  useEffect(() => {
    function handleFsChange() {
      setIsFullscreen(Boolean(document.fullscreenElement));
    }
    document.addEventListener("fullscreenchange", handleFsChange);
    return () => document.removeEventListener("fullscreenchange", handleFsChange);
  }, []);

  // Load PDF metadata & page-1 geometry progressively with HTTP Range chunked streaming
  useEffect(() => {
    let active = true;
    let activeTask: { destroy: () => Promise<void> } | null = null;
    const cache = pageCacheRef.current;
    cache.clear();

    async function initPdf() {
      try {
        setLoading(true);
        setIsBookReady(false);
        setErrorMsg(null);
        setLoadProgress(12);

        const pdfjs = await import("pdfjs-dist");
        pdfjs.GlobalWorkerOptions.workerSrc = "/pdf.worker.min.mjs";

        const loadingTask = pdfjs.getDocument({
          url: pdfApiUrl,
          cMapUrl: "/cmaps/",
          cMapPacked: true,
          standardFontDataUrl: "/standard_fonts/",
          wasmUrl: "/wasm/",
          useSystemFonts: true,
          disableAutoFetch: true,
          disableStream: false,
          rangeChunkSize: 65536,
        });
        activeTask = loadingTask;

        loadingTask.onProgress = (p: { loaded: number; total: number }) => {
          if (!active) return;
          if (p.total > 0) {
            const pct = Math.min(95, Math.round((p.loaded / p.total) * 100));
            setLoadProgress(pct);
          }
        };

        const doc = await loadingTask.promise;
        if (!active) {
          await loadingTask.destroy();
          return;
        }

        const firstPage = await doc.getPage(1);
        const vp = firstPage.getViewport({ scale: 1 });
        if (vp.width > 0 && vp.height > 0) {
          const clampedRatio = Math.max(0.55, Math.min(1.0, vp.width / vp.height));
          setAspectRatio(clampedRatio);
        }

        setPdfDoc(doc);
        setTotalPages(doc.numPages);
        setLoadProgress(100);
        setLoading(false);
      } catch (err) {
        if (!active) return;
        console.error("[FlipbookReader] PDF load error:", err);
        setErrorMsg(
          "Gagal memproses berkas PDF ke tampilan flipbook. Anda tetap dapat membaca dokumen menggunakan pembaca PDF standar."
        );
        setLoading(false);
      }
    }

    void initPdf();

    return () => {
      active = false;
      cache.clear();
      if (activeTask) {
        void activeTask.destroy().catch(() => {});
      }
    };
  }, [pdfApiUrl]);

  const effectiveWidth = stageSize.width > 0 ? stageSize.width : 1024;
  const effectiveHeight = stageSize.height > 0 ? stageSize.height : 640;
  const isMobile = effectiveWidth < 768;

  // Compute crisp page box strictly inside measured stage dimensions
  const { pageWidth, pageHeight } = useMemo(() => {
    const sidePadding = isMobile ? 20 : 124;
    const verticalPadding = isMobile ? 20 : 28;
    const availW = Math.max(240, effectiveWidth - sidePadding);
    const availH = Math.max(320, effectiveHeight - verticalPadding);

    const maxPageW = isMobile ? Math.min(availW, 480) : Math.min(availW / 2, 540);
    const maxPageH = Math.min(availH, 780);

    let w = maxPageW;
    let h = w / aspectRatio;
    if (h > maxPageH) {
      h = maxPageH;
      w = h * aspectRatio;
    }

    return {
      pageWidth: Math.max(230, Math.floor(w)),
      pageHeight: Math.max(310, Math.floor(h)),
    };
  }, [effectiveWidth, effectiveHeight, isMobile, aspectRatio]);

  // Reset book ready flag when flipbook remounts on layout change, with safety fallback timer
  const bookMountKey = `${isMobile ? "single" : "spread"}-${pageWidth}x${pageHeight}`;
  useEffect(() => {
    if (!pdfDoc || totalPages <= 0) return;
    setIsBookReady(false);
    const fallbackTimer = window.setTimeout(() => {
      setIsBookReady(true);
    }, 180);
    return () => window.clearTimeout(fallbackTimer);
  }, [bookMountKey, pdfDoc, totalPages]);

  const renderScale = Math.max(1, zoom);

  // Idle background pre-render of -2 .. +4 pages into LRU cache so Next/Prev flips feel instant
  useEffect(() => {
    if (!pdfDoc || !isBookReady || totalPages <= 0 || pageWidth <= 0 || pageHeight <= 0) {
      return;
    }

    let cancelled = false;
    let currentTask: RenderTask | null = null;
    let idleHandle: number | null = null;
    let timeoutHandle: number | null = null;

    const activePage = currentPageIndex + 1;
    // Prioritize forward pages (+1..+4) then backward (-1..-2)
    const candidateOffsets = isMobile
      ? [1, 2, -1, 3, 4, -2]
      : [2, 3, 1, 4, -1, -2];

    const queue = candidateOffsets
      .map((offset) => activePage + offset)
      .filter((p) => p >= 1 && p <= totalPages);

    const dpr = Math.max(window.devicePixelRatio || 1, 2);
    const cache = pageCacheRef.current;

    const scheduleStep = (fn: () => void) => {
      const win = window as unknown as {
        requestIdleCallback?: (cb: () => void, opts?: { timeout: number }) => number;
      };
      if (typeof win.requestIdleCallback === "function") {
        idleHandle = win.requestIdleCallback(fn, { timeout: 600 });
      } else {
        timeoutHandle = window.setTimeout(fn, 140);
      }
    };

    const processNext = (index: number) => {
      if (cancelled || index >= queue.length) return;
      const targetPageNum = queue[index];
      const cacheKey = PdfPageLruCache.makeKey(
        targetPageNum,
        pageWidth,
        pageHeight,
        renderScale,
        dpr
      );

      if (cache.has(cacheKey)) {
        processNext(index + 1);
        return;
      }

      scheduleStep(() => {
        if (cancelled) return;
        void (async () => {
          try {
            const page = await pdfDoc.getPage(targetPageNum);
            if (cancelled) return;

            const baseViewport = page.getViewport({ scale: 1 });
            const fitScale = Math.min(
              pageWidth / baseViewport.width,
              pageHeight / baseViewport.height
            );
            const cssViewport = page.getViewport({
              scale: Math.max(0.5, fitScale * renderScale),
            });

            const pixelWidth = Math.max(1, Math.floor(cssViewport.width * dpr));
            const pixelHeight = Math.max(1, Math.floor(cssViewport.height * dpr));

            const offscreen = document.createElement("canvas");
            offscreen.width = pixelWidth;
            offscreen.height = pixelHeight;

            const ctx = offscreen.getContext("2d", { alpha: false });
            if (!ctx) return;

            ctx.setTransform(1, 0, 0, 1, 0, 0);
            ctx.clearRect(0, 0, pixelWidth, pixelHeight);
            ctx.fillStyle = "#FDFCFA";
            ctx.fillRect(0, 0, pixelWidth, pixelHeight);

            currentTask = page.render({
              canvasContext: ctx,
              viewport: cssViewport,
              transform: [dpr, 0, 0, dpr, 0, 0],
              canvas: offscreen,
            });

            await currentTask.promise;
            currentTask = null;

            if (!cancelled) {
              cache.set(cacheKey, {
                canvas: offscreen,
                pixelWidth,
                pixelHeight,
              });
              processNext(index + 1);
            } else {
              offscreen.width = 0;
              offscreen.height = 0;
            }
          } catch {
            currentTask = null;
          }
        })();
      });
    };

    // Wait briefly so active visible page(s) finish rendering first
    timeoutHandle = window.setTimeout(() => {
      processNext(0);
    }, 180);

    return () => {
      cancelled = true;
      if (timeoutHandle !== null) window.clearTimeout(timeoutHandle);
      const win = window as unknown as { cancelIdleCallback?: (id: number) => void };
      if (idleHandle !== null && typeof win.cancelIdleCallback === "function") {
        win.cancelIdleCallback(idleHandle);
      }
      if (currentTask) {
        try {
          currentTask.cancel();
        } catch {
          // ignore
        }
      }
    };
  }, [pdfDoc, isBookReady, currentPageIndex, totalPages, pageWidth, pageHeight, renderScale, isMobile]);

  const handleFlipPrev = useCallback(() => {
    flipBookRef.current?.pageFlip()?.flipPrev();
  }, []);

  const handleFlipNext = useCallback(() => {
    flipBookRef.current?.pageFlip()?.flipNext();
  }, []);

  const handleGoToPage = useCallback(
    (e: React.FormEvent) => {
      e.preventDefault();
      if (totalPages <= 0) return;
      const parsed = Number.parseInt(goToInput, 10);
      if (Number.isNaN(parsed)) return;
      const clampedPage = Math.max(1, Math.min(totalPages, parsed));
      const targetIndex = clampedPage - 1;
      setCurrentPageIndex(targetIndex);
      setGoToInput(String(clampedPage));
      try {
        flipBookRef.current?.pageFlip()?.turnToPage(targetIndex);
      } catch {
        // ignore if mid-transition
      }
    },
    [goToInput, totalPages]
  );

  // Keyboard navigation (Left/Right arrows, Zoom +/-/0)
  useEffect(() => {
    function handleKeyDown(e: KeyboardEvent) {
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === "INPUT" ||
          target.tagName === "TEXTAREA" ||
          target.isContentEditable)
      ) {
        return;
      }

      if (e.key === "ArrowRight" || e.key === "PageDown") {
        e.preventDefault();
        handleFlipNext();
      } else if (e.key === "ArrowLeft" || e.key === "PageUp") {
        e.preventDefault();
        handleFlipPrev();
      } else if (e.key === "+" || e.key === "=") {
        e.preventDefault();
        setZoom((z) => Math.min(1.75, Number((z + 0.15).toFixed(2))));
      } else if (e.key === "-") {
        e.preventDefault();
        setZoom((z) => Math.max(0.75, Number((z - 0.15).toFixed(2))));
      } else if (e.key === "0") {
        e.preventDefault();
        setZoom(1);
      }
    }

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [handleFlipNext, handleFlipPrev]);

  const toggleFullscreen = async () => {
    try {
      if (!document.fullscreenElement && containerRef.current) {
        await containerRef.current.requestFullscreen();
      } else if (document.fullscreenElement) {
        await document.exitFullscreen();
      }
    } catch {
      // Ignore fullscreen denial on unsupported browsers
    }
  };

  const pageIndicatorLabel = useMemo(() => {
    if (totalPages <= 0) return "Memuat...";
    const activePageNum = currentPageIndex + 1;
    if (isMobile || activePageNum === 1 || activePageNum >= totalPages) {
      return `Halaman ${activePageNum} dari ${totalPages}`;
    }
    const rightPage = Math.min(totalPages, activePageNum + 1);
    return `Halaman ${activePageNum}–${rightPage} dari ${totalPages}`;
  }, [currentPageIndex, totalPages, isMobile]);

  // Active DOM canvas window: active - 2 .. active + 3 (adjacent pages stay live & instant)
  const renderWindowMin = Math.max(1, currentPageIndex + 1 - 2);
  const renderWindowMax = Math.min(
    totalPages,
    currentPageIndex + 1 + (isMobile ? 2 : 3)
  );

  const pageNumbers = useMemo(
    () => Array.from({ length: totalPages }, (_, idx) => idx + 1),
    [totalPages]
  );

  const standardPdfHref = fallbackStandardPdfUrl || pdfApiUrl;

  return (
    <div
      ref={containerRef}
      className="flex h-[100dvh] w-full flex-col overflow-hidden bg-[#131926] text-slate-100"
    >
      {/* Warm Dark-Slate Top Reading Toolbar */}
      <header className="z-30 shrink-0 border-b border-slate-700/70 bg-[#1A2233]/95 px-3 py-2 backdrop-blur-md sm:px-5 sm:py-2.5">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-2">
          {/* Left: Back + Title */}
          <div className="flex min-w-0 flex-1 items-center gap-2">
            <Link
              href={backHref}
              className="inline-flex shrink-0 items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-800/80 px-2.5 py-1.5 text-xs font-semibold text-slate-200 transition-colors hover:border-[#4B9DEF] hover:bg-slate-800 hover:text-white"
              title={backLabel}
            >
              <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
              <span className="hidden sm:inline">{backLabel}</span>
            </Link>

            <div className="min-w-0">
              <div className="flex items-center gap-1.5">
                <BookOpen className="h-4 w-4 shrink-0 text-[#4B9DEF]" aria-hidden="true" />
                <h1 className="truncate font-heading text-sm font-bold text-white sm:text-base">
                  {title}
                </h1>
              </div>
              {subtitle && (
                <p className="hidden truncate text-[11px] text-slate-400 sm:block">
                  {subtitle}
                </p>
              )}
            </div>
          </div>

          {/* Right Controls */}
          <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
            <span className="rounded-lg bg-slate-800/90 px-2.5 py-1.5 font-mono text-[11px] font-semibold text-slate-200 ring-1 ring-slate-700 sm:text-xs">
              {pageIndicatorLabel}
            </span>

            {totalPages > 1 && (
              <form onSubmit={handleGoToPage} className="hidden items-center gap-1 md:flex">
                <label htmlFor="flipbook-goto" className="sr-only">
                  Lompat ke halaman
                </label>
                <input
                  id="flipbook-goto"
                  type="number"
                  min={1}
                  max={totalPages}
                  value={goToInput}
                  onChange={(e) => setGoToInput(e.target.value)}
                  className="w-16 rounded-lg border border-slate-700 bg-slate-900/90 px-2 py-1 text-center font-mono text-xs text-white focus:border-[#4B9DEF] focus:outline-none"
                  aria-label="Nomor halaman tujuan"
                />
                <button
                  type="submit"
                  className="rounded-lg bg-[#1E6CC7] px-2.5 py-1.5 text-xs font-semibold text-white transition-colors hover:bg-[#4B9DEF]"
                >
                  Buka
                </button>
              </form>
            )}

            {/* Zoom Controls */}
            <div className="flex items-center rounded-lg border border-slate-700 bg-slate-800/80 p-0.5">
              <button
                type="button"
                onClick={() => setZoom((z) => Math.max(0.75, Number((z - 0.15).toFixed(2))))}
                disabled={zoom <= 0.75}
                className="rounded-md p-1.5 text-slate-300 transition-colors hover:bg-slate-700 hover:text-white disabled:opacity-40"
                title="Perkecil (Zoom Out)"
                aria-label="Perkecil halaman"
              >
                <ZoomOut className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
              <button
                type="button"
                onClick={() => setZoom(1)}
                className="hidden px-2 font-mono text-[11px] font-semibold text-slate-200 hover:text-white sm:inline-block"
                title="Reset Zoom ke 100%"
              >
                {Math.round(zoom * 100)}%
              </button>
              <button
                type="button"
                onClick={() => setZoom((z) => Math.min(1.75, Number((z + 0.15).toFixed(2))))}
                disabled={zoom >= 1.75}
                className="rounded-md p-1.5 text-slate-300 transition-colors hover:bg-slate-700 hover:text-white disabled:opacity-40"
                title="Perbesar (Zoom In)"
                aria-label="Perbesar halaman"
              >
                <ZoomIn className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
              {zoom !== 1 && (
                <button
                  type="button"
                  onClick={() => setZoom(1)}
                  className="rounded-md p-1.5 text-slate-300 transition-colors hover:bg-slate-700 hover:text-white"
                  title="Reset Zoom"
                  aria-label="Reset zoom"
                >
                  <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
              )}
            </div>

            <button
              type="button"
              onClick={() => setSoundEnabled((prev) => !prev)}
              className={`rounded-lg border p-1.5 transition-colors ${
                soundEnabled
                  ? "border-slate-700 bg-slate-800/80 text-[#4B9DEF] hover:border-[#4B9DEF]"
                  : "border-slate-700/70 bg-slate-900/60 text-slate-500 hover:text-slate-300"
              }`}
              title={soundEnabled ? "Matikan efek suara membalik kertas" : "Aktifkan efek suara"}
              aria-label={soundEnabled ? "Bisukan suara kertas" : "Aktifkan suara kertas"}
            >
              {soundEnabled ? (
                <Volume2 className="h-4 w-4" aria-hidden="true" />
              ) : (
                <VolumeX className="h-4 w-4" aria-hidden="true" />
              )}
            </button>

            <button
              type="button"
              onClick={() => void toggleFullscreen()}
              className="hidden rounded-lg border border-slate-700 bg-slate-800/80 p-1.5 text-slate-200 transition-colors hover:border-[#4B9DEF] hover:text-white sm:inline-flex"
              title={isFullscreen ? "Keluar Layar Penuh" : "Layar Penuh"}
              aria-label={isFullscreen ? "Keluar layar penuh" : "Mode layar penuh"}
            >
              {isFullscreen ? (
                <Minimize2 className="h-4 w-4" aria-hidden="true" />
              ) : (
                <Maximize2 className="h-4 w-4" aria-hidden="true" />
              )}
            </button>

            <a
              href={standardPdfHref}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-800/80 px-2.5 py-1.5 text-xs font-semibold text-slate-200 transition-colors hover:border-emerald-400 hover:text-white"
              title="Buka berkas PDF standar di tab baru"
            >
              <span className="hidden lg:inline">Buka PDF Standar</span>
              <span className="lg:hidden">PDF</span>
              <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
            </a>
          </div>
        </div>
      </header>

      {/* Main Reading Stage (measured via ResizeObserver) */}
      <main
        ref={stageRef}
        className="relative flex flex-1 touch-pan-y items-center justify-center overflow-auto bg-[radial-gradient(ellipse_at_center,_#1E293B_0%,_#111827_70%,_#0B1120_100%)] p-2 sm:p-4"
      >
        {loading && (
          <div className="flex max-w-sm flex-col items-center gap-4 rounded-2xl border border-slate-700/80 bg-[#1A2233]/90 p-7 text-center shadow-2xl">
            <Loader2 className="h-8 w-8 animate-spin text-[#4B9DEF]" aria-hidden="true" />
            <div className="space-y-1">
              <p className="font-heading text-sm font-bold text-white">
                Menyiapkan Buku Interaktif...
              </p>
              <p className="text-xs text-slate-400">
                Mengalirkan halaman awal secara bertahap agar siap baca seketika.
              </p>
            </div>
            <div className="h-1.5 w-52 overflow-hidden rounded-full bg-slate-800">
              <div
                className="h-full rounded-full bg-[#4B9DEF] transition-all duration-300"
                style={{ width: `${Math.max(14, loadProgress)}%` }}
              />
            </div>
          </div>
        )}

        {!loading && errorMsg && (
          <div className="flex max-w-md flex-col items-center gap-4 rounded-2xl border border-rose-500/30 bg-[#1A2233] p-7 text-center shadow-2xl">
            <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-rose-500/15 text-rose-400">
              <AlertTriangle className="h-6 w-6" aria-hidden="true" />
            </div>
            <div className="space-y-1.5">
              <h2 className="font-heading text-base font-bold text-white">
                Pembaca Flipbook Tidak Dapat Memuat PDF
              </h2>
              <p className="text-xs leading-relaxed text-slate-300">{errorMsg}</p>
            </div>
            <div className="flex flex-wrap items-center justify-center gap-2.5 pt-1">
              <a
                href={standardPdfHref}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-2 rounded-xl bg-[#4B9DEF] px-4 py-2.5 text-xs font-bold text-slate-950 transition-colors hover:bg-sky-300"
              >
                Buka PDF Standar
                <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
              </a>
              <Link
                href={backHref}
                className="inline-flex items-center gap-1.5 rounded-xl border border-slate-700 px-4 py-2.5 text-xs font-semibold text-slate-200 hover:bg-slate-800"
              >
                Kembali
              </Link>
            </div>
          </div>
        )}

        {!loading && !errorMsg && pdfDoc && totalPages > 0 && (
          <>
            {/* Floating Left Arrow */}
            <button
              type="button"
              onClick={handleFlipPrev}
              disabled={currentPageIndex <= 0}
              className="fixed left-2 top-1/2 z-20 -translate-y-1/2 rounded-full border border-slate-700/80 bg-[#1A2233]/90 p-2 text-slate-200 shadow-lg backdrop-blur-sm transition-all hover:scale-105 hover:border-[#4B9DEF] hover:text-white active:scale-95 disabled:pointer-events-none disabled:opacity-25 sm:left-5 sm:p-3"
              title="Halaman Sebelumnya (Panah Kiri)"
              aria-label="Halaman sebelumnya"
            >
              <ChevronLeft className="h-5 w-5" aria-hidden="true" />
            </button>

            {/* Zoomable Flipbook Book Stage */}
            <div
              className="flex items-center justify-center transition-transform duration-150 ease-out will-change-transform"
              style={{
                transform: `scale(${zoom})`,
                transformOrigin: "center center",
              }}
            >
              <div className="rounded-lg shadow-[0_24px_64px_rgba(0,0,0,0.65)] ring-1 ring-white/10">
                <HTMLFlipBook
                  key={bookMountKey}
                  ref={flipBookRef as never}
                  width={pageWidth}
                  height={pageHeight}
                  size="fixed"
                  minWidth={230}
                  maxWidth={600}
                  minHeight={310}
                  maxHeight={820}
                  maxShadowOpacity={0.45}
                  showCover={true}
                  mobileScrollSupport={true}
                  usePortrait={isMobile}
                  startPage={currentPageIndex}
                  drawShadow={true}
                  flippingTime={580}
                  startZIndex={0}
                  autoSize={false}
                  clickEventForward={true}
                  useMouseEvents={true}
                  swipeDistance={22}
                  showPageCorners={true}
                  disableFlipByClick={false}
                  className="af-flipbook"
                  style={{}}
                  onInit={() => {
                    setIsBookReady(true);
                  }}
                  onFlip={(e: { data: number }) => {
                    const nextIndex = typeof e.data === "number" ? e.data : 0;
                    setCurrentPageIndex(nextIndex);
                    setGoToInput(String(nextIndex + 1));
                    if (soundEnabled) {
                      playPaperFlipSound(audioCtxRef);
                    }
                  }}
                >
                  {pageNumbers.map((pageNum) => {
                    const shouldRender =
                      pageNum >= renderWindowMin && pageNum <= renderWindowMax;
                    const isLeftPage = pageNum > 1 && pageNum % 2 === 0;
                    return (
                      <FlipbookPage
                        key={pageNum}
                        pdfDoc={pdfDoc}
                        pageCache={pageCacheRef.current}
                        pageNumber={pageNum}
                        pageWidth={pageWidth}
                        pageHeight={pageHeight}
                        shouldRender={shouldRender}
                        isBookReady={isBookReady}
                        renderScale={renderScale}
                        isLeftPage={isLeftPage}
                        isSingleMode={isMobile}
                      />
                    );
                  })}
                </HTMLFlipBook>
              </div>
            </div>

            {/* Floating Right Arrow */}
            <button
              type="button"
              onClick={handleFlipNext}
              disabled={currentPageIndex >= totalPages - 1}
              className="fixed right-2 top-1/2 z-20 -translate-y-1/2 rounded-full border border-slate-700/80 bg-[#1A2233]/90 p-2 text-slate-200 shadow-lg backdrop-blur-sm transition-all hover:scale-105 hover:border-[#4B9DEF] hover:text-white active:scale-95 disabled:pointer-events-none disabled:opacity-25 sm:right-5 sm:p-3"
              title="Halaman Berikutnya (Panah Kanan)"
              aria-label="Halaman berikutnya"
            >
              <ChevronRight className="h-5 w-5" aria-hidden="true" />
            </button>
          </>
        )}
      </main>

      {/* Bottom Reading Guide Strip */}
      <footer className="z-20 shrink-0 border-t border-slate-800/80 bg-[#161D2C] px-4 py-2 text-center text-[11px] text-slate-400">
        {isMobile ? (
          <span>Geser layar ke kiri/kanan atau ketuk tepi halaman untuk membalik lembar</span>
        ) : (
          <span>
            Klik atau tarik sudut halaman, gunakan tombol panah kiri/kanan pada keyboard, atau lompat langsung ke nomor halaman.
          </span>
        )}
      </footer>
    </div>
  );
}
