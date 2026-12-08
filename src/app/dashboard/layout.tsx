import { Suspense } from "react";
import { FloatingHelpers } from "@/components/layout/FloatingHelpers";
import { Footer } from "@/components/layout/Footer";
import { Navbar } from "@/components/layout/Navbar";
import { requireAuth } from "@/lib/auth";
import { getSiteSettings } from "@/lib/queries";

export default async function DashboardLayout({ children }: { children: React.ReactNode }) {
  const [session, siteSettings] = await Promise.all([
    requireAuth({ redirectTo: "/?auth=login&next=/dashboard" }),
    getSiteSettings(),
  ]);

  return (
    <div className="flex min-h-screen flex-col">
      <Suspense fallback={<div className="h-[76px]" />}>
        <Navbar user={session.user} siteSettings={siteSettings} />
      </Suspense>
      <main className="mx-auto w-full max-w-7xl flex-1 px-3 pt-3 sm:px-6 sm:pt-5 lg:px-8 lg:pt-6">
        {children}
      </main>
      <Footer siteSettings={siteSettings} />
      <FloatingHelpers />
    </div>
  );
}

