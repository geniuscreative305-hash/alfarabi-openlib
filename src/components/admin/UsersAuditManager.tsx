"use client";

import { ChevronLeft, ChevronRight, KeyRound, LogOut, Search, ShieldAlert } from "lucide-react";
import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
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

const USERS_PER_PAGE = 30;
const LOGS_PER_PAGE = 20;

function getPageNumbers(current: number, total: number): Array<number | "ellipsis"> {
  if (total <= 7) {
    return Array.from({ length: total }, (_, i) => i + 1);
  }
  const pages: Array<number | "ellipsis"> = [1];
  if (current > 3) pages.push("ellipsis");
  const start = Math.max(2, current - 1);
  const end = Math.min(total - 1, current + 1);
  for (let p = start; p <= end; p += 1) {
    pages.push(p);
  }
  if (current < total - 2) pages.push("ellipsis");
  pages.push(total);
  return pages;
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
  const [roleFilter, setRoleFilter] = useState<"ALL" | "ADMIN" | "STAFF" | "MEMBER">("ALL");
  const [userPage, setUserPage] = useState(1);

  const [logFilter, setLogFilter] = useState("");
  const [logPage, setLogPage] = useState(1);

  const [forceTarget, setForceTarget] = useState<AdminUserRow | null>(null);
  const [forcing, setForcing] = useState(false);
  const [resetTarget, setResetTarget] = useState<AdminUserRow | null>(null);
  const [resetting, setResetting] = useState(false);

  const filteredUsers = useMemo(() => {
    return users.filter((u) => {
      if (roleFilter !== "ALL" && u.role !== roleFilter) return false;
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
  }, [users, roleFilter, userFilter]);

  const totalUserPages = Math.max(1, Math.ceil(filteredUsers.length / USERS_PER_PAGE));
  const safeUserPage = Math.min(userPage, totalUserPages);
  const userStartIdx = (safeUserPage - 1) * USERS_PER_PAGE;
  const paginatedUsers = filteredUsers.slice(userStartIdx, userStartIdx + USERS_PER_PAGE);

  const filteredLogs = useMemo(() => {
    return logs.filter((log) => {
      if (!logFilter.trim()) return true;
      const q = logFilter.toLowerCase();
      return (
        log.action.toLowerCase().includes(q) ||
        log.targetType.toLowerCase().includes(q) ||
        log.targetId.toLowerCase().includes(q) ||
        (log.actorName ?? "").toLowerCase().includes(q)
      );
    });
  }, [logs, logFilter]);

  const totalLogPages = Math.max(1, Math.ceil(filteredLogs.length / LOGS_PER_PAGE));
  const safeLogPage = Math.min(logPage, totalLogPages);
  const logStartIdx = (safeLogPage - 1) * LOGS_PER_PAGE;
  const paginatedLogs = filteredLogs.slice(logStartIdx, logStartIdx + LOGS_PER_PAGE);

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
      {/* Users table with 30-per-page slide pagination */}
      <section className="af-card overflow-hidden">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 px-5 py-4">
          <div>
            <h2 className="font-heading text-base font-extrabold text-slate-900">
              Daftar Akun &amp; Kontrol Sesi ({filteredUsers.length}/{users.length})
            </h2>
            <p className="mt-0.5 text-xs text-slate-500">
              Menampilkan{" "}
              <span className="font-mono font-semibold text-slate-700">
                {filteredUsers.length === 0 ? 0 : userStartIdx + 1}–
                {Math.min(userStartIdx + USERS_PER_PAGE, filteredUsers.length)}
              </span>{" "}
              dari <span className="font-mono font-semibold">{filteredUsers.length}</span> akun
              (maks. 30 per slide).
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="flex items-center gap-1 rounded-xl bg-slate-100 p-1">
              {(["ALL", "ADMIN", "STAFF", "MEMBER"] as const).map((r) => (
                <button
                  key={r}
                  type="button"
                  onClick={() => {
                    setRoleFilter(r);
                    setUserPage(1);
                  }}
                  className={`rounded-lg px-2.5 py-1 text-[11px] font-bold transition-colors ${
                    roleFilter === r
                      ? "bg-brand-deep text-white shadow-sm"
                      : "text-slate-600 hover:text-slate-900"
                  }`}
                >
                  {r === "ALL" ? "Semua" : r}
                </button>
              ))}
            </div>

            <div className="relative w-full sm:w-64">
              <Search
                className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-400"
                aria-hidden="true"
              />
              <input
                type="search"
                value={userFilter}
                onChange={(e) => {
                  setUserFilter(e.target.value);
                  setUserPage(1);
                }}
                placeholder="Cari NIM, kode, prodi, semester..."
                className="af-input py-2 pl-9 text-xs"
              />
            </div>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs sm:text-sm">
            <thead className="whitespace-nowrap bg-slate-50 text-slate-600">
              <tr>
                <th className="px-4 py-3 font-semibold">NIM / Anggota</th>
                <th className="px-4 py-3 font-semibold">Prodi &amp; Semester</th>
                <th className="px-4 py-3 font-semibold">Peran</th>
                <th className="px-4 py-3 font-semibold">Status</th>
                <th className="px-4 py-3 text-right font-semibold">Keamanan Sesi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {paginatedUsers.length === 0 ? (
                <tr>
                  <td colSpan={5} className="px-4 py-8 text-center text-xs text-slate-500">
                    Tidak ada akun yang cocok dengan filter pencarian.
                  </td>
                </tr>
              ) : (
                paginatedUsers.map((u) => {
                  const isSelf = u.id === currentUserId;
                  return (
                    <tr key={u.id} className="whitespace-nowrap hover:bg-slate-50/70">
                      <td className="px-4 py-2.5">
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
                      <td className="px-4 py-2.5 text-xs text-slate-600">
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
                      <td className="px-4 py-2.5">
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
                      <td className="px-4 py-2.5">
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
                      <td className="px-4 py-2.5 text-right">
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
                })
              )}
            </tbody>
          </table>
        </div>

        {/* Slide / Pagination Bar for Users */}
        {totalUserPages > 1 && (
          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 bg-slate-50/70 px-5 py-3">
            <span className="font-mono text-xs text-slate-600">
              Slide <strong>{safeUserPage}</strong> / {totalUserPages}
            </span>

            <div className="flex flex-wrap items-center gap-1">
              <button
                type="button"
                disabled={safeUserPage <= 1}
                onClick={() => setUserPage((p) => Math.max(1, p - 1))}
                className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-700 hover:border-brand hover:text-brand-deep disabled:opacity-40"
              >
                <ChevronLeft className="h-3.5 w-3.5" aria-hidden="true" />
                Sebelumnya
              </button>

              {getPageNumbers(safeUserPage, totalUserPages).map((entry, idx) =>
                entry === "ellipsis" ? (
                  <span key={`el-${idx}`} className="px-1.5 text-xs text-slate-400">
                    ...
                  </span>
                ) : (
                  <button
                    key={entry}
                    type="button"
                    onClick={() => setUserPage(entry)}
                    className={`min-w-[32px] rounded-lg px-2 py-1.5 font-mono text-xs font-bold transition-colors ${
                      entry === safeUserPage
                        ? "bg-brand-deep text-white shadow-sm"
                        : "border border-slate-200 bg-white text-slate-700 hover:border-brand hover:text-brand-deep"
                    }`}
                  >
                    {entry}
                  </button>
                )
              )}

              <button
                type="button"
                disabled={safeUserPage >= totalUserPages}
                onClick={() => setUserPage((p) => Math.min(totalUserPages, p + 1))}
                className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-700 hover:border-brand hover:text-brand-deep disabled:opacity-40"
              >
                Berikutnya
                <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            </div>
          </div>
        )}
      </section>

      {/* Audit Logs */}
      <section className="af-card overflow-hidden">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 px-5 py-4">
          <div className="flex items-center gap-2">
            <ShieldAlert className="h-5 w-5 text-brand-deep" aria-hidden="true" />
            <h2 className="font-heading text-base font-extrabold text-slate-900">
              Audit Log Keamanan &amp; Operasional ({filteredLogs.length})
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
              onChange={(e) => {
                setLogFilter(e.target.value);
                setLogPage(1);
              }}
              placeholder="Filter aksi, aktor, atau target..."
              className="af-input py-2 pl-9 text-xs"
            />
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="whitespace-nowrap bg-slate-50 text-slate-600">
              <tr>
                <th className="px-4 py-3 font-semibold">Waktu (WIB)</th>
                <th className="px-4 py-3 font-semibold">Aktor</th>
                <th className="px-4 py-3 font-semibold">Aksi</th>
                <th className="px-4 py-3 font-semibold">Target</th>
                <th className="px-4 py-3 font-semibold">IP</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {paginatedLogs.map((log) => (
                <tr key={log.id} className="whitespace-nowrap hover:bg-slate-50/70">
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

        {totalLogPages > 1 && (
          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 bg-slate-50/70 px-5 py-3">
            <span className="font-mono text-xs text-slate-600">
              Slide Audit <strong>{safeLogPage}</strong> / {totalLogPages}
            </span>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                disabled={safeLogPage <= 1}
                onClick={() => setLogPage((p) => Math.max(1, p - 1))}
                className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-700 hover:border-brand hover:text-brand-deep disabled:opacity-40"
              >
                <ChevronLeft className="h-3.5 w-3.5" aria-hidden="true" />
                Sebelumnya
              </button>
              <button
                type="button"
                disabled={safeLogPage >= totalLogPages}
                onClick={() => setLogPage((p) => Math.min(totalLogPages, p + 1))}
                className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-700 hover:border-brand hover:text-brand-deep disabled:opacity-40"
              >
                Berikutnya
                <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            </div>
          </div>
        )}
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
