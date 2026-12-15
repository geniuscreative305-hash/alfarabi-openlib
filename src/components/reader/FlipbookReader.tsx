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
  X,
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
  const [mobileGoToOpen, setMobileGoToOpen] = useState(false);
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
          // Support portrait, square, AND landscape PDFs without white letterbox bars
          const clampedRatio = Math.max(0.55, Math.min(1.75, vp.width / vp.height));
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

  // Compute exact page box matching real PDF aspect ratio inside stage (no white bars)
  const { pageWidth, pageHeight } = useMemo(() => {
    const sidePadding = isMobile ? 20 : 124;
    const verticalPadding = isMobile ? 20 : 28;
    const availW = Math.max(220, effectiveWidth - sidePadding);
    const availH = Math.max(220, effectiveHeight - verticalPadding);

    const maxPageW = isMobile ? Math.min(availW, 560) : Math.min(availW / 2, 560);
    const maxPageH = Math.min(availH, 780);

    let w = maxPageW;
    let h = w / aspectRatio;
    if (h > maxPageH) {
      h = maxPageH;
      w = h * aspectRatio;
    }

    return {
      pageWidth: Math.max(200, Math.floor(w)),
      pageHeight: Math.max(180, Math.floor(h)),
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
    const candidateOffsets = isMobile
      ? [1, 2, -1, 3, 4, -2]
      : [2, 3, 1, 4, -1, -2];

    const queue = candidateOffsets
      .map((offset) => activePage + offset)
      .filter((p) => p >= 1 && p <= totalPages);

    const dpr = Math.min(Math.max(window.devicePixelRatio || 1, 2), 2);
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
      setMobileGoToOpen(false);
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
      // Ignore fullscreen denial on unsupported browsers (e.g. iOS Safari)
    }
  };

  const pageIndicatorLabel = useMemo(() => {
    if (totalPages <= 0) return "Memuat...";
    const activePageNum = currentPageIndex + 1;
    if (isMobile) {
      return `${activePageNum} / ${totalPages}`;
    }
    if (activePageNum === 1 || activePageNum >= totalPages) {
      return `Halaman ${activePageNum} dari ${totalPages}`;
    }
    const rightPage = Math.min(totalPages, activePageNum + 1);
    return `Halaman ${activePageNum}–${rightPage} dari ${totalPages}`;
  }, [currentPageIndex, totalPages, isMobile]);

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
      className="flex h-[100dvh] w-full flex-col overflow-hidden overscroll-none bg-[#131926] text-slate-100"
    >
      {/* Clean Responsive Top Reading Toolbar (iOS Safe-Area Top Aware) */}
      <header className="z-30 shrink-0 border-b border-slate-700/70 bg-[#1A2233]/95 px-3 pb-2.5 pt-[max(0.625rem,env(safe-area-inset-top))] backdrop-blur-md md:px-5">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-2 md:gap-3">
          {/* Left: Back Button + Visible Book Title */}
          <div className="flex min-w-0 flex-1 items-center gap-2.5">
            <Link
              href={backHref}
              className="inline-flex h-10 min-w-[40px] shrink-0 touch-manipulation items-center justify-center gap-1.5 rounded-xl border border-slate-700 bg-slate-800/80 px-2.5 text-xs font-semibold text-slate-200 transition-colors hover:border-[#4B9DEF] hover:bg-slate-800 hover:text-white active:scale-95 md:h-9 md:rounded-lg"
              title={backLabel}
              aria-label={backLabel}
            >
              <ArrowLeft className="h-4 w-4" aria-hidden="true" />
              <span className="hidden md:inline">{backLabel}</span>
            </Link>

            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-1.5">
                <BookOpen className="hidden h-4 w-4 shrink-0 text-[#4B9DEF] sm:block" aria-hidden="true" />
                <h1 className="truncate font-heading text-sm font-bold leading-tight text-white md:text-base">
                  {title}
                </h1>
              </div>
              {subtitle && (
                <p className="truncate text-[11px] leading-tight text-slate-400">
                  {subtitle}
                </p>
              )}
            </div>
          </div>

          {/* Desktop Controls (>= md) */}
          <div className="hidden items-center gap-2 md:flex">
            <span className="rounded-lg bg-slate-800/90 px-2.5 py-1.5 font-mono text-xs font-semibold text-slate-200 ring-1 ring-slate-700">
              {pageIndicatorLabel}
            </span>

            {totalPages > 1 && (
              <form onSubmit={handleGoToPage} className="flex items-center gap-1">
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
                className="px-2 font-mono text-[11px] font-semibold text-slate-200 hover:text-white"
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
              className="rounded-lg border border-slate-700 bg-slate-800/80 p-1.5 text-slate-200 transition-colors hover:border-[#4B9DEF] hover:text-white"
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

          {/* Compact Mobile Header Actions (< md): Sound + PDF fallback only (keeps title legible!) */}
          <div className="flex shrink-0 items-center gap-1.5 md:hidden">
            <button
              type="button"
              onClick={() => setSoundEnabled((prev) => !prev)}
              className={`inline-flex h-10 w-10 touch-manipulation items-center justify-center rounded-xl border transition-colors active:scale-95 ${
                soundEnabled
                  ? "border-slate-700 bg-slate-800/80 text-[#4B9DEF]"
                  : "border-slate-700/70 bg-slate-900/60 text-slate-500"
              }`}
              aria-label={soundEnabled ? "Bisukan suara kertas" : "Aktifkan suara kertas"}
            >
              {soundEnabled ? (
                <Volume2 className="h-4 w-4" aria-hidden="true" />
              ) : (
                <VolumeX className="h-4 w-4" aria-hidden="true" />
              )}
            </button>

            <a
              href={standardPdfHref}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex h-10 touch-manipulation items-center gap-1 rounded-xl border border-slate-700 bg-slate-800/80 px-2.5 text-xs font-semibold text-slate-200 active:scale-95"
              title="Buka berkas PDF standar"
            >
              <span>PDF</span>
              <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
            </a>
          </div>
        </div>
      </header>

      {/* Main Reading Stage (measured via ResizeObserver) */}
      <main
        ref={stageRef}
        className={`relative flex flex-1 items-center justify-center bg-[radial-gradient(ellipse_at_center,_#1E293B_0%,_#111827_70%,_#0B1120_100%)] p-2.5 sm:p-4 ${
          zoom > 1 ? "overflow-auto overscroll-contain" : "overflow-hidden overscroll-none"
        }`}
      >
        {loading && (
          <div className="flex max-w-xs flex-col items-center gap-4 rounded-2xl border border-slate-700/80 bg-[#1A2233]/90 p-6 text-center shadow-2xl sm:max-w-sm sm:p-7">
            <Loader2 className="h-8 w-8 animate-spin text-[#4B9DEF]" aria-hidden="true" />
            <div className="space-y-1">
              <p className="font-heading text-sm font-bold text-white">
                Menyiapkan Buku Interaktif...
              </p>
              <p className="text-xs text-slate-400">
                Mengalirkan halaman awal secara bertahap agar siap baca seketika.
              </p>
            </div>
            <div className="h-1.5 w-48 overflow-hidden rounded-full bg-slate-800 sm:w-52">
              <div
                className="h-full rounded-full bg-[#4B9DEF] transition-all duration-300"
                style={{ width: `${Math.max(14, loadProgress)}%` }}
              />
            </div>
          </div>
        )}

        {!loading && errorMsg && (
          <div className="flex max-w-md flex-col items-center gap-4 rounded-2xl border border-rose-500/30 bg-[#1A2233] p-6 text-center shadow-2xl sm:p-7">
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
            {/* Desktop Floating Left Arrow (hidden on mobile so it never covers artwork) */}
            <button
              type="button"
              onClick={handleFlipPrev}
              disabled={currentPageIndex <= 0}
              className="fixed left-5 top-1/2 z-20 hidden -translate-y-1/2 items-center justify-center rounded-full border border-slate-700/80 bg-[#1A2233]/90 p-3 text-slate-200 shadow-lg backdrop-blur-sm transition-all hover:scale-105 hover:border-[#4B9DEF] hover:text-white active:scale-95 disabled:pointer-events-none disabled:opacity-25 md:inline-flex"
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
              <div className="overflow-hidden rounded-lg shadow-[0_20px_54px_rgba(0,0,0,0.6)] ring-1 ring-white/10">
                <HTMLFlipBook
                  key={bookMountKey}
                  ref={flipBookRef as never}
                  width={pageWidth}
                  height={pageHeight}
                  size="fixed"
                  minWidth={200}
                  maxWidth={600}
                  minHeight={180}
                  maxHeight={820}
                  maxShadowOpacity={0.42}
                  showCover={true}
                  mobileScrollSupport={true}
                  usePortrait={isMobile}
                  startPage={currentPageIndex}
                  drawShadow={true}
                  flippingTime={540}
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

            {/* Desktop Floating Right Arrow (hidden on mobile so it never covers artwork) */}
            <button
              type="button"
              onClick={handleFlipNext}
              disabled={currentPageIndex >= totalPages - 1}
              className="fixed right-5 top-1/2 z-20 hidden -translate-y-1/2 items-center justify-center rounded-full border border-slate-700/80 bg-[#1A2233]/90 p-3 text-slate-200 shadow-lg backdrop-blur-sm transition-all hover:scale-105 hover:border-[#4B9DEF] hover:text-white active:scale-95 disabled:pointer-events-none disabled:opacity-25 md:inline-flex"
              title="Halaman Berikutnya (Panah Kanan)"
              aria-label="Halaman berikutnya"
            >
              <ChevronRight className="h-5 w-5" aria-hidden="true" />
            </button>
          </>
        )}
      </main>

      {/* Mobile / iOS Ergonomic Bottom Reading Dock (< md, clears iOS Home Indicator) */}
      <footer className="z-30 shrink-0 border-t border-slate-800/80 bg-[#182030]/95 backdrop-blur-md">
        {/* Mobile Dock */}
        <div className="px-3 pt-2.5 pb-[max(0.75rem,env(safe-area-inset-bottom))] md:hidden">
          {mobileGoToOpen && totalPages > 1 && (
            <form
              onSubmit={handleGoToPage}
              className="mb-2.5 flex items-center justify-between gap-2 rounded-xl border border-slate-700 bg-slate-900/90 px-3 py-2"
            >
              <label
                htmlFor="mobile-flipbook-goto"
                className="shrink-0 text-xs font-semibold text-slate-300"
              >
                Lompat ke hal.
              </label>
              <input
                id="mobile-flipbook-goto"
                type="number"
                inputMode="numeric"
                min={1}
                max={totalPages}
                value={goToInput}
                onChange={(e) => setGoToInput(e.target.value)}
                className="h-9 w-20 rounded-lg border border-slate-700 bg-slate-800 px-2 text-center font-mono text-base text-white focus:border-[#4B9DEF] focus:outline-none"
              />
              <button
                type="submit"
                className="h-9 touch-manipulation rounded-lg bg-[#1E6CC7] px-3.5 text-xs font-bold text-white active:scale-95"
              >
                Buka
              </button>
              <button
                type="button"
                onClick={() => setMobileGoToOpen(false)}
                aria-label="Tutup lompat halaman"
                className="inline-flex h-9 w-9 touch-manipulation items-center justify-center rounded-lg text-slate-400 hover:text-white"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </form>
          )}

          <div className="flex items-center justify-between gap-2">
            {/* Prev Page */}
            <button
              type="button"
              onClick={handleFlipPrev}
              disabled={currentPageIndex <= 0 || loading}
              aria-label="Halaman sebelumnya"
              className="inline-flex h-11 min-w-[44px] touch-manipulation items-center justify-center gap-1 rounded-xl border border-slate-700 bg-slate-800/90 px-3 text-xs font-semibold text-slate-100 active:scale-95 disabled:opacity-35"
            >
              <ChevronLeft className="h-4 w-4" aria-hidden="true" />
              <span>Prev</span>
            </button>

            {/* Center: Page Jump Trigger + Compact Zoom */}
            <div className="flex min-w-0 flex-1 items-center justify-center gap-1.5">
              <button
                type="button"
                disabled={totalPages <= 1}
                onClick={() => setMobileGoToOpen((prev) => !prev)}
                className="inline-flex h-11 touch-manipulation items-center justify-center rounded-xl border border-slate-700/90 bg-slate-900/80 px-3 font-mono text-xs font-bold text-slate-100 active:scale-95"
                title="Ketuk untuk lompat ke halaman tertentu"
              >
                {pageIndicatorLabel}
              </button>

              <div className="flex h-11 items-center rounded-xl border border-slate-700/90 bg-slate-800/80 px-1">
                <button
                  type="button"
                  onClick={() => setZoom((z) => Math.max(0.85, Number((z - 0.15).toFixed(2))))}
                  disabled={zoom <= 0.85}
                  aria-label="Perkecil halaman"
                  className="inline-flex h-9 w-9 touch-manipulation items-center justify-center rounded-lg text-slate-200 active:scale-95 disabled:opacity-35"
                >
                  <ZoomOut className="h-4 w-4" aria-hidden="true" />
                </button>
                <button
                  type="button"
                  onClick={() => setZoom((z) => (z === 1 ? 1.3 : 1))}
                  aria-label="Atur ulang zoom"
                  className="px-1 font-mono text-[11px] font-semibold text-slate-300"
                >
                  {Math.round(zoom * 100)}%
                </button>
                <button
                  type="button"
                  onClick={() => setZoom((z) => Math.min(1.75, Number((z + 0.15).toFixed(2))))}
                  disabled={zoom >= 1.75}
                  aria-label="Perbesar halaman"
                  className="inline-flex h-9 w-9 touch-manipulation items-center justify-center rounded-lg text-slate-200 active:scale-95 disabled:opacity-35"
                >
                  <ZoomIn className="h-4 w-4" aria-hidden="true" />
                </button>
              </div>
            </div>

            {/* Next Page */}
            <button
              type="button"
              onClick={handleFlipNext}
              disabled={currentPageIndex >= totalPages - 1 || loading}
              aria-label="Halaman berikutnya"
              className="inline-flex h-11 min-w-[44px] touch-manipulation items-center justify-center gap-1 rounded-xl border border-slate-700 bg-[#1E6CC7] px-3 text-xs font-bold text-white active:scale-95 disabled:opacity-35"
            >
              <span>Next</span>
              <ChevronRight className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
        </div>

        {/* Desktop Guide Strip */}
        <div className="hidden px-4 py-2 text-center text-[11px] text-slate-400 md:block">
          Klik atau tarik sudut halaman, gunakan tombol panah kiri/kanan pada keyboard, atau lompat
          langsung ke nomor halaman.
        </div>
      </footer>
    </div>
  );
}
