"use client";

import {
  CheckCircle2,
  CreditCard,
  Download,
  PlusCircle,
  RotateCcw,
} from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import {
  adminCreateLoanAction,
  adminFulfillHoldAction,
  adminMarkFinePaidAction,
  adminReturnLoanAction,
} from "@/actions/circulation";
import { useToast } from "@/components/ui/ToastProvider";
import { formatDateId, formatRupiah } from "@/lib/format";

export interface AdminLoanRow {
  id: string;
  loanCode: string;
  memberCode: string;
  memberName: string;
  catalogCode: string;
  bookTitle: string;
  borrowedAt: string;
  dueAt: string;
  returnedAt: string | null;
  status: "BORROWED" | "RETURNED" | "OVERDUE" | "HOLD";
  fineAmount: number;
  finePaid: boolean;
  estimatedFineNow: number;
}

export function CirculationManager({ loans }: { loans: AdminLoanRow[] }) {
  const router = useRouter();
  const { notify } = useToast();

  const [memberCode, setMemberCode] = useState("");
  const [catalogCode, setCatalogCode] = useState("");
  const [durationDays, setDurationDays] = useState(14);
  const [creating, setCreating] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [statusFilter, setStatusFilter] = useState<string>("ALL");

  const filtered = loans.filter((l) =>
    statusFilter === "ALL" ? true : l.status === statusFilter
  );

  async function handleCreateLoan(e: React.FormEvent) {
    e.preventDefault();
    setCreating(true);
    try {
      const res = await adminCreateLoanAction({
        memberCode,
        catalogCode,
        durationDays: Number(durationDays),
      });
      notify(res.message, res.ok ? "success" : "error");
      if (res.ok) {
        setMemberCode("");
        setCatalogCode("");
        router.refresh();
      }
    } catch {
      notify("Gagal mencatat transaksi pinjaman.", "error");
    } finally {
      setCreating(false);
    }
  }

  async function handleReturn(loanId: string) {
    setBusyId(loanId);
    try {
      const res = await adminReturnLoanAction(loanId);
      notify(res.message, res.ok ? "success" : "error");
      if (res.ok) router.refresh();
    } finally {
      setBusyId(null);
    }
  }

  async function handlePayFine(loanId: string) {
    setBusyId(loanId);
    try {
      const res = await adminMarkFinePaidAction(loanId);
      notify(res.message, res.ok ? "success" : "error");
      if (res.ok) router.refresh();
    } finally {
      setBusyId(null);
    }
  }

  async function handleFulfillHold(loanId: string) {
    setBusyId(loanId);
    try {
      const res = await adminFulfillHoldAction(loanId);
      notify(res.message, res.ok ? "success" : "error");
      if (res.ok) router.refresh();
    } finally {
      setBusyId(null);
    }
  }

  return (
    <div className="space-y-6">
      {/* Create Loan Desk Form */}
      <section className="af-card p-5">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3.5">
          <div>
            <h2 className="font-heading text-base font-extrabold text-slate-900">
              Catat Peminjaman Baru
            </h2>
            <p className="text-xs text-slate-500">
              Transaksi memakai penguncian baris atomik agar stok eksemplar tidak pernah minus.
            </p>
          </div>
          <a
            href="/api/admin/circulation/export"
            className="af-btn-secondary py-2 text-xs"
          >
            <Download className="h-4 w-4" aria-hidden="true" />
            Ekspor Laporan CSV
          </a>
        </div>

        <form onSubmit={handleCreateLoan} className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-12">
          <div className="sm:col-span-4">
            <label htmlFor="circ-member" className="mb-1 block text-xs font-semibold text-slate-700">
              Kode Anggota
            </label>
            <input
              id="circ-member"
              type="text"
              required
              value={memberCode}
              onChange={(e) => setMemberCode(e.target.value)}
              placeholder="AF-2026-0003"
              className="af-input font-mono uppercase"
            />
          </div>
          <div className="sm:col-span-4">
            <label htmlFor="circ-cat" className="mb-1 block text-xs font-semibold text-slate-700">
              Kode Katalog Buku
            </label>
            <input
              id="circ-cat"
              type="text"
              required
              value={catalogCode}
              onChange={(e) => setCatalogCode(e.target.value)}
              placeholder="CAT-2026-0001"
              className="af-input font-mono uppercase"
            />
          </div>
          <div className="sm:col-span-2">
            <label htmlFor="circ-days" className="mb-1 block text-xs font-semibold text-slate-700">
              Durasi (Hari)
            </label>
            <input
              id="circ-days"
              type="number"
              min={1}
              max={30}
              required
              value={durationDays}
              onChange={(e) => setDurationDays(Number(e.target.value))}
              className="af-input font-mono"
            />
          </div>
          <div className="flex items-end sm:col-span-2">
            <button type="submit" disabled={creating} className="af-btn-primary w-full">
              <PlusCircle className="h-4 w-4" aria-hidden="true" />
              {creating ? "Proses..." : "Pinjamkan"}
            </button>
          </div>
        </form>
      </section>

      {/* Filter pills + Transactions table */}
      <div className="space-y-3">
        <div className="flex flex-wrap gap-2">
          {[
            { key: "ALL", label: `Semua (${loans.length})` },
            {
              key: "BORROWED",
              label: `Dipinjam (${loans.filter((l) => l.status === "BORROWED").length})`,
            },
            {
              key: "HOLD",
              label: `Antrean HOLD (${loans.filter((l) => l.status === "HOLD").length})`,
            },
            {
              key: "RETURNED",
              label: `Dikembalikan (${loans.filter((l) => l.status === "RETURNED").length})`,
            },
          ].map((tab) => (
            <button
              key={tab.key}
              type="button"
              onClick={() => setStatusFilter(tab.key)}
              className={`rounded-xl px-3.5 py-2 text-xs font-semibold transition-colors ${
                statusFilter === tab.key
                  ? "bg-brand-deep text-white"
                  : "border border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <div className="af-card overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs sm:text-sm">
              <thead className="bg-slate-50 text-slate-600">
                <tr>
                  <th className="px-4 py-3 font-semibold">Transaksi &amp; Anggota</th>
                  <th className="px-4 py-3 font-semibold">Koleksi Buku</th>
                  <th className="px-4 py-3 font-semibold">Jatuh Tempo</th>
                  <th className="px-4 py-3 font-semibold">Status &amp; Denda</th>
                  <th className="px-4 py-3 font-semibold text-right">Tindakan</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filtered.map((loan) => (
                  <tr key={loan.id} className="hover:bg-slate-50/70">
                    <td className="px-4 py-3">
                      <p className="font-mono text-xs font-bold text-slate-900">{loan.loanCode}</p>
                      <p className="text-xs text-slate-600">
                        {loan.memberName} ({loan.memberCode})
                      </p>
                    </td>
                    <td className="px-4 py-3">
                      <p className="font-semibold text-slate-900">{loan.bookTitle}</p>
                      <p className="font-mono text-[11px] text-slate-500">{loan.catalogCode}</p>
                    </td>
                    <td className="px-4 py-3 font-mono text-xs text-slate-700">
                      {formatDateId(loan.dueAt)}
                    </td>
                    <td className="px-4 py-3">
                      <span
                        className={`inline-flex rounded-full px-2.5 py-0.5 text-[11px] font-bold ${
                          loan.status === "RETURNED"
                            ? "bg-emerald-50 text-emerald-700"
                            : loan.status === "HOLD"
                              ? "bg-amber-50 text-amber-700"
                              : loan.estimatedFineNow > 0
                                ? "bg-rose-50 text-rose-700"
                                : "bg-brand-soft text-brand-deep"
                        }`}
                      >
                        {loan.status}
                      </span>
                      {loan.status === "RETURNED" && loan.fineAmount > 0 && (
                        <p className="mt-1 font-mono text-[11px] font-semibold text-slate-700">
                          {formatRupiah(loan.fineAmount)} ({loan.finePaid ? "Lunas" : "Belum Lunas"})
                        </p>
                      )}
                      {(loan.status === "BORROWED" || loan.status === "OVERDUE") &&
                        loan.estimatedFineNow > 0 && (
                          <p className="mt-1 font-mono text-[11px] font-bold text-rose-600">
                            Denda berjalan: {formatRupiah(loan.estimatedFineNow)}
                          </p>
                        )}
                    </td>
                    <td className="px-4 py-3 text-right">
                      <div className="inline-flex flex-wrap justify-end gap-1.5">
                        {(loan.status === "BORROWED" || loan.status === "OVERDUE") && (
                          <button
                            type="button"
                            disabled={busyId === loan.id}
                            onClick={() => handleReturn(loan.id)}
                            className="af-btn-primary py-1.5 px-3 text-xs"
                          >
                            <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                            Kembalikan
                          </button>
                        )}
                        {loan.status === "HOLD" && (
                          <button
                            type="button"
                            disabled={busyId === loan.id}
                            onClick={() => handleFulfillHold(loan.id)}
                            className="af-btn-primary py-1.5 px-3 text-xs"
                          >
                            <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                            Aktifkan Pinjam
                          </button>
                        )}
                        {loan.status === "RETURNED" && loan.fineAmount > 0 && !loan.finePaid && (
                          <button
                            type="button"
                            disabled={busyId === loan.id}
                            onClick={() => handlePayFine(loan.id)}
                            className="inline-flex items-center gap-1 rounded-xl bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-700"
                          >
                            <CreditCard className="h-3.5 w-3.5" aria-hidden="true" />
                            Tandai Lunas
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  );
}

