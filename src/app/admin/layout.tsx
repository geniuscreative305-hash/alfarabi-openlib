import { AdminSidebar } from "@/components/admin/AdminSidebar";
import { requireRole } from "@/lib/auth";
import { getSiteSettings } from "@/lib/queries";

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const [session, siteSettings] = await Promise.all([
    requireRole(["ADMIN", "STAFF"], { redirectTo: "/dashboard" }),
    getSiteSettings(),
  ]);

  return (
    <div className="flex min-h-screen flex-col bg-canvas lg:flex-row">
      <AdminSidebar user={session.user} siteSettings={siteSettings} />
      <main className="min-w-0 flex-1 p-4 sm:p-6 lg:p-8">
        <div className="mx-auto max-w-6xl">{children}</div>
      </main>
    </div>
  );
}

