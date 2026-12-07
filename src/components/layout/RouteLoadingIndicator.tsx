"use client";

import { usePathname, useSearchParams } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";

const SPINNER_FRAMES = Array.from({ length: 8 }, (_, idx) => {
  const angle = idx * 45;
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32"><circle cx="16" cy="16" r="12" fill="none" stroke="#DBEAFE" stroke-width="4"/><g transform="rotate(${angle} 16 16)"><path d="M16 4 A12 12 0 0 1 28 16" fill="none" stroke="#1E6CC7" stroke-width="4" stroke-linecap="round"/></g></svg>`;
  return `data:image/svg+xml,${encodeURIComponent(svg)}`;
});

const LOADING_TITLE_PREFIX = "Memuat... · ";

export function RouteLoadingIndicator({
  defaultFaviconUrl,
}: {
  defaultFaviconUrl: string | null;
}) {
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const routeKey = `${pathname}?${searchParams.toString()}`;

  const [isNavigating, setIsNavigating] = useState(false);
  const [progress, setProgress] = useState(0);

  const originalIconsRef = useRef<Array<{ el: HTMLLinkElement; href: string; type: string | null }>>(
    []
  );
  const dynamicIconRef = useRef<HTMLLinkElement | null>(null);
  const spinnerTimerRef = useRef<number | null>(null);
  const safetyTimerRef = useRef<number | null>(null);
  const progressTimerRef = useRef<number | null>(null);
  const frameIndexRef = useRef(0);
  const activeRef = useRef(false);

  const restoreTabState = useCallback(() => {
    if (spinnerTimerRef.current !== null) {
      window.clearInterval(spinnerTimerRef.current);
      spinnerTimerRef.current = null;
    }
    if (safetyTimerRef.current !== null) {
      window.clearTimeout(safetyTimerRef.current);
      safetyTimerRef.current = null;
    }
    if (progressTimerRef.current !== null) {
      window.clearInterval(progressTimerRef.current);
      progressTimerRef.current = null;
    }

    if (dynamicIconRef.current) {
      dynamicIconRef.current.remove();
      dynamicIconRef.current = null;
    }

    for (const saved of originalIconsRef.current) {
      saved.el.href = saved.href;
      if (saved.type !== null) {
        saved.el.type = saved.type;
      } else {
        saved.el.removeAttribute("type");
      }
    }
    originalIconsRef.current = [];

    if (document.title.startsWith(LOADING_TITLE_PREFIX)) {
      document.title = document.title.slice(LOADING_TITLE_PREFIX.length);
    }

    activeRef.current = false;
  }, []);

  const stopLoading = useCallback(() => {
    if (!activeRef.current) return;
    restoreTabState();
    setProgress(100);
    window.setTimeout(() => {
      setIsNavigating(false);
      setProgress(0);
    }, 180);
  }, [restoreTabState]);

  const startLoading = useCallback(() => {
    if (activeRef.current) return;
    activeRef.current = true;
    setIsNavigating(true);
    setProgress(18);

    // Save existing icon links so we restore them cleanly
    const existingIcons = Array.from(
      document.querySelectorAll<HTMLLinkElement>("link[rel*='icon']")
    );
    if (existingIcons.length > 0) {
      originalIconsRef.current = existingIcons.map((el) => ({
        el,
        href: el.href,
        type: el.getAttribute("type"),
      }));
    } else if (defaultFaviconUrl) {
      const link = document.createElement("link");
      link.rel = "icon";
      link.href = defaultFaviconUrl;
      document.head.appendChild(link);
      originalIconsRef.current = [{ el: link, href: defaultFaviconUrl, type: null }];
    }

    if (!document.title.startsWith(LOADING_TITLE_PREFIX)) {
      document.title = `${LOADING_TITLE_PREFIX}${document.title}`;
    }

    const applySpinnerFrame = (frameUrl: string) => {
      if (originalIconsRef.current.length > 0) {
        for (const saved of originalIconsRef.current) {
          saved.el.type = "image/svg+xml";
          saved.el.href = frameUrl;
        }
      } else {
        if (!dynamicIconRef.current) {
          const link = document.createElement("link");
          link.rel = "icon";
          link.type = "image/svg+xml";
          document.head.appendChild(link);
          dynamicIconRef.current = link;
        }
        dynamicIconRef.current.href = frameUrl;
      }
    };

    frameIndexRef.current = 0;
    applySpinnerFrame(SPINNER_FRAMES[0]);

    spinnerTimerRef.current = window.setInterval(() => {
      frameIndexRef.current = (frameIndexRef.current + 1) % SPINNER_FRAMES.length;
      applySpinnerFrame(SPINNER_FRAMES[frameIndexRef.current]);
    }, 115);

    progressTimerRef.current = window.setInterval(() => {
      setProgress((prev) => (prev < 86 ? prev + Math.max(2, (88 - prev) * 0.14) : prev));
    }, 180);

    safetyTimerRef.current = window.setTimeout(() => {
      stopLoading();
    }, 12000);
  }, [defaultFaviconUrl, stopLoading]);

  // Complete loading when pathname or searchParams actually changed
  useEffect(() => {
    stopLoading();
  }, [routeKey, stopLoading]);

  // Listen to internal link clicks and GET form submissions
  useEffect(() => {
    function handleClick(e: MouseEvent) {
      if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) {
        return;
      }
      const target = e.target as HTMLElement | null;
      const anchor = target?.closest("a");
      if (!anchor) return;
      if (anchor.target === "_blank" || anchor.hasAttribute("download")) return;

      const rawHref = anchor.getAttribute("href");
      if (!rawHref || rawHref.startsWith("#") || rawHref.startsWith("mailto:") || rawHref.startsWith("tel:")) {
        return;
      }

      try {
        const nextUrl = new URL(anchor.href, window.location.href);
        if (nextUrl.origin !== window.location.origin) return;
        const currentUrl = new URL(window.location.href);
        if (nextUrl.pathname === currentUrl.pathname && nextUrl.search === currentUrl.search) {
          return;
        }
        startLoading();
      } catch {
        // Ignore invalid URL
      }
    }

    function handlePopState() {
      startLoading();
    }

    document.addEventListener("click", handleClick, true);
    window.addEventListener("popstate", handlePopState);
    return () => {
      document.removeEventListener("click", handleClick, true);
      window.removeEventListener("popstate", handlePopState);
      restoreTabState();
    };
  }, [startLoading, restoreTabState]);

  if (!isNavigating && progress === 0) return null;

  return (
    <div
      role="progressbar"
      aria-label="Memuat halaman"
      aria-valuenow={Math.round(progress)}
      aria-valuemin={0}
      aria-valuemax={100}
      className="pointer-events-none fixed inset-x-0 top-0 z-[100] h-[3px] bg-transparent"
    >
      <div
        className="h-full bg-gradient-to-r from-brand via-sky-300 to-white shadow-[0_0_8px_rgba(75,157,239,0.7)] transition-all duration-200 ease-out"
        style={{ width: `${Math.min(100, progress)}%` }}
      />
    </div>
  );
}

