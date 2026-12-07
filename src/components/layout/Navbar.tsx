"use client";

import {
  Accessibility,
  BookOpen,
  Contrast,
  LayoutDashboard,
  LogOut,
  Menu,
  Minus,
  Plus,
  RotateCcw,
  ShieldCheck,
  UserCheck,
  X,
} from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useEffect, useState } from "react";
import { logoutAction } from "@/actions/auth";
import { AuthModal } from "@/components/auth/AuthModal";
import { ChangePasswordModal } from "@/components/dashboard/ChangePasswordModal";
import { useToast } from "@/components/ui/ToastProvider";
import {
  A11Y_SCALES,
  applyDomContrast,
  applyDomFontScale,
  readDomA11yState,
  type FontScale,
} from "@/lib/a11y-client";
import type { SessionUser } from "@/lib/auth";
import { isOptimizableBlobUrl } from "@/lib/blob";
import type { SiteBranding } from "@/lib/queries";

const NAV_LINKS = [
  { href: "/", label: "Beranda" },
  { href: "/catalog", label: "Katalog" },
  { href: "/karya", label: "Karya Ilmiah" },
  { href: "/layanan", label: "Layanan" },
  { href: "/panduan", label: "Panduan" },
  { href: "/berita", label: "Berita & Event" },
  { href: "/tentang", label: "Tentang" },
];

export function Navbar({
  user,
  siteSettings,
}: {
  user: SessionUser | null;
  siteSettings?: SiteBranding;
}) {
  const pathname = usePathname();
  const router = useRouter();
  const searchParams = useSearchParams();
  const { notify } = useToast();

  const [mobileOpen, setMobileOpen] = useState(false);
  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [authMode, setAuthMode] = useState<"login" | "signup">("login");
  const [loggingOut, setLoggingOut] = useState(false);

  // Integrated mobile drawer accessibility controls
  const [fontScale, setFontScale] = useState<FontScale>("md");
  const [highContrast, setHighContrast] = useState(false);

  const nextParam = searchParams.get("next");

  useEffect(() => {
    const authParam = searchParams.get("auth");
    if (!user && (authParam === "login" || authParam === "signup")) {
      setAuthMode(authParam);
      setAuthModalOpen(true);
    }
  }, [searchParams, user]);

  useEffect(() => {
    if (!mobileOpen) return;
    const state = readDomA11yState();
    setFontScale(state.fontScale);
    setHighContrast(state.highContrast);

    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setMobileOpen(false);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [mobileOpen]);

  function stepFontScale(delta: -1 | 1) {
    const idx = A11Y_SCALES.indexOf(fontScale);
    const next = A11Y_SCALES[Math.min(A11Y_SCALES.length - 1, Math.max(0, idx + delta))];
    setFontScale(next);
    applyDomFontScale(next);
  }

  function resetA11y() {
    setFontScale("md");
    setHighContrast(false);
    applyDomFontScale("md");
    applyDomContrast(false);
  }

  function toggleHighContrast() {
    const next = !highContrast;
    setHighContrast(next);
    applyDomContrast(next);
  }

  async function handleLogout() {
    setLoggingOut(true);
    try {
      const res = await logoutAction();
      notify(res.message, "info");
      setMobileOpen(false);
      router.push("/");
      router.refresh();
    } catch {
      notify("Gagal keluar dari sesi.", "error");
    } finally {
      setLoggingOut(false);
    }
  }

  const isStaffOrAdmin = user?.role === "ADMIN" || user?.role === "STAFF";

  return (
    <>
      <header className="sticky top-0 z-40 bg-[#F4F7FB]/95 px-3 pb-2 pt-[calc(0.5rem+env(safe-area-inset-top))] backdrop-blur-md sm:px-6 lg:bg-transparent lg:px-8 lg:pb-0 lg:pt-3 lg:backdrop-blur-none">
        <nav
          aria-label="Navigasi utama"
          className="mx-auto flex max-w-7xl items-center justify-between gap-2.5 rounded-2xl bg-brand-deep px-3.5 py-1.5 text-white shadow-floating sm:px-5 sm:py-2"
        >
          {/* Brand Image-Only Logo Slot (transparent background) */}
          <Link
            href="/"
            aria-label={siteSettings?.siteName || "Al Farabi Open Library"}
            className="flex h-11 shrink-0 touch-manipulation items-center px-0.5 transition-opacity hover:opacity-90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white sm:h-12 lg:h-14"
          >
            {siteSettings?.logoUrl ? (
              <Image
                src={siteSettings.logoUrl}
                alt={siteSettings.siteName || "Al Farabi Open Library"}
                width={240}
                height={56}
                priority
                quality={85}
                unoptimized={!isOptimizableBlobUrl(siteSettings.logoUrl)}
                className="h-full w-auto max-w-[185px] object-contain sm:max-w-[225px] lg:max-w-[240px]"
              />
            ) : (
              <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-white/15 text-white">
                <BookOpen className="h-5 w-5" aria-hidden="true" />
              </span>
            )}
          </Link>

          {/* Center nav links - desktop single line, no wrap */}
          <div className="hidden min-w-0 items-center gap-0.5 lg:flex xl:gap-1">
            {NAV_LINKS.map((item) => {
              const active =
                item.href === "/"
                  ? pathname === "/"
                  : pathname === item.href || pathname.startsWith(`${item.href}/`);
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className={`whitespace-nowrap touch-manipulation rounded-xl px-2.5 py-2 text-[13px] font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white xl:px-3 xl:text-sm ${
                    active
                      ? "bg-white/20 font-semibold text-white"
                      : "text-blue-50 hover:bg-white/10 hover:text-white"
                  }`}
                >
                  {item.label}
                </Link>
              );
            })}
          </div>

          {/* Right auth actions (tablet landscape & desktop) */}
          <div className="hidden shrink-0 items-center gap-1.5 md:flex xl:gap-2">
            {user ? (
              <>
                <span className="hidden items-center gap-1.5 whitespace-nowrap rounded-full bg-white/15 px-3 py-1.5 text-xs font-semibold text-white xl:inline-flex">
                  <UserCheck className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  <span className="max-w-[120px] truncate">{user.fullName}</span>
                </span>
                <Link
                  href="/dashboard"
                  className="inline-flex min-h-[40px] items-center gap-1.5 whitespace-nowrap touch-manipulation rounded-xl bg-white/15 px-2.5 py-2 text-xs font-semibold text-white transition-colors hover:bg-white/25 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white xl:px-3"
                >
                  <LayoutDashboard className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  Dasbor
                </Link>
                {isStaffOrAdmin && (
                  <Link
                    href="/admin"
                    className="inline-flex min-h-[40px] items-center gap-1.5 whitespace-nowrap touch-manipulation rounded-xl bg-amber-400/20 px-2.5 py-2 text-xs font-semibold text-amber-100 ring-1 ring-amber-300/40 transition-colors hover:bg-amber-400/30 xl:px-3"
                  >
                    <ShieldCheck className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                    Admin
                  </Link>
                )}
                <button
                  type="button"
                  disabled={loggingOut}
                  onClick={handleLogout}
                  className="inline-flex min-h-[40px] items-center gap-1.5 whitespace-nowrap touch-manipulation rounded-full bg-white px-3 py-1.5 text-xs font-bold text-brand-deep transition-colors hover:bg-brand-soft focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white disabled:opacity-60 xl:px-3.5"
                >
                  <LogOut className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  {loggingOut ? "Keluar..." : "Keluar"}
                </button>
              </>
            ) : (
              <>
                <button
                  type="button"
                  onClick={() => {
                    setAuthMode("login");
                    setAuthModalOpen(true);
                  }}
                  className="min-h-[40px] whitespace-nowrap touch-manipulation rounded-xl px-3.5 py-2 text-sm font-semibold text-white transition-colors hover:bg-white/15 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white"
                >
                  Masuk
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setAuthMode("signup");
                    setAuthModalOpen(true);
                  }}
                  className="min-h-[40px] whitespace-nowrap touch-manipulation rounded-full bg-white px-4 py-2 text-sm font-bold text-brand-deep shadow-sm transition-colors hover:bg-brand-soft focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white"
                >
                  Daftar
                </button>
              </>
            )}
          </div>

          {/* Mobile / Tablet menu trigger (44x44 touch target) */}
          <button
            type="button"
            onClick={() => setMobileOpen(true)}
            aria-expanded={mobileOpen}
            aria-label="Buka menu navigasi"
            className="inline-flex min-h-[44px] min-w-[44px] shrink-0 touch-manipulation items-center justify-center rounded-xl bg-white/15 text-white transition-colors hover:bg-white/25 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white lg:hidden"
          >
            <Menu className="h-5 w-5" aria-hidden="true" />
          </button>
        </nav>
      </header>

      {/* Full-Height Slide-Over Navigation Drawer (Mobile & Tablet < lg) */}
      {mobileOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Menu navigasi seluler"
          className="fixed inset-0 z-[65] flex justify-end lg:hidden"
        >
          {/* Backdrop */}
          <button
            type="button"
            aria-label="Tutup menu navigasi"
            onClick={() => setMobileOpen(false)}
            className="fixed inset-0 bg-slate-950/55 backdrop-blur-[1px]"
          />

          {/* Slide-over panel */}
          <div className="relative z-10 flex h-dvh w-[min(86vw,340px)] flex-col bg-white shadow-2xl">
            {/* Drawer Header */}
            <div className="flex items-center justify-between bg-brand-deep px-4 pb-3.5 pt-[calc(0.85rem+env(safe-area-inset-top))] text-white">
              <span className="font-heading text-sm font-extrabold tracking-tight text-white">
                Menu Portal
              </span>
              <button
                type="button"
                onClick={() => setMobileOpen(false)}
                aria-label="Tutup menu"
                className="inline-flex min-h-[44px] min-w-[44px] touch-manipulation items-center justify-center rounded-xl bg-white/15 text-white hover:bg-white/25"
              >
                <X className="h-5 w-5" aria-hidden="true" />
              </button>
            </div>

            {/* Scrollable Body */}
            <div className="flex-1 space-y-5 overflow-y-auto overscroll-contain p-4 pb-[calc(1.25rem+env(safe-area-inset-bottom))]">
              {/* Top Account / Auth Section */}
              {user ? (
                <div className="space-y-2.5 rounded-2xl border border-brand-deep/15 bg-brand-soft/60 p-3.5">
                  <div className="flex items-center justify-between gap-2">
                    <div className="min-w-0">
                      <p className="truncate font-heading text-sm font-extrabold text-slate-900">
                        {user.fullName}
                      </p>
                      <p className="font-mono text-xs text-brand-deep">
                        {user.nim ? `NIM ${user.nim}` : user.memberCode}
                      </p>
                    </div>
                    <span className="shrink-0 rounded-full bg-white px-2.5 py-0.5 text-[11px] font-bold text-brand-deep shadow-sm">
                      {user.role}
                    </span>
                  </div>

                  <div className="grid grid-cols-2 gap-2 pt-1">
                    <Link
                      href="/dashboard"
                      onClick={() => setMobileOpen(false)}
                      className="af-btn-primary px-3 py-2 text-xs"
                    >
                      <LayoutDashboard className="h-4 w-4" aria-hidden="true" />
                      Dasbor
                    </Link>
                    {isStaffOrAdmin ? (
                      <Link
                        href="/admin"
                        onClick={() => setMobileOpen(false)}
                        className="af-btn-secondary border-brand/30 px-3 py-2 text-xs text-brand-deep"
                      >
                        <ShieldCheck className="h-4 w-4" aria-hidden="true" />
                        Admin
                      </Link>
                    ) : (
                      <button
                        type="button"
                        disabled={loggingOut}
                        onClick={handleLogout}
                        className="af-btn-secondary border-rose-200 px-3 py-2 text-xs text-rose-600 hover:bg-rose-50"
                      >
                        <LogOut className="h-4 w-4" aria-hidden="true" />
                        {loggingOut ? "Keluar..." : "Keluar"}
                      </button>
                    )}
                  </div>

                  {isStaffOrAdmin && (
                    <button
                      type="button"
                      disabled={loggingOut}
                      onClick={handleLogout}
                      className="af-btn-secondary w-full border-rose-200 py-2 text-xs text-rose-600 hover:bg-rose-50"
                    >
                      <LogOut className="h-4 w-4" aria-hidden="true" />
                      {loggingOut ? "Keluar..." : "Keluar dari Akun"}
                    </button>
                  )}
                </div>
              ) : (
                <div className="grid grid-cols-2 gap-2.5">
                  <button
                    type="button"
                    onClick={() => {
                      setMobileOpen(false);
                      setAuthMode("login");
                      setAuthModalOpen(true);
                    }}
                    className="af-btn-secondary text-sm"
                  >
                    Masuk
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setMobileOpen(false);
                      setAuthMode("signup");
                      setAuthModalOpen(true);
                    }}
                    className="af-btn-primary text-sm"
                  >
                    Daftar
                  </button>
                </div>
              )}

              {/* Primary Navigation Links */}
              <nav aria-label="Tautan utama seluler" className="space-y-1">
                <p className="px-2 pb-1 text-[11px] font-bold uppercase tracking-wider text-slate-400">
                  Navigasi
                </p>
                {NAV_LINKS.map((item) => {
                  const active =
                    item.href === "/"
                      ? pathname === "/"
                      : pathname === item.href || pathname.startsWith(`${item.href}/`);
                  return (
                    <Link
                      key={item.href}
                      href={item.href}
                      onClick={() => setMobileOpen(false)}
                      className={`flex min-h-[44px] touch-manipulation items-center justify-between rounded-xl px-3.5 py-2.5 text-sm font-semibold transition-colors ${
                        active
                          ? "bg-brand-soft text-brand-deep"
                          : "text-slate-700 hover:bg-slate-50"
                      }`}
                    >
                      <span>{item.label}</span>
                      {active && (
                        <span className="h-2 w-2 rounded-full bg-brand-deep" aria-hidden="true" />
                      )}
                    </Link>
                  );
                })}
              </nav>

              {/* Integrated Accessibility Controls (Mobile & Tablet) */}
              <div className="space-y-3 rounded-2xl border border-slate-200 bg-slate-50/70 p-3.5">
                <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wide text-slate-700">
                  <Accessibility className="h-4 w-4 text-brand-deep" aria-hidden="true" />
                  Aksesibilitas Tampilan
                </div>

                <div className="grid grid-cols-3 gap-2">
                  <button
                    type="button"
                    onClick={() => stepFontScale(-1)}
                    disabled={fontScale === "sm"}
                    aria-label="Perkecil ukuran teks"
                    className="inline-flex min-h-[44px] touch-manipulation items-center justify-center gap-1 rounded-xl border border-slate-200 bg-white text-xs font-bold text-slate-700 hover:bg-slate-50 disabled:opacity-40"
                  >
                    <Minus className="h-3.5 w-3.5" aria-hidden="true" /> A-
                  </button>
                  <button
                    type="button"
                    onClick={resetA11y}
                    aria-label="Reset ukuran teks"
                    className="inline-flex min-h-[44px] touch-manipulation items-center justify-center gap-1 rounded-xl border border-slate-200 bg-white text-xs font-semibold text-slate-600 hover:bg-slate-50"
                  >
                    <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" /> Reset
                  </button>
                  <button
                    type="button"
                    onClick={() => stepFontScale(1)}
                    disabled={fontScale === "xl"}
                    aria-label="Perbesar ukuran teks"
                    className="inline-flex min-h-[44px] touch-manipulation items-center justify-center gap-1 rounded-xl border border-slate-200 bg-white text-xs font-bold text-slate-700 hover:bg-slate-50 disabled:opacity-40"
                  >
                    <Plus className="h-3.5 w-3.5" aria-hidden="true" /> A+
                  </button>
                </div>

                <button
                  type="button"
                  onClick={toggleHighContrast}
                  aria-pressed={highContrast}
                  className={`flex min-h-[44px] w-full touch-manipulation items-center justify-between rounded-xl border px-3.5 py-2 text-xs font-semibold transition-colors ${
                    highContrast
                      ? "border-slate-900 bg-slate-900 text-white"
                      : "border-slate-200 bg-white text-slate-800 hover:bg-slate-100"
                  }`}
                >
                  <span className="flex items-center gap-2">
                    <Contrast className="h-4 w-4" aria-hidden="true" />
                    Kontras Tinggi
                  </span>
                  <span>{highContrast ? "Aktif" : "Nonaktif"}</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      <AuthModal
        open={authModalOpen}
        initialMode={authMode}
        redirectNext={nextParam}
        onClose={() => setAuthModalOpen(false)}
      />

      {user?.mustChangePassword && <ChangePasswordModal open forced />}
    </>
  );
}
