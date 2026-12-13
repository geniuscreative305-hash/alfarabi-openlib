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
import type { PDFDocumentProxy } from "pdfjs-dist";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import HTMLFlipBook from "react-pageflip";
import { FlipbookPage } from "./FlipbookPage";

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
 * Synthesizes a subtle, crisp paper-turn sound via Web Audio API
 * (zero external audio asset required).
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

    const duration = 0.14;
    const sampleRate = ctx.sampleRate;
    const bufferSize = Math.floor(sampleRate * duration);
    const buffer = ctx.createBuffer(1, bufferSize, sampleRate);
    const data = buffer.getChannelData(0);

    for (let i = 0; i < bufferSize; i++) {
      const progress = i / bufferSize;
      // Soft bell-shaped paper rustle envelope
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
  const flipBookRef = useRef<FlipBookHandle | null>(null);
  const audioCtxRef = useRef<AudioContext | null>(null);

  const [pdfDoc, setPdfDoc] = useState<PDFDocumentProxy | null>(null);
  const [totalPages, setTotalPages] = useState(0);
  const [aspectRatio, setAspectRatio] = useState(0.707); // A4 default width/height
  const [loadProgress, setLoadProgress] = useState(0);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const [currentPageIndex, setCurrentPageIndex] = useState(0);
  const [goToInput, setGoToInput] = useState("1");
  const [zoom, setZoom] = useState(1);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [soundEnabled, setSoundEnabled] = useState(true);

  const [viewport, setViewport] = useState({ width: 1280, height: 800 });

  // Track viewport size for responsive double-page (>=768px) vs single-page (<768px)
  useEffect(() => {
    function updateSize() {
      setViewport({
        width: window.innerWidth,
        height: window.innerHeight,
      });
    }
    updateSize();
    window.addEventListener("resize", updateSize);
    return () => window.removeEventListener("resize", updateSize);
  }, []);

  // Track native fullscreen changes
  useEffect(() => {
    function handleFsChange() {
      setIsFullscreen(Boolean(document.fullscreenElement));
    }
    document.addEventListener("fullscreenchange", handleFsChange);
    return () => document.removeEventListener("fullscreenchange", handleFsChange);
  }, []);

  // Load PDF metadata & first-page aspect ratio progressively using pdfjs-dist
  useEffect(() => {
    let active = true;
    let activeTask: { destroy: () => Promise<void> } | null = null;

    async function initPdf() {
      try {
        setLoading(true);
        setErrorMsg(null);
        setLoadProgress(10);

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
      if (activeTask) {
        void activeTask.destroy().catch(() => {});
      }
    };
  }, [pdfApiUrl]);

  const isMobile = viewport.width < 768;

  // Calculate crisp book page dimensions fitting comfortably inside dark viewport stage
  const { pageWidth, pageHeight } = useMemo(() => {
    const toolbarHeight = isMobile ? 116 : 68;
    const bottomHintHeight = 44;
    const sidePadding = isMobile ? 28 : 132;
    const availW = Math.max(260, viewport.width - sidePadding);
    const availH = Math.max(360, viewport.height - toolbarHeight - bottomHintHeight - 36);

    const maxPageW = isMobile ? Math.min(availW, 480) : Math.min(availW / 2, 540);
    const maxPageH = Math.min(availH, 760);

    let w = maxPageW;
    let h = w / aspectRatio;
    if (h > maxPageH) {
      h = maxPageH;
      w = h * aspectRatio;
    }

    return {
      pageWidth: Math.max(240, Math.floor(w)),
      pageHeight: Math.max(320, Math.floor(h)),
    };
  }, [viewport.width, viewport.height, isMobile, aspectRatio]);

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
        // fallback no-op if flipbook is mid-transition
      }
    },
    [goToInput, totalPages]
  );

  // Keyboard navigation (Left/Right arrows, Zoom +/-)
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

  // Page range indicator: "Halaman 1 dari 253" (cover/mobile) or "Halaman 2–3 dari 253" (spread)
  const pageIndicatorLabel = useMemo(() => {
    if (totalPages <= 0) return "Memuat halaman...";
    const activePageNum = currentPageIndex + 1;
    if (isMobile || activePageNum === 1 || activePageNum >= totalPages) {
      return `Halaman ${activePageNum} dari ${totalPages}`;
    }
    const rightPage = Math.min(totalPages, activePageNum + 1);
    return `Halaman ${activePageNum}–${rightPage} dari ${totalPages}`;
  }, [currentPageIndex, totalPages, isMobile]);

  // Windowed rendering bounds: active spread +/- 2 pages (max 5-6 canvases mounted simultaneously)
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
      className="flex h-screen w-full flex-col overflow-hidden bg-[#131926] text-slate-100"
    >
      {/* Warm Dark-Slate Top Reading Toolbar */}
      <header className="z-30 shrink-0 border-b border-slate-700/70 bg-[#1A2233]/95 px-3 py-2.5 backdrop-blur-md sm:px-5">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-2.5">
          {/* Left: Back + Title */}
          <div className="flex min-w-0 flex-1 items-center gap-2.5">
            <Link
              href={backHref}
              className="inline-flex shrink-0 items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-800/80 px-2.5 py-1.5 text-xs font-semibold text-slate-200 transition-colors hover:border-brand hover:bg-slate-800 hover:text-white"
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
                <p className="truncate text-[11px] text-slate-400">{subtitle}</p>
              )}
            </div>
          </div>

          {/* Center / Right Controls */}
          <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
            {/* Active Page Indicator */}
            <span className="rounded-lg bg-slate-800/90 px-2.5 py-1.5 font-mono text-xs font-semibold text-slate-200 ring-1 ring-slate-700">
              {pageIndicatorLabel}
            </span>

            {/* Go to Page Input */}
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
            <div className="hidden items-center rounded-lg border border-slate-700 bg-slate-800/80 p-0.5 sm:flex">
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

            {/* Paper Flip Sound Toggle */}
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

            {/* Fullscreen Toggle */}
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

            {/* Standard PDF Fallback */}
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

      {/* Main Reading Stage */}
      <main className="relative flex flex-1 items-center justify-center overflow-auto bg-[radial-gradient(ellipse_at_center,_#1E293B_0%,_#111827_70%,_#0B1120_100%)] p-3 sm:p-6">
        {loading && (
          <div className="flex max-w-sm flex-col items-center gap-4 rounded-2xl border border-slate-700/80 bg-[#1A2233]/90 p-7 text-center shadow-2xl">
            <Loader2 className="h-8 w-8 animate-spin text-[#4B9DEF]" aria-hidden="true" />
            <div className="space-y-1">
              <p className="font-heading text-sm font-bold text-white">
                Menyiapkan Buku Interaktif...
              </p>
              <p className="text-xs text-slate-400">
                Memuat struktur halaman secara bertahap agar tetap ringan.
              </p>
            </div>
            <div className="h-1.5 w-52 overflow-hidden rounded-full bg-slate-800">
              <div
                className="h-full rounded-full bg-[#4B9DEF] transition-all duration-300"
                style={{ width: `${Math.max(12, loadProgress)}%` }}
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
              className="fixed left-2 top-1/2 z-20 -translate-y-1/2 rounded-full border border-slate-700/80 bg-[#1A2233]/90 p-2.5 text-slate-200 shadow-lg backdrop-blur-sm transition-all hover:scale-105 hover:border-[#4B9DEF] hover:text-white disabled:pointer-events-none disabled:opacity-25 sm:left-5 sm:p-3"
              title="Halaman Sebelumnya (Panah Kiri)"
              aria-label="Halaman sebelumnya"
            >
              <ChevronLeft className="h-5 w-5" aria-hidden="true" />
            </button>

            {/* Zoomable Flipbook Book Stage */}
            <div
              className="flex items-center justify-center transition-transform duration-200 ease-out"
              style={{
                transform: `scale(${zoom})`,
                transformOrigin: "center center",
              }}
            >
              <div className="rounded-lg shadow-[0_24px_64px_rgba(0,0,0,0.65)] ring-1 ring-white/10">
                <HTMLFlipBook
                  key={`${isMobile ? "single" : "spread"}-${pageWidth}x${pageHeight}`}
                  ref={flipBookRef as never}
                  width={pageWidth}
                  height={pageHeight}
                  size="fixed"
                  minWidth={240}
                  maxWidth={600}
                  minHeight={320}
                  maxHeight={820}
                  maxShadowOpacity={0.45}
                  showCover={true}
                  mobileScrollSupport={true}
                  usePortrait={isMobile}
                  startPage={currentPageIndex}
                  drawShadow={true}
                  flippingTime={650}
                  startZIndex={0}
                  autoSize={false}
                  clickEventForward={true}
                  useMouseEvents={true}
                  swipeDistance={28}
                  showPageCorners={true}
                  disableFlipByClick={false}
                  className="af-flipbook"
                  style={{}}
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
                    // With showCover=true: page 1 is right cover; page 2 is left, page 3 is right, etc.
                    const isLeftPage = pageNum > 1 && pageNum % 2 === 0;
                    return (
                      <FlipbookPage
                        key={pageNum}
                        pdfDoc={pdfDoc}
                        pageNumber={pageNum}
                        pageWidth={pageWidth}
                        pageHeight={pageHeight}
                        shouldRender={shouldRender}
                        renderScale={Math.max(1, zoom)}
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
              className="fixed right-2 top-1/2 z-20 -translate-y-1/2 rounded-full border border-slate-700/80 bg-[#1A2233]/90 p-2.5 text-slate-200 shadow-lg backdrop-blur-sm transition-all hover:scale-105 hover:border-[#4B9DEF] hover:text-white disabled:pointer-events-none disabled:opacity-25 sm:right-5 sm:p-3"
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
          <span>Geser atau ketuk tepi halaman untuk membalik lembar buku</span>
        ) : (
          <span>
            Klik atau tarik sudut halaman, gunakan tombol panah kiri/kanan pada keyboard, atau lompat langsung ke nomor halaman.
          </span>
        )}
      </footer>
    </div>
  );
}

