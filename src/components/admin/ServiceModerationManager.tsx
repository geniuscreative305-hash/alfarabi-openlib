"use client";

import { Check, X } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import {
  adminModerateBookRequestAction,
  adminModerateReservationAction,
  adminModerateSuggestionAction,
} from "@/actions/services";
import { useToast } from "@/components/ui/ToastProvider";
import { formatDateId } from "@/lib/format";

interface ReservationRow {
  id: string;
  reservationCode: string;
  memberName: string;
  memberCode: string;
  roomName: string;
  reservationDate: string;
  startTime: string;
  endTime: string;
  purpose: string;
  status: "PENDING" | "APPROVED" | "REJECTED" | "CANCELLED";
}

interface BookRequestRow {
  id: string;
  requesterName: string;
  bookTitle: string;
  author: string;
  publisher: string;
  reason: string;
  status: "PENDING" | "REVIEWED" | "APPROVED" | "REJECTED";
  createdAt: string;
}

interface SuggestionRow {
  id: string;
  senderName: string;
  category: string;
  message: string;
  status: "NEW" | "READ" | "RESOLVED";
  createdAt: string;
}

export function ServiceModerationManager({
  reservations,
  bookRequests,
  suggestions,
}: {
  reservations: ReservationRow[];
  bookRequests: BookRequestRow[];
  suggestions: SuggestionRow[];
}) {
  const router = useRouter();
  const { notify } = useToast();
  const [tab, setTab] = useState<"reservations" | "requests" | "suggestions">("reservations");
  const [busyId, setBusyId] = useState<string | null>(null);

  async function moderateReservation(id: string, status: "APPROVED" | "REJECTED") {
    setBusyId(id);
    try {
      const res = await adminModerateReservationAction(id, status);
      notify(res.message, res.ok ? "success" : "error");
      if (res.ok) router.refresh();
    } finally {
      setBusyId(null);
    }
  }

  async function moderateRequest(
    id: string,
    status: "PENDING" | "REVIEWED" | "APPROVED" | "REJECTED"
  ) {
    setBusyId(id);
    try {
      const res = await adminModerateBookRequestAction(id, status);
      notify(res.message, res.ok ? "success" : "error");
      if (res.ok) router.refresh();
    } finally {
      setBusyId(null);
    }
  }

  async function moderateSuggestion(id: string, status: "NEW" | "READ" | "RESOLVED") {
    setBusyId(id);
    try {
      const res = await adminModerateSuggestionAction(id, status);
      notify(res.message, res.ok ? "success" : "error");
      if (res.ok) router.refresh();
    } finally {
      setBusyId(null);
    }
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap gap-2">
        {[
          { key: "reservations" as const, label: `Reservasi Ruangan (${reservations.length})` },
          { key: "requests" as const, label: `Usulan Buku (${bookRequests.length})` },
          { key: "suggestions" as const, label: `Kotak Saran (${suggestions.length})` },
        ].map((t) => (
          <button
            key={t.key}
            type="button"
            onClick={() => setTab(t.key)}
            className={`rounded-xl px-4 py-2 text-xs font-semibold transition-colors ${
              tab === t.key
                ? "bg-brand-deep text-white"
                : "border border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {tab === "reservations" && (
        <div className="af-card overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs sm:text-sm">
              <thead className="bg-slate-50 text-slate-600">
                <tr>
                  <th className="px-4 py-3 font-semibold">Kode &amp; Pemohon</th>
                  <th className="px-4 py-3 font-semibold">Ruangan &amp; Jadwal</th>
                  <th className="px-4 py-3 font-semibold">Keperluan</th>
                  <th className="px-4 py-3 font-semibold">Status</th>
                  <th className="px-4 py-3 font-semibold text-right">Moderasi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {reservations.map((r) => (
                  <tr key={r.id} className="hover:bg-slate-50/70">
                    <td className="px-4 py-3">
                      <p className="font-mono text-xs font-bold text-slate-900">
                        {r.reservationCode}
                      </p>
                      <p className="text-xs text-slate-500">
                        {r.memberName} ({r.memberCode})
                      </p>
                    </td>
                    <td className="px-4 py-3">
                      <p className="font-semibold text-slate-900">{r.roomName}</p>
                      <p className="font-mono text-xs text-slate-500">
                        {r.reservationDate} &middot; {r.startTime}-{r.endTime} WIB
                      </p>
                    </td>
                    <td className="px-4 py-3 max-w-xs text-xs text-slate-600">{r.purpose}</td>
                    <td className="px-4 py-3">
                      <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-[11px] font-bold text-slate-800">
                        {r.status}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-right">
                      {r.status === "PENDING" ? (
                        <div className="inline-flex gap-1.5">
                          <button
                            type="button"
                            disabled={busyId === r.id}
                            onClick={() => moderateReservation(r.id, "APPROVED")}
                            className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 px-2.5 py-1.5 text-xs font-semibold text-white hover:bg-emerald-700"
                          >
                            <Check className="h-3.5 w-3.5" aria-hidden="true" />
                            Setujui
                          </button>
                          <button
                            type="button"
                            disabled={busyId === r.id}
                            onClick={() => moderateReservation(r.id, "REJECTED")}
                            className="inline-flex items-center gap-1 rounded-lg bg-rose-600 px-2.5 py-1.5 text-xs font-semibold text-white hover:bg-rose-700"
                          >
                            <X className="h-3.5 w-3.5" aria-hidden="true" />
                            Tolak
                          </button>
                        </div>
                      ) : (
                        <span className="text-xs text-slate-400">Selesai</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {tab === "requests" && (
        <div className="space-y-3">
          {bookRequests.map((req) => (
            <div
              key={req.id}
              className="af-card flex flex-col justify-between gap-3 p-4 sm:flex-row sm:items-center"
            >
              <div>
                <p className="font-heading text-sm font-bold text-slate-900">{req.bookTitle}</p>
                <p className="text-xs text-slate-600">
                  Penulis: {req.author} {req.publisher ? `(${req.publisher})` : ""} &middot; Pengusul:{" "}
                  {req.requesterName} &middot; {formatDateId(req.createdAt)}
                </p>
                <p className="mt-1.5 text-xs text-slate-600">{req.reason}</p>
              </div>
              <div className="shrink-0">
                <select
                  aria-label={`Ubah status usulan ${req.bookTitle}`}
                  disabled={busyId === req.id}
                  value={req.status}
                  onChange={(e) =>
                    moderateRequest(
                      req.id,
                      e.target.value as "PENDING" | "REVIEWED" | "APPROVED" | "REJECTED"
                    )
                  }
                  className="af-input py-1.5 text-xs font-semibold"
                >
                  <option value="PENDING">PENDING</option>
                  <option value="REVIEWED">REVIEWED</option>
                  <option value="APPROVED">APPROVED</option>
                  <option value="REJECTED">REJECTED</option>
                </select>
              </div>
            </div>
          ))}
        </div>
      )}

      {tab === "suggestions" && (
        <div className="space-y-3">
          {suggestions.map((s) => (
            <div
              key={s.id}
              className="af-card flex flex-col justify-between gap-3 p-4 sm:flex-row sm:items-center"
            >
              <div>
                <div className="flex items-center gap-2">
                  <span className="rounded-md bg-brand-soft px-2 py-0.5 text-[11px] font-bold text-brand-deep">
                    {s.category}
                  </span>
                  <span className="text-xs font-semibold text-slate-700">{s.senderName}</span>
                  <span className="font-mono text-[11px] text-slate-400">
                    {formatDateId(s.createdAt)}
                  </span>
                </div>
                <p className="mt-2 text-xs leading-relaxed text-slate-700">{s.message}</p>
              </div>
              <div className="shrink-0">
                <select
                  aria-label="Ubah status saran"
                  disabled={busyId === s.id}
                  value={s.status}
                  onChange={(e) =>
                    moderateSuggestion(s.id, e.target.value as "NEW" | "READ" | "RESOLVED")
                  }
                  className="af-input py-1.5 text-xs font-semibold"
                >
                  <option value="NEW">NEW</option>
                  <option value="READ">READ</option>
                  <option value="RESOLVED">RESOLVED</option>
                </select>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

