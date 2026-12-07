"use client";

import {
  BookOpen,
  LayoutDashboard,
  LogOut,
  Menu,
  ShieldCheck,
  UserCheck,
  X,
} from "lucide-react";
import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useEffect, useState } from "react";
import { logoutAction } from "@/actions/auth";
import { AuthModal } from "@/components/auth/AuthModal";
import { ChangePasswordModal } from "@/components/dashboard/ChangePasswordModal";
import { useToast } from "@/components/ui/ToastProvider";
import type { SessionUser } from "@/lib/auth";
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

  const nextParam = searchParams.get("next");

  useEffect(() => {
    const authParam = searchParams.get("auth");
    if (!user && (authParam === "login" || authParam === "signup")) {
      setAuthMode(authParam);
      setAuthModalOpen(true);
    }
  }, [searchParams, user]);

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
      <header className="sticky top-0 z-40 px-3 pt-3 sm:px-6 lg:px-8">
        <nav
          aria-label="Navigasi utama"
          className="mx-auto flex max-w-7xl items-center justify-between gap-3 rounded-2xl bg-brand-deep px-4 py-3 text-white shadow-floating sm:px-5"
        >
          {/* Brand */}
          <Link
            href="/"
            className="flex shrink-0 items-center gap-2.5 rounded-xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white"
          >
            <span className="flex h-9 w-9 items-center justify-center overflow-hidden rounded-xl bg-white p-1 text-brand-deep shadow-sm">
              {siteSettings?.logoUrl ? (
                <img
                  src={siteSettings.logoUrl}
                  alt={siteSettings.siteName}
                  className="h-full w-full object-contain"
                />
              ) : (
                <BookOpen className="h-5 w-5" aria-hidden="true" />
              )}
            </span>
            <div className="leading-tight">
              <span className="block max-w-[140px] truncate font-heading text-sm font-extrabold tracking-tight text-white sm:max-w-[190px] sm:text-base">
                {siteSettings?.siteName || "Al Farabi"}
              </span>
              <span className="block max-w-[140px] truncate text-[11px] font-medium text-blue-100 sm:max-w-[190px]">
                {siteSettings?.siteTagline || "Open Library"}
              </span>
            </div>
          </Link>

          {/* Center nav links */}
          <div className="hidden items-center gap-1 lg:flex">
            {NAV_LINKS.map((item) => {
              const active =
                item.href === "/"
                  ? pathname === "/"
                  : pathname === item.href || pathname.startsWith(`${item.href}/`);
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className={`rounded-xl px-3.5 py-2 text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white ${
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

          {/* Right auth actions */}
          <div className="hidden items-center gap-2 md:flex">
            {user ? (
              <>
                <span className="inline-flex items-center gap-1.5 rounded-full bg-white/15 px-3 py-1.5 text-xs font-semibold text-white">
                  <UserCheck className="h-3.5 w-3.5" aria-hidden="true" />
                  <span className="max-w-[140px] truncate">{user.fullName}</span>
                </span>
                <Link
                  href="/dashboard"
                  className="inline-flex items-center gap-1.5 rounded-xl bg-white/15 px-3 py-2 text-xs font-semibold text-white transition-colors hover:bg-white/25 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white"
                >
                  <LayoutDashboard className="h-3.5 w-3.5" aria-hidden="true" />
                  Dasbor
                </Link>
                {isStaffOrAdmin && (
                  <Link
                    href="/admin"
                    className="inline-flex items-center gap-1.5 rounded-xl bg-amber-400/20 px-3 py-2 text-xs font-semibold text-amber-100 ring-1 ring-amber-300/40 transition-colors hover:bg-amber-400/30"
                  >
                    <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
                    Admin
                  </Link>
                )}
                <button
                  type="button"
                  disabled={loggingOut}
                  onClick={handleLogout}
                  className="inline-flex items-center gap-1.5 rounded-full bg-white px-3.5 py-1.5 text-xs font-bold text-brand-deep transition-colors hover:bg-brand-soft focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white disabled:opacity-60"
                >
                  <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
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
                  className="rounded-xl px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-white/15 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white"
                >
                  Masuk
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setAuthMode("signup");
                    setAuthModalOpen(true);
                  }}
                  className="rounded-full bg-white px-4 py-2 text-sm font-bold text-brand-deep shadow-sm transition-colors hover:bg-brand-soft focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white"
                >
                  Daftar
                </button>
              </>
            )}
          </div>

          {/* Mobile menu trigger */}
          <button
            type="button"
            onClick={() => setMobileOpen((v) => !v)}
            aria-expanded={mobileOpen}
            aria-label={mobileOpen ? "Tutup menu navigasi" : "Buka menu navigasi"}
            className="inline-flex h-10 w-10 items-center justify-center rounded-xl bg-white/15 text-white hover:bg-white/25 lg:hidden focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white"
          >
            {mobileOpen ? (
              <X className="h-5 w-5" aria-hidden="true" />
            ) : (
              <Menu className="h-5 w-5" aria-hidden="true" />
            )}
          </button>
        </nav>

        {/* Mobile Drawer */}
        {mobileOpen && (
          <div className="mx-auto mt-2 max-w-7xl rounded-2xl border border-slate-200 bg-white p-4 shadow-xl lg:hidden">
            <div className="grid grid-cols-2 gap-1.5">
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
                    className={`rounded-xl px-3.5 py-2.5 text-sm font-semibold ${
                      active
                        ? "bg-brand-soft text-brand-deep"
                        : "text-slate-700 hover:bg-slate-50"
                    }`}
                  >
                    {item.label}
                  </Link>
                );
              })}
            </div>

            <div className="mt-4 border-t border-slate-100 pt-3">
              {user ? (
                <div className="space-y-2.5">
                  <div className="flex items-center justify-between rounded-xl bg-brand-soft px-3.5 py-2.5">
                    <div>
                      <p className="text-sm font-bold text-slate-900">{user.fullName}</p>
                      <p className="font-mono text-xs text-brand-deep">{user.memberCode}</p>
                    </div>
                    <span className="rounded-full bg-white px-2.5 py-0.5 text-xs font-semibold text-brand-deep">
                      {user.role}
                    </span>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <Link
                      href="/dashboard"
                      onClick={() => setMobileOpen(false)}
                      className="af-btn-primary flex-1"
                    >
                      Dasbor Anggota
                    </Link>
                    {isStaffOrAdmin && (
                      <Link
                        href="/admin"
                        onClick={() => setMobileOpen(false)}
                        className="af-btn-secondary flex-1"
                      >
                        Panel Admin
                      </Link>
                    )}
                    <button
                      type="button"
                      disabled={loggingOut}
                      onClick={handleLogout}
                      className="af-btn-secondary w-full text-rose-600 border-rose-200 hover:bg-rose-50"
                    >
                      Keluar dari Akun
                    </button>
                  </div>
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
                    className="af-btn-secondary"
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
                    className="af-btn-primary"
                  >
                    Daftar Anggota
                  </button>
                </div>
              )}
            </div>
          </div>
        )}
      </header>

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

