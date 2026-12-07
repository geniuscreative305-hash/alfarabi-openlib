"use client";

import { KeyRound, LogOut, Search, ShieldAlert } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import {
  adminForceLogoutUserAction,
  adminResetPasswordToDefaultAction,
  adminUpdateUserRoleAction,
  adminUpdateUserStatusAction,
} from "@/actions/admin-users";
import { ConfirmModal } from "@/components/ui/ConfirmModal";
import { useToast } from "@/components/ui/ToastProvider";
import { formatDateTimeId } from "@/lib/format";

export interface AdminUserRow {
  id: string;
  memberCode: string;
  nim: string | null;
  username: string;
  email: string;
  fullName: string;
  prodi: string | null;
  semester: string | null;
  mustChangePassword: boolean;
  role: "ADMIN" | "STAFF" | "MEMBER";
  status: "ACTIVE" | "SUSPENDED";
  createdAt: string;
}

export interface AuditLogRow {
  id: number;
  actorName: string | null;
  action: string;
  targetType: string;
  targetId: string;
  ipAddress: string | null;
  createdAt: string;
}

export function UsersAuditManager({
  currentUserId,
  users,
  logs,
}: {
  currentUserId: string;
  users: AdminUserRow[];
  logs: AuditLogRow[];
}) {
  const router = useRouter();
  const { notify } = useToast();

  const [busyId, setBusyId] = useState<string | null>(null);
  const [userFilter, setUserFilter] = useState("");
  const [logFilter, setLogFilter] = useState("");
  const [forceTarget, setForceTarget] = useState<AdminUserRow | null>(null);
  const [forcing, setForcing] = useState(false);
  const [resetTarget, setResetTarget] = useState<AdminUserRow | null>(null);
  const [resetting, setResetting] = useState(false);

  const filteredUsers = users.filter((u) => {
    if (!userFilter.trim()) return true;
    const q = userFilter.toLowerCase();
    return (
      u.memberCode.toLowerCase().includes(q) ||
      (u.nim ?? "").toLowerCase().includes(q) ||
      u.fullName.toLowerCase().includes(q) ||
      (u.prodi ?? "").toLowerCase().includes(q) ||
      (u.semester ?? "").toLowerCase().includes(q) ||
      u.email.toLowerCase().includes(q)
    );
  });

  const filteredLogs = logs.filter((log) => {
    if (!logFilter.trim()) return true;
    const q = logFilter.toLowerCase();
    return (
      log.action.toLowerCase().includes(q) ||
      log.targetType.toLowerCase().includes(q) ||
      log.targetId.toLowerCase().includes(q) ||
      (log.actorName ?? "").toLowerCase().includes(q)
    );
  });

  async function handleRoleChange(userId: string, role: "ADMIN" | "STAFF" | "MEMBER") {
    setBusyId(userId);
    try {
      const res = await adminUpdateUserRoleAction({ userId, role });
      notify(res.message, res.ok ? "success" : "error");
      if (res.ok) router.refresh();
    } finally {
      setBusyId(null);
    }
  }

  async function handleStatusChange(userId: string, status: "ACTIVE" | "SUSPENDED") {
    setBusyId(userId);
    try {
      const res = await adminUpdateUserStatusAction({ userId, status });
      notify(res.message, res.ok ? "success" : "error");
      if (res.ok) router.refresh();
    } finally {
      setBusyId(null);
    }
  }

  async function confirmForceLogout() {
    if (!forceTarget) return;
    setForcing(true);
    try {
      const res = await adminForceLogoutUserAction(forceTarget.id);
      notify(res.message, res.ok ? "success" : "error");
      if (res.ok) {
        setForceTarget(null);
        router.refresh();
      }
    } finally {
      setForcing(false);
    }
  }

  async function confirmResetPassword() {
    if (!resetTarget) return;
    setResetting(true);
    try {
      const res = await adminResetPasswordToDefaultAction(resetTarget.id);
      notify(res.message, res.ok ? "success" : "error");
      if (res.ok) {
        setResetTarget(null);
        router.refresh();
      }
    } finally {
      setResetting(false);
    }
  }

  return (
    <div className="space-y-8">
      {/* Users table */}
      <section className="af-card overflow-hidden">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 px-5 py-4">
          <h2 className="font-heading text-base font-extrabold text-slate-900">
            Daftar Akun &amp; Kontrol Sesi ({filteredUsers.length}/{users.length})
          </h2>
          <div className="relative w-full max-w-xs">
            <Search
              className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-400"
              aria-hidden="true"
            />
            <input
              type="search"
              value={userFilter}
              onChange={(e) => setUserFilter(e.target.value)}
              placeholder="Cari NIM, kode, prodi, semester..."
              className="af-input py-2 pl-9 text-xs"
            />
          </div>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs sm:text-sm">
            <thead className="bg-slate-50 text-slate-600">
              <tr>
                <th className="px-4 py-3 font-semibold">NIM / Anggota</th>
                <th className="px-4 py-3 font-semibold">Prodi &amp; Semester</th>
                <th className="px-4 py-3 font-semibold">Peran</th>
                <th className="px-4 py-3 font-semibold">Status</th>
                <th className="px-4 py-3 font-semibold text-right">Keamanan Sesi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filteredUsers.map((u) => {
                const isSelf = u.id === currentUserId;
                return (
                  <tr key={u.id} className="hover:bg-slate-50/70">
                    <td className="px-4 py-3">
                      <p className="font-semibold text-slate-900">
                        {u.fullName}{" "}
                        {isSelf && (
                          <span className="ml-1 rounded bg-brand-soft px-1.5 py-0.5 text-[10px] font-bold text-brand-deep">
                            Anda
                          </span>
                        )}
                      </p>
                      <div className="mt-0.5 flex flex-wrap items-center gap-1.5 font-mono text-[11px] text-slate-500">
                        <span>{u.nim ? `NIM ${u.nim}` : u.memberCode}</span>
                        {u.mustChangePassword && (
                          <span className="rounded bg-amber-50 px-1.5 py-0.5 font-sans text-[10px] font-bold text-amber-700">
                            Wajib Ganti Sandi
                          </span>
                        )}
                      </div>
                    </td>
                    <td className="px-4 py-3 text-xs text-slate-600">
                      {u.prodi || u.semester ? (
                        <div>
                          <p className="font-semibold text-slate-800">{u.prodi ?? "-"}</p>
                          <p className="font-mono text-[11px] text-slate-500">
                            {u.semester ?? "-"}
                          </p>
                        </div>
                      ) : (
                        <div>
                          <p>{u.email}</p>
                          <p className="font-mono text-[11px] text-slate-400">@{u.username}</p>
                        </div>
                      )}
                    </td>
                    <td className="px-4 py-3">
                      <select
                        aria-label={`Ubah peran ${u.fullName}`}
                        disabled={busyId === u.id || isSelf}
                        value={u.role}
                        onChange={(e) =>
                          handleRoleChange(u.id, e.target.value as "ADMIN" | "STAFF" | "MEMBER")
                        }
                        className="af-input py-1.5 text-xs font-semibold"
                      >
                        <option value="MEMBER">MEMBER</option>
                        <option value="STAFF">STAFF</option>
                        <option value="ADMIN">ADMIN</option>
                      </select>
                    </td>
                    <td className="px-4 py-3">
                      <select
                        aria-label={`Ubah status ${u.fullName}`}
                        disabled={busyId === u.id || isSelf}
                        value={u.status}
                        onChange={(e) =>
                          handleStatusChange(u.id, e.target.value as "ACTIVE" | "SUSPENDED")
                        }
                        className={`af-input py-1.5 text-xs font-bold ${
                          u.status === "ACTIVE" ? "text-emerald-700" : "text-rose-700"
                        }`}
                      >
                        <option value="ACTIVE">ACTIVE</option>
                        <option value="SUSPENDED">SUSPENDED</option>
                      </select>
                    </td>
                    <td className="px-4 py-3 text-right">
                      <div className="inline-flex flex-wrap justify-end gap-1.5">
                        <button
                          type="button"
                          disabled={isSelf}
                          onClick={() => setResetTarget(u)}
                          className="inline-flex items-center gap-1 rounded-lg border border-amber-200 bg-amber-50 px-2.5 py-1.5 text-xs font-semibold text-amber-800 hover:bg-amber-100 disabled:opacity-40"
                        >
                          <KeyRound className="h-3.5 w-3.5" aria-hidden="true" />
                          Reset Sandi
                        </button>
                        <button
                          type="button"
                          disabled={isSelf}
                          onClick={() => setForceTarget(u)}
                          className="inline-flex items-center gap-1 rounded-lg border border-rose-200 bg-rose-50 px-2.5 py-1.5 text-xs font-semibold text-rose-700 hover:bg-rose-100 disabled:opacity-40"
                        >
                          <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
                          Paksa Keluar
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>

      {/* Audit Logs */}
      <section className="af-card overflow-hidden">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 px-5 py-4">
          <div className="flex items-center gap-2">
            <ShieldAlert className="h-5 w-5 text-brand-deep" aria-hidden="true" />
            <h2 className="font-heading text-base font-extrabold text-slate-900">
              Audit Log Keamanan &amp; Operasional
            </h2>
          </div>
          <div className="relative w-full max-w-xs">
            <Search
              className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-400"
              aria-hidden="true"
            />
            <input
              type="search"
              value={logFilter}
              onChange={(e) => setLogFilter(e.target.value)}
              placeholder="Filter aksi, aktor, atau target..."
              className="af-input py-2 pl-9 text-xs"
            />
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 text-slate-600">
              <tr>
                <th className="px-4 py-3 font-semibold">Waktu (WIB)</th>
                <th className="px-4 py-3 font-semibold">Aktor</th>
                <th className="px-4 py-3 font-semibold">Aksi</th>
                <th className="px-4 py-3 font-semibold">Target</th>
                <th className="px-4 py-3 font-semibold">IP</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filteredLogs.map((log) => (
                <tr key={log.id} className="hover:bg-slate-50/70">
                  <td className="px-4 py-2.5 font-mono text-slate-500">
                    {formatDateTimeId(log.createdAt)}
                  </td>
                  <td className="px-4 py-2.5 font-semibold text-slate-800">
                    {log.actorName ?? "Sistem"}
                  </td>
                  <td className="px-4 py-2.5 font-mono font-bold text-brand-deep">{log.action}</td>
                  <td className="px-4 py-2.5 font-mono text-slate-600">
                    {log.targetType}:{log.targetId}
                  </td>
                  <td className="px-4 py-2.5 font-mono text-slate-500">{log.ipAddress ?? "-"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <ConfirmModal
        open={Boolean(forceTarget)}
        title="Paksa Keluar Seluruh Sesi"
        description={`Cabut semua sesi aktif milik ${forceTarget?.fullName ?? ""} (${forceTarget?.memberCode ?? ""})? Pengguna harus login ulang di semua perangkat.`}
        confirmLabel="Cabut Semua Sesi"
        variant="danger"
        loading={forcing}
        onCancel={() => setForceTarget(null)}
        onConfirm={confirmForceLogout}
      />

      <ConfirmModal
        open={Boolean(resetTarget)}
        title="Reset Kata Sandi ke Default (12345678)"
        description={`Kata sandi ${resetTarget?.fullName ?? ""} (${resetTarget?.memberCode ?? ""}) akan diatur ulang menjadi "12345678", seluruh sesi aktif dicabut, dan pengguna wajib mengganti sandi saat login berikutnya.`}
        confirmLabel="Reset ke 12345678"
        variant="primary"
        loading={resetting}
        onCancel={() => setResetTarget(null)}
        onConfirm={confirmResetPassword}
      />
    </div>
  );
}

