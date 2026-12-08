import type { Metadata, Viewport } from "next";
import { Inter, JetBrains_Mono, Plus_Jakarta_Sans } from "next/font/google";
import { cookies } from "next/headers";
import { Suspense } from "react";
import { RouteLoadingIndicator } from "@/components/layout/RouteLoadingIndicator";
import { ToastProvider } from "@/components/ui/ToastProvider";
import { getSiteSettings } from "@/lib/queries";
import "./globals.css";

const plusJakartaSans = Plus_Jakarta_Sans({
  subsets: ["latin"],
  variable: "--font-jakarta",
  display: "swap",
  weight: ["500", "600", "700", "800"],
});

const inter = Inter({
  subsets: ["latin"],
  variable: "--font-inter",
  display: "swap",
  weight: ["400", "500", "600", "700"],
});

const jetbrainsMono = JetBrains_Mono({
  subsets: ["latin"],
  variable: "--font-mono",
  display: "swap",
  weight: ["400", "500", "600", "700"],
});

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: "#1E6CC7",
};

export async function generateMetadata(): Promise<Metadata> {
  const settings = await getSiteSettings();
  const baseUrlRaw = process.env.NEXT_PUBLIC_APP_URL?.trim() || "https://alfarabi-openlib.vercel.app";
  const metadataBase = new URL(baseUrlRaw.startsWith("http") ? baseUrlRaw : `https://${baseUrlRaw}`);
  const fullTitle = `${settings.siteName} | Portal Perpustakaan Terbuka & Repositori Digital`;
  const ogVersion = encodeURIComponent(
    (settings.faviconUrl || settings.logoUrl || "v1").slice(-16)
  );
  const ogImageUrl = `/api/og?v=${ogVersion}`;

  return {
    metadataBase,
    title: {
      default: fullTitle,
      template: `%s | ${settings.siteName}`,
    },
    description: settings.siteDescription,
    openGraph: {
      type: "website",
      locale: "id_ID",
      url: "/",
      siteName: settings.siteName,
      title: fullTitle,
      description: settings.siteDescription,
      images: [
        {
          url: ogImageUrl,
          width: 512,
          height: 512,
          alt: settings.siteName,
          type: "image/png",
        },
      ],
    },
    twitter: {
      card: "summary",
      title: fullTitle,
      description: settings.siteDescription,
      images: [ogImageUrl],
    },
    ...(settings.faviconUrl
      ? {
          icons: {
            icon: settings.faviconUrl,
            shortcut: settings.faviconUrl,
            apple: settings.faviconUrl,
          },
        }
      : {}),
  };
}

export default async function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const [cookieStore, siteSettings] = await Promise.all([cookies(), getSiteSettings()]);
  const fontScale = cookieStore.get("af_font_scale")?.value ?? "md";
  const contrast = cookieStore.get("af_contrast")?.value ?? "normal";

  const safeScale = ["sm", "md", "lg", "xl"].includes(fontScale) ? fontScale : "md";
  const safeContrast = contrast === "high" ? "high" : "normal";

  return (
    <html
      lang="id"
      data-font-scale={safeScale}
      data-contrast={safeContrast}
      className={`${plusJakartaSans.variable} ${inter.variable} ${jetbrainsMono.variable}`}
    >
      <body className="min-h-screen bg-canvas text-ink-body antialiased selection:bg-brand-soft selection:text-brand-deep">
        <Suspense fallback={null}>
          <RouteLoadingIndicator defaultFaviconUrl={siteSettings.faviconUrl} />
        </Suspense>
        <ToastProvider>{children}</ToastProvider>
      </body>
    </html>
  );
}

