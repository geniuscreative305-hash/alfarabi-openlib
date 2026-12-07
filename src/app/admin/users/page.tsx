import { desc, eq, isNull } from "drizzle-orm";
import type { Metadata } from "next";
import { UsersAuditManager } from "@/components/admin/UsersAuditManager";
import { dbRead as db } from "@/db";
import { auditLogs, users } from "@/db/schema";
import { requireRole } from "@/lib/auth";

export const metadata: Metadata = {
  title: "Manajemen Pengguna & Audit Log",
};

export const dynamic = "force-dynamic";

export default async function AdminUsersPage() {
  const session = await requireRole(["ADMIN"], { redirectTo: "/admin" });

  const [allUsers, recentLogs] = await Promise.all([
    db
      .select({
        id: users.id,
        memberCode: users.memberCode,
        nim: users.nim,
        username: users.username,
        email: users.email,
        fullName: users.fullName,
        prodi: users.prodi,
        semester: users.semester,
        mustChangePassword: users.mustChangePassword,
        role: users.role,
        status: users.status,
        createdAt: users.createdAt,
      })
      .from(users)
      .where(isNull(users.deletedAt))
      .orderBy(desc(users.createdAt)),
    db
      .select({
        id: auditLogs.id,
        actorName: users.fullName,
        action: auditLogs.action,
        targetType: auditLogs.targetType,
        targetId: auditLogs.targetId,
        ipAddress: auditLogs.ipAddress,
        createdAt: auditLogs.createdAt,
      })
      .from(auditLogs)
      .leftJoin(users, eq(auditLogs.actorId, users.id))
      .orderBy(desc(auditLogs.createdAt))
      .limit(120),
  ]);

  return (
    <div className="space-y-5">
      <div>
        <h1 className="font-heading text-2xl font-extrabold text-slate-900">
          Manajemen Pengguna &amp; Audit Log
        </h1>
        <p className="mt-1 text-sm text-slate-600">
          Khusus ADMIN: kelola status akun, peran akses, pencabutan sesi paksa, dan telusuri jejak
          audit sistem.
        </p>
      </div>

      <UsersAuditManager
        currentUserId={session.user.id}
        users={allUsers.map((u) => ({ ...u, createdAt: u.createdAt.toISOString() }))}
        logs={recentLogs.map((l) => ({ ...l, createdAt: l.createdAt.toISOString() }))}
      />
    </div>
  );
}

