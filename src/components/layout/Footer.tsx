import { BookOpen, Clock, Mail, MapPin, Phone } from "lucide-react";
import Link from "next/link";
import { DEFAULT_SITE_BRANDING, type SiteBranding } from "@/lib/queries";

interface FooterProps {
  siteSettings?: SiteBranding;
}

export function Footer({ siteSettings = DEFAULT_SITE_BRANDING }: FooterProps) {
  const siteName = siteSettings.siteName || DEFAULT_SITE_BRANDING.siteName;
  const tagline = siteSettings.footerTagline || DEFAULT_SITE_BRANDING.footerTagline;
  const description = siteSettings.footerDescription || DEFAULT_SITE_BRANDING.footerDescription;
  const address = siteSettings.footerAddress?.trim();
  const email = siteSettings.footerEmail?.trim();
  const phone = siteSettings.footerPhone?.trim();
  const copyright = siteSettings.footerCopyright || DEFAULT_SITE_BRANDING.footerCopyright;
  const footerNote = siteSettings.footerNote || DEFAULT_SITE_BRANDING.footerNote;

  return (
    <footer className="mt-12 border-t border-slate-200 bg-white sm:mt-16">
      <div className="mx-auto max-w-7xl px-4 pb-[calc(5rem+env(safe-area-inset-bottom))] pt-10 sm:px-6 md:pb-12 md:pt-12 lg:px-8">
        <div className="grid grid-cols-1 gap-8 md:grid-cols-4">
          <div className="md:col-span-2">
            <div className="flex items-center gap-2.5">
              {siteSettings.faviconUrl ? (
                <span className="flex h-10 w-10 shrink-0 items-center justify-center overflow-hidden rounded-xl border border-slate-200 bg-brand-soft/40 p-1">
                  <img
                    src={siteSettings.faviconUrl}
                    alt={`Logo ${siteName}`}
                    className="h-full w-full object-contain"
                  />
                </span>
              ) : (
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-brand-deep text-white">
                  <BookOpen className="h-5 w-5" aria-hidden="true" />
                </span>
              )}
              <div>
                <p className="font-heading text-base font-extrabold text-slate-900">{siteName}</p>
                {tagline && <p className="text-xs text-slate-500">{tagline}</p>}
              </div>
            </div>
            {description && (
              <p className="mt-4 max-w-md text-sm leading-relaxed text-slate-600">{description}</p>
            )}
            {(address || email || phone) && (
              <div className="mt-4 space-y-1.5 text-xs text-slate-600">
                {address && (
                  <p className="flex items-start gap-2">
                    <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-brand-deep" aria-hidden="true" />
                    <span>{address}</span>
                  </p>
                )}
                {email && (
                  <p className="flex items-center gap-2">
                    <Mail className="h-4 w-4 shrink-0 text-brand-deep" aria-hidden="true" />
                    <a href={`mailto:${email}`} className="hover:text-brand-deep hover:underline">
                      {email}
                    </a>
                  </p>
                )}
                {phone && (
                  <p className="flex items-center gap-2">
                    <Phone className="h-4 w-4 shrink-0 text-brand-deep" aria-hidden="true" />
                    <span>{phone}</span>
                  </p>
                )}
              </div>
            )}
          </div>

          <div>
            <h3 className="font-heading text-sm font-bold text-slate-900">Navigasi Portal</h3>
            <ul className="mt-3 space-y-2 text-sm text-slate-600">
              <li>
                <Link href="/catalog" className="hover:text-brand-deep">
                  Katalog Koleksi
                </Link>
              </li>
              <li>
                <Link href="/karya" className="hover:text-brand-deep">
                  Karya Ilmiah
                </Link>
              </li>
              <li>
                <Link href="/layanan" className="hover:text-brand-deep">
                  Usulan Bahan Pustaka
                </Link>
              </li>
              <li>
                <Link href="/panduan" className="hover:text-brand-deep">
                  Panduan &amp; Peraturan
                </Link>
              </li>
              <li>
                <Link href="/berita" className="hover:text-brand-deep">
                  Berita &amp; Agenda
                </Link>
              </li>
              <li>
                <Link href="/tentang" className="hover:text-brand-deep">
                  Tentang Perpustakaan
                </Link>
              </li>
            </ul>
          </div>

          <div>
            <h3 className="font-heading text-sm font-bold text-slate-900">Layanan Anggota</h3>
            <ul className="mt-3 space-y-2 text-sm text-slate-600">
              <li>
                <Link href="/dashboard" className="hover:text-brand-deep">
                  Dasbor &amp; Kartu QR
                </Link>
              </li>
              <li>
                <Link href="/dashboard#reservasi" className="hover:text-brand-deep">
                  Reservasi Ruang Diskusi
                </Link>
              </li>
              <li>
                <Link href="/dashboard#pinjaman" className="hover:text-brand-deep">
                  Cek Status Pinjaman &amp; Denda
                </Link>
              </li>
              <li className="flex items-center gap-1.5 pt-2 text-xs text-slate-500">
                <Clock className="h-3.5 w-3.5 shrink-0 text-brand-deep" aria-hidden="true" />
                Zona Waktu Resmi: WIB (Asia/Jakarta)
              </li>
            </ul>
          </div>
        </div>

        <div className="mt-10 flex flex-col items-center justify-between gap-2 border-t border-slate-100 pt-6 text-xs text-slate-500 sm:flex-row">
          <p>
            &copy; {new Date().getFullYear()} {copyright}
          </p>
          {footerNote && <p className="font-mono text-[11px] text-slate-400">{footerNote}</p>}
        </div>
      </div>
    </footer>
  );
}
