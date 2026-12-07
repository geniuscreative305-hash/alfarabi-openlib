"use client";

import {
  ArrowLeftRight,
  BookCopy,
  BookOpen,
  ClipboardList,
  ExternalLink,
  GraduationCap,
  LayoutDashboard,
  LogOut,
  Menu,
  Newspaper,
  Settings,
  ShieldCheck,
  Users,
  X,
} from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useState } from "react";
import { logoutAction } from "@/actions/auth";
import { useToast } from "@/components/ui/ToastProvider";
import type { SessionUser } from "@/lib/auth";
import { isOptimizableBlobUrl } from "@/lib/blob";
import type { SiteBranding } from "@/lib/queries";

const ADMIN_ITEMS = [
  { href: "/admin", label: "Ringkasan & Check-In", icon: LayoutDashboard, adminOnly: false },
  { href: "/admin/catalog", label: "Katalog Koleksi", icon: BookCopy, adminOnly: false },
  { href: "/admin/works", label: "Karya Mahasiswa", icon: GraduationCap, adminOnly: false },
  { href: "/admin/circulation", label: "Meja Sirkulasi", icon: ArrowLeftRight, adminOnly: false },
  { href: "/admin/services", label: "Moderasi Layanan", icon: ClipboardList, adminOnly: false },
  { href: "/admin/cms", label: "CMS Portal", icon: Newspaper, adminOnly: false },
  { href: "/admin/users", label: "Pengguna & Audit", icon: Users, adminOnly: true },
  { href: "/admin/settings", label: "Pengaturan Situs", icon: Settings, adminOnly: true },
];

export function AdminSidebar({
  user,
  siteSettings,
}: {
  user: SessionUser;
  siteSettings?: SiteBranding;
}) {
  const pathname = usePathname();
  const router = useRouter();
  const { notify } = useToast();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);

  const visibleItems = ADMIN_ITEMS.filter((item) => !item.adminOnly || user.role === "ADMIN");

  async function handleLogout() {
    setLoggingOut(true);
    try {
      const res = await logoutAction();
      notify(res.message, "info");
      router.push("/");
      router.refresh();
    } finally {
      setLoggingOut(false);
    }
  }

  return (
    <>
      {/* Mobile Header */}
      <div className="sticky top-0 z-30 flex items-center justify-between bg-brand-deep px-4 py-2 text-white shadow-md lg:hidden">
        <Link href="/admin" className="flex items-center gap-2">
          {siteSettings?.logoUrl ? (
            <Image
              src={siteSettings.logoUrl}
              alt="Logo Admin"
              width={190}
              height={44}
              priority
              quality={85}
              unoptimized={!isOptimizableBlobUrl(siteSettings.logoUrl)}
              className="h-11 w-auto max-w-[190px] object-contain"
            />
          ) : (
            <>
              <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-white/15 text-white">
                <ShieldCheck className="h-4 w-4" aria-hidden="true" />
              </span>
              <span className="font-heading text-sm font-bold text-white">Panel Admin</span>
            </>
          )}
        </Link>
        <button
          type="button"
          onClick={() => setMobileOpen((v) => !v)}
          aria-label="Toggle menu admin"
          className="rounded-lg bg-white/15 p-2 text-white"
        >
          {mobileOpen ? (
            <X className="h-5 w-5" aria-hidden="true" />
          ) : (
            <Menu className="h-5 w-5" aria-hidden="true" />
          )}
        </button>
      </div>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="border-b border-slate-200 bg-white p-4 shadow-lg lg:hidden">
          <nav className="grid grid-cols-2 gap-1.5">
            {visibleItems.map((item) => {
              const Icon = item.icon;
              const active =
                item.href === "/admin" ? pathname === "/admin" : pathname.startsWith(item.href);
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  onClick={() => setMobileOpen(false)}
                  className={`flex items-center gap-2 rounded-xl px-3 py-2.5 text-xs font-semibold ${
                    active ? "bg-brand-deep text-white" : "text-slate-700 hover:bg-slate-100"
                  }`}
                >
                  <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
                  <span>{item.label}</span>
                </Link>
              );
            })}
          </nav>
          <div className="mt-3 flex gap-2 border-t border-slate-100 pt-3">
            <Link href="/" className="af-btn-secondary flex-1 py-2 text-xs">
              Portal Publik
            </Link>
            <button
              type="button"
              disabled={loggingOut}
              onClick={handleLogout}
              className="af-btn-secondary flex-1 py-2 text-xs text-rose-600"
            >
              Keluar
            </button>
          </div>
        </div>
      )}

      {/* Desktop Sidebar */}
      <aside className="hidden w-64 shrink-0 flex-col border-r border-slate-200 bg-white lg:flex">
        <div className="bg-brand-deep px-5 py-5 text-white">
          <Link
            href="/admin"
            className="flex h-14 w-full items-center justify-start overflow-hidden"
          >
            {siteSettings?.logoUrl ? (
              <Image
                src={siteSettings.logoUrl}
                alt="Logo Portal"
                width={220}
                height={56}
                priority
                quality={85}
                unoptimized={!isOptimizableBlobUrl(siteSettings.logoUrl)}
                className="h-full w-auto max-w-full object-contain"
              />
            ) : (
              <span className="flex items-center gap-2 text-white">
                <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-white/15">
                  <BookOpen className="h-4 w-4" aria-hidden="true" />
                </span>
                <span className="font-heading text-sm font-extrabold">Panel Pustakawan</span>
              </span>
            )}
          </Link>
          <div className="mt-4 rounded-xl bg-white/12 px-3 py-2 text-xs">
            <p className="truncate font-semibold text-white">{user.fullName}</p>
            <p className="font-mono text-[11px] text-blue-100">
              {user.role} &middot; {user.memberCode}
            </p>
          </div>
        </div>

        <nav aria-label="Navigasi admin" className="flex-1 space-y-1 p-3">
          {visibleItems.map((item) => {
            const Icon = item.icon;
            const active =
              item.href === "/admin" ? pathname === "/admin" : pathname.startsWith(item.href);
            return (
              <Link
                key={item.href}
                href={item.href}
                className={`flex items-center gap-2.5 rounded-xl px-3.5 py-2.5 text-sm font-semibold transition-colors ${
                  active
                    ? "bg-brand-soft text-brand-deep"
                    : "text-slate-600 hover:bg-slate-50 hover:text-slate-900"
                }`}
              >
                <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
                {item.label}
              </Link>
            );
          })}
        </nav>

        <div className="space-y-2 border-t border-slate-100 p-3">
          <Link
            href="/"
            className="flex items-center justify-between rounded-xl px-3.5 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-50 hover:text-brand-deep"
          >
            <span>Lihat Portal Publik</span>
            <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
          </Link>
          <Link
            href="/dashboard"
            className="flex items-center justify-between rounded-xl px-3.5 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-50 hover:text-brand-deep"
          >
            <span>Dasbor Anggota</span>
            <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
          </Link>
          <button
            type="button"
            disabled={loggingOut}
            onClick={handleLogout}
            className="flex w-full items-center gap-2 rounded-xl px-3.5 py-2 text-xs font-semibold text-rose-600 hover:bg-rose-50"
          >
            <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
            {loggingOut ? "Keluar..." : "Keluar Sesi"}
          </button>
        </div>
      </aside>
    </>
  );
}

