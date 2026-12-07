"use client";

import {
  Bookmark,
  BookOpen,
  Building2,
  CalendarClock,
  RefreshCw,
  Send,
  Trash2,
  XCircle,
} from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { toggleBookmarkAction } from "@/actions/catalog";
import { cancelOwnHoldAction, selfRenewLoanAction } from "@/actions/circulation";
import {
  cancelOwnReservationAction,
  createBookRequestAction,
  createRoomReservationAction,
  createSuggestionAction,
} from "@/actions/services";
import { ConfirmModal } from "@/components/ui/ConfirmModal";
import { useToast } from "@/components/ui/ToastProvider";
import { formatDateId, formatRupiah } from "@/lib/format";

export interface DashboardLoanItem {
  id: string;
  loanCode: string;
  bookId: string;
  bookTitle: string;
  catalogCode: string;
  callNumber: string;
  borrowedAt: string;
  dueAt: string;
  returnedAt: string | null;
  renewCount: number;
  status: "BORROWED" | "RETURNED" | "OVERDUE" | "HOLD";
  fineAmount: number;
  finePaid: boolean;
  isOverdueNow: boolean;
  estimatedFineNow: number;
  hasHoldQueue: boolean;
}

export interface DashboardBookmarkItem {
  bookId: string;
  title: string;
  author: string;
  callNumber: string;
  availableCopies: number;
  format: "PHYSICAL" | "EBOOK" | "HYBRID";
}

export interface DashboardReservationItem {
  id: string;
  reservationCode: string;
  roomName: string;
  reservationDate: string;
  startTime: string;
  endTime: string;
  purpose: string;
  status: "PENDING" | "APPROVED" | "REJECTED" | "CANCELLED";
}

export interface DashboardBookRequestItem {
  id: string;
  bookTitle: string;
  author: string;
  status: "PENDING" | "REVIEWED" | "APPROVED" | "REJECTED";
  createdAt: string;
}

export interface DashboardSuggestionItem {
  id: string;
  category: string;
  message: string;
  status: "NEW" | "READ" | "RESOLVED";
  createdAt: string;
}

interface MemberDashboardClientProps {
  userName: string;
  todayYmd: string;
  loans: DashboardLoanItem[];
  bookmarks: DashboardBookmarkItem[];
  reservations: DashboardReservationItem[];
  bookRequests: DashboardBookRequestItem[];
  suggestions: DashboardSuggestionItem[];
}

const ROOM_OPTIONS = [
  "Ruang Diskusi Kelompok A",
  "Ruang Diskusi Kelompok B",
  "Studio Riset & Seminar Lantai 2",
  "Pojok Kolaborasi Multimedia",
];

function statusBadgeClass(status: string) {
  switch (status) {
    case "BORROWED":
    case "APPROVED":
    case "RESOLVED":
    case "RETURNED":
      return "bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200";
    case "PENDING":
    case "HOLD":
    case "REVIEWED":
    case "READ":
    case "NEW":
      return "bg-amber-50 text-amber-700 ring-1 ring-amber-200";
    default:
      return "bg-rose-50 text-rose-700 ring-1 ring-rose-200";
  }
}

export function MemberDashboardClient({
  userName,
  todayYmd,
  loans,
  bookmarks,
  reservations,
  bookRequests,
  suggestions,
}: MemberDashboardClientProps) {
  const router = useRouter();
  const { notify } = useToast();

  const [busyId, setBusyId] = useState<string | null>(null);
  const [confirmState, setConfirmState] = useState<{
    open: boolean;
    title: string;
    description: string;
    onConfirm: () => Promise<void>;
  } | null>(null);
  const [confirmLoading, setConfirmLoading] = useState(false);

  // Self-service tab
  const [serviceTab, setServiceTab] = useState<"reservasi" | "usulan" | "saran">("reservasi");

  // Room reservation form
  const [roomName, setRoomName] = useState(ROOM_OPTIONS[0]);
  const [reservationDate, setReservationDate] = useState(todayYmd);
  const [startTime, setStartTime] = useState("10:00");
  const [endTime, setEndTime] = useState("12:00");
  const [purpose, setPurpose] = useState("");
  const [resSubmitting, setResSubmitting] = useState(false);

  // Book request form
  const [reqTitle, setReqTitle] = useState("");
  const [reqAuthor, setReqAuthor] = useState("");
  const [reqPublisher, setReqPublisher] = useState("");
  const [reqReason, setReqReason] = useState("");
  const [reqSubmitting, setReqSubmitting] = useState(false);

  // Suggestion form
  const [sugCategory, setSugCategory] = useState("Fasilitas Ruang Baca");
  const [sugMessage, setSugMessage] = useState("");
  const [sugSubmitting, setSugSubmitting] = useState(false);

  const activeLoans = loans.filter((l) => l.status === "BORROWED" || l.status === "OVERDUE");
  const holdLoans = loans.filter((l) => l.status === "HOLD");
  const historyLoans = loans.filter((l) => l.status === "RETURNED");

  async function handleRenew(loanId: string) {
    setBusyId(loanId);
    try {
      const res = await selfRenewLoanAction(loanId);
      notify(res.message, res.ok ? "success" : "error");
      if (res.ok) router.refresh();
    } catch {
      notify("Gagal memperpanjang masa pinjam.", "error");
    } finally {
      setBusyId(null);
    }
  }

  async function handleRemoveBookmark(bookId: string) {
    setBusyId(bookId);
    try {
      const res = await toggleBookmarkAction(bookId);
      notify(res.message, res.ok ? "success" : "error");
      if (res.ok) router.refresh();
    } catch {
      notify("Gagal menghapus bookmark.", "error");
    } finally {
      setBusyId(null);
    }
  }

  function askCancelHold(loan: DashboardLoanItem) {
    setConfirmState({
      open: true,
      title: "Batalkan Antrean HOLD",
      description: `Anda yakin ingin membatalkan antrean ${loan.loanCode} untuk buku "${loan.bookTitle}"?`,
      onConfirm: async () => {
        const res = await cancelOwnHoldAction(loan.id);
        notify(res.message, res.ok ? "success" : "error");
        if (res.ok) router.refresh();
      },
    });
  }

  function askCancelReservation(r: DashboardReservationItem) {
    setConfirmState({
      open: true,
      title: "Batalkan Reservasi Ruangan",
      description: `Batalkan reservasi ${r.reservationCode} (${r.roomName}, ${r.reservationDate} pukul ${r.startTime}-${r.endTime})?`,
      onConfirm: async () => {
        const res = await cancelOwnReservationAction(r.id);
        notify(res.message, res.ok ? "success" : "error");
        if (res.ok) router.refresh();
      },
    });
  }

  async function handleCreateReservation(e: React.FormEvent) {
    e.preventDefault();
    setResSubmitting(true);
    try {
      const res = await createRoomReservationAction({
        roomName,
        reservationDate,
        startTime,
        endTime,
        purpose,
      });
      notify(res.message, res.ok ? "success" : "error");
      if (res.ok) {
        setPurpose("");
        router.refresh();
      }
    } catch {
      notify("Gagal mengajukan reservasi ruangan.", "error");
    } finally {
      setResSubmitting(false);
    }
  }

  async function handleCreateRequest(e: React.FormEvent) {
    e.preventDefault();
    setReqSubmitting(true);
    try {
      const res = await createBookRequestAction({
        requesterName: userName,
        bookTitle: reqTitle,
        author: reqAuthor,
        publisher: reqPublisher,
        reason: reqReason,
      });
      notify(res.message, res.ok ? "success" : "error");
      if (res.ok) {
        setReqTitle("");
        setReqAuthor("");
        setReqPublisher("");
        setReqReason("");
        router.refresh();
      }
    } catch {
      notify("Gagal mengirim usulan buku.", "error");
    } finally {
      setReqSubmitting(false);
    }
  }

  async function handleCreateSuggestion(e: React.FormEvent) {
    e.preventDefault();
    setSugSubmitting(true);
    try {
      const res = await createSuggestionAction({
        senderName: userName,
        category: sugCategory,
        message: sugMessage,
      });
      notify(res.message, res.ok ? "success" : "error");
      if (res.ok) {
        setSugMessage("");
        router.refresh();
      }
    } catch {
      notify("Gagal mengirim saran.", "error");
    } finally {
      setSugSubmitting(false);
    }
  }

  return (
    <div className="space-y-8">
      {/* Active Loans & Fines */}
      <section id="pinjaman" className="af-card overflow-hidden">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 px-6 py-4">
          <div className="flex items-center gap-2">
            <BookOpen className="h-5 w-5 text-brand-deep" aria-hidden="true" />
            <div>
              <h2 className="font-heading text-lg font-extrabold text-slate-900">
                Pinjaman Aktif &amp; Status Denda
              </h2>
              <p className="text-xs text-slate-500">
                Perpanjangan mandiri berlaku 1 kali (+7 hari) sebelum jatuh tempo jika tanpa antrean HOLD.
              </p>
            </div>
          </div>
          <Link href="/catalog" className="text-xs font-bold text-brand-deep hover:underline">
            Cari Koleksi Lain &rarr;
          </Link>
        </div>

        {activeLoans.length === 0 ? (
          <div className="p-6 text-center text-sm text-slate-500">
            Anda tidak memiliki pinjaman buku fisik aktif saat ini.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs sm:text-sm">
              <thead className="bg-slate-50 text-slate-600">
                <tr>
                  <th className="px-5 py-3 font-semibold">Kode / Buku</th>
                  <th className="px-5 py-3 font-semibold">Jatuh Tempo</th>
                  <th className="px-5 py-3 font-semibold">Status &amp; Denda</th>
                  <th className="px-5 py-3 font-semibold text-right">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {activeLoans.map((loan) => {
                  const canRenew =
                    loan.status === "BORROWED" &&
                    loan.renewCount < 1 &&
                    !loan.isOverdueNow &&
                    !loan.hasHoldQueue;

                  return (
                    <tr key={loan.id} className="hover:bg-slate-50/60">
                      <td className="px-5 py-3.5">
                        <Link
                          href={`/catalog/${loan.bookId}`}
                          className="font-semibold text-slate-900 hover:text-brand-deep"
                        >
                          {loan.bookTitle}
                        </Link>
                        <div className="mt-0.5 flex flex-wrap gap-2 font-mono text-[11px] text-slate-500">
                          <span>{loan.loanCode}</span>
                          <span>&middot;</span>
                          <span>Rak {loan.callNumber}</span>
                        </div>
                      </td>
                      <td className="px-5 py-3.5 font-mono text-xs text-slate-700">
                        <div>{formatDateId(loan.dueAt)}</div>
                        <div className="text-[11px] text-slate-400">
                          Perpanjang: {loan.renewCount}/1
                        </div>
                      </td>
                      <td className="px-5 py-3.5">
                        <span
                          className={`inline-flex rounded-full px-2.5 py-0.5 text-[11px] font-bold ${
                            loan.isOverdueNow
                              ? "bg-rose-50 text-rose-700 ring-1 ring-rose-200"
                              : "bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200"
                          }`}
                        >
                          {loan.isOverdueNow ? "TERLAMBAT" : "DIPINJAM"}
                        </span>
                        {loan.estimatedFineNow > 0 && (
                          <p className="mt-1 font-mono text-xs font-bold text-rose-600">
                            Estimasi Denda: {formatRupiah(loan.estimatedFineNow)}
                          </p>
                        )}
                        {loan.hasHoldQueue && (
                          <p className="mt-1 text-[11px] text-amber-700">
                            Sedang diantre anggota lain
                          </p>
                        )}
                      </td>
                      <td className="px-5 py-3.5 text-right">
                        <button
                          type="button"
                          disabled={!canRenew || busyId === loan.id}
                          onClick={() => handleRenew(loan.id)}
                          className="af-btn-secondary py-1.5 px-3 text-xs"
                        >
                          <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
                          {busyId === loan.id ? "Memproses..." : "Perpanjang (+7 Hari)"}
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}

        {/* Recent Returned History */}
        {historyLoans.length > 0 && (
          <div className="border-t border-slate-100 bg-slate-50/50 px-6 py-4">
            <h3 className="font-heading text-xs font-bold uppercase tracking-wider text-slate-500">
              Riwayat Pengembalian Terbaru
            </h3>
            <div className="mt-2.5 space-y-2">
              {historyLoans.slice(0, 5).map((h) => (
                <div
                  key={h.id}
                  className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-xs"
                >
                  <div>
                    <span className="font-semibold text-slate-800">{h.bookTitle}</span>
                    <span className="ml-2 font-mono text-[11px] text-slate-400">{h.loanCode}</span>
                  </div>
                  <div className="flex items-center gap-3 font-mono text-[11px]">
                    <span className="text-slate-500">
                      Kembali: {h.returnedAt ? formatDateId(h.returnedAt) : "-"}
                    </span>
                    {h.fineAmount > 0 && (
                      <span
                        className={`rounded-full px-2 py-0.5 font-bold ${
                          h.finePaid
                            ? "bg-emerald-50 text-emerald-700"
                            : "bg-rose-50 text-rose-700"
                        }`}
                      >
                        Denda {formatRupiah(h.fineAmount)} ({h.finePaid ? "Lunas" : "Belum Lunas"})
                      </span>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
      </section>

      {/* Bookmarks & Hold Queue Split */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        {/* Bookmarks */}
        <section className="af-card p-5 sm:p-6">
          <div className="flex items-center gap-2 border-b border-slate-100 pb-3">
            <Bookmark className="h-5 w-5 text-brand-deep" aria-hidden="true" />
            <h2 className="font-heading text-base font-extrabold text-slate-900">
              Daftar Bookmark ({bookmarks.length})
            </h2>
          </div>

          {bookmarks.length === 0 ? (
            <p className="mt-4 text-xs text-slate-500">
              Belum ada koleksi yang disimpan. Buka halaman detail buku untuk menandai bookmark.
            </p>
          ) : (
            <ul className="mt-3 divide-y divide-slate-100">
              {bookmarks.map((bm) => (
                <li key={bm.bookId} className="flex items-center justify-between gap-3 py-3">
                  <div className="min-w-0">
                    <Link
                      href={`/catalog/${bm.bookId}`}
                      className="block truncate text-sm font-semibold text-slate-900 hover:text-brand-deep"
                    >
                      {bm.title}
                    </Link>
                    <p className="text-xs text-slate-500">
                      {bm.author} &middot; <span className="font-mono">{bm.callNumber}</span>
                    </p>
                  </div>
                  <button
                    type="button"
                    disabled={busyId === bm.bookId}
                    onClick={() => handleRemoveBookmark(bm.bookId)}
                    aria-label={`Hapus bookmark ${bm.title}`}
                    className="rounded-lg p-2 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                  >
                    <Trash2 className="h-4 w-4" aria-hidden="true" />
                  </button>
                </li>
              ))}
            </ul>
          )}
        </section>

        {/* Hold Queue */}
        <section className="af-card p-5 sm:p-6">
          <div className="flex items-center gap-2 border-b border-slate-100 pb-3">
            <CalendarClock className="h-5 w-5 text-brand-deep" aria-hidden="true" />
            <h2 className="font-heading text-base font-extrabold text-slate-900">
              Antrean Buku / HOLD ({holdLoans.length})
            </h2>
          </div>

          {holdLoans.length === 0 ? (
            <p className="mt-4 text-xs text-slate-500">
              Anda tidak sedang berada dalam antrean peminjaman buku.
            </p>
          ) : (
            <ul className="mt-3 divide-y divide-slate-100">
              {holdLoans.map((h) => (
                <li key={h.id} className="flex items-center justify-between gap-3 py-3">
                  <div className="min-w-0">
                    <Link
                      href={`/catalog/${h.bookId}`}
                      className="block truncate text-sm font-semibold text-slate-900 hover:text-brand-deep"
                    >
                      {h.bookTitle}
                    </Link>
                    <p className="font-mono text-[11px] text-slate-500">
                      {h.loanCode} &middot; Diajukan {formatDateId(h.borrowedAt)}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => askCancelHold(h)}
                    className="inline-flex items-center gap-1 rounded-lg border border-rose-200 bg-rose-50 px-2.5 py-1.5 text-xs font-semibold text-rose-700 hover:bg-rose-100"
                  >
                    <XCircle className="h-3.5 w-3.5" aria-hidden="true" />
                    Batalkan
                  </button>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>

      {/* Self-Service Hub: Room Reservation, Book Requests, Suggestions */}
      <section id="reservasi" className="af-card overflow-hidden">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 bg-slate-50/70 px-6 py-4">
          <div className="flex items-center gap-2">
            <Building2 className="h-5 w-5 text-brand-deep" aria-hidden="true" />
            <h2 className="font-heading text-lg font-extrabold text-slate-900">
              Layanan Mandiri &amp; Pelacakan Status
            </h2>
          </div>
          <div className="inline-flex rounded-xl border border-slate-200 bg-white p-1">
            {[
              { key: "reservasi" as const, label: `Reservasi (${reservations.length})` },
              { key: "usulan" as const, label: `Usulan Buku (${bookRequests.length})` },
              { key: "saran" as const, label: `Kotak Saran (${suggestions.length})` },
            ].map((tab) => (
              <button
                key={tab.key}
                type="button"
                onClick={() => setServiceTab(tab.key)}
                className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors ${
                  serviceTab === tab.key
                    ? "bg-brand-deep text-white"
                    : "text-slate-600 hover:text-slate-900"
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>

        <div className="p-6">
          {serviceTab === "reservasi" && (
            <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
              <form onSubmit={handleCreateReservation} className="space-y-3.5 lg:col-span-5">
                <h3 className="font-heading text-sm font-bold text-slate-900">
                  Ajukan Reservasi Ruang Diskusi
                </h3>
                <div>
                  <label htmlFor="res-room" className="mb-1 block text-xs font-semibold text-slate-700">
                    Pilih Ruangan
                  </label>
                  <select
                    id="res-room"
                    value={roomName}
                    onChange={(e) => setRoomName(e.target.value)}
                    className="af-input"
                  >
                    {ROOM_OPTIONS.map((room) => (
                      <option key={room} value={room}>
                        {room}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label htmlFor="res-date" className="mb-1 block text-xs font-semibold text-slate-700">
                    Tanggal Penggunaan
                  </label>
                  <input
                    id="res-date"
                    type="date"
                    required
                    min={todayYmd}
                    value={reservationDate}
                    onChange={(e) => setReservationDate(e.target.value)}
                    className="af-input"
                  />
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label htmlFor="res-start" className="mb-1 block text-xs font-semibold text-slate-700">
                      Jam Mulai (WIB)
                    </label>
                    <input
                      id="res-start"
                      type="time"
                      required
                      value={startTime}
                      onChange={(e) => setStartTime(e.target.value)}
                      className="af-input"
                    />
                  </div>
                  <div>
                    <label htmlFor="res-end" className="mb-1 block text-xs font-semibold text-slate-700">
                      Jam Selesai (WIB)
                    </label>
                    <input
                      id="res-end"
                      type="time"
                      required
                      value={endTime}
                      onChange={(e) => setEndTime(e.target.value)}
                      className="af-input"
                    />
                  </div>
                </div>

                <div>
                  <label htmlFor="res-purpose" className="mb-1 block text-xs font-semibold text-slate-700">
                    Keperluan Diskusi
                  </label>
                  <textarea
                    id="res-purpose"
                    rows={3}
                    required
                    minLength={10}
                    value={purpose}
                    onChange={(e) => setPurpose(e.target.value)}
                    placeholder="Contoh: Diskusi penyusunan proposal penelitian kelompok 4..."
                    className="af-input"
                  />
                </div>

                <button type="submit" disabled={resSubmitting} className="af-btn-primary w-full">
                  <Send className="h-4 w-4" aria-hidden="true" />
                  {resSubmitting ? "Memeriksa Slot..." : "Ajukan Reservasi"}
                </button>
              </form>

              <div className="space-y-3 lg:col-span-7">
                <h3 className="font-heading text-sm font-bold text-slate-900">
                  Riwayat Reservasi Anda
                </h3>
                {reservations.length === 0 ? (
                  <p className="text-xs text-slate-500">Belum ada riwayat reservasi ruangan.</p>
                ) : (
                  <div className="space-y-2.5">
                    {reservations.map((r) => (
                      <div
                        key={r.id}
                        className="rounded-xl border border-slate-200 bg-canvas/60 p-4"
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div>
                            <p className="font-heading text-sm font-bold text-slate-900">
                              {r.roomName}
                            </p>
                            <p className="font-mono text-xs text-slate-500">
                              {r.reservationCode} &middot; {r.reservationDate} ({r.startTime} -{" "}
                              {r.endTime} WIB)
                            </p>
                          </div>
                          <span
                            className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold ${statusBadgeClass(r.status)}`}
                          >
                            {r.status}
                          </span>
                        </div>
                        <p className="mt-2 text-xs text-slate-600">{r.purpose}</p>
                        {(r.status === "PENDING" || r.status === "APPROVED") && (
                          <div className="mt-3 flex justify-end">
                            <button
                              type="button"
                              onClick={() => askCancelReservation(r)}
                              className="text-xs font-semibold text-rose-600 hover:underline"
                            >
                              Batalkan Reservasi
                            </button>
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}

          {serviceTab === "usulan" && (
            <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
              <form onSubmit={handleCreateRequest} className="space-y-3.5 lg:col-span-5">
                <h3 className="font-heading text-sm font-bold text-slate-900">
                  Usulkan Pengadaan Buku Baru
                </h3>
                <input
                  type="text"
                  required
                  value={reqTitle}
                  onChange={(e) => setReqTitle(e.target.value)}
                  placeholder="Judul buku yang diusulkan"
                  className="af-input"
                />
                <div className="grid grid-cols-2 gap-3">
                  <input
                    type="text"
                    required
                    value={reqAuthor}
                    onChange={(e) => setReqAuthor(e.target.value)}
                    placeholder="Penulis"
                    className="af-input"
                  />
                  <input
                    type="text"
                    value={reqPublisher}
                    onChange={(e) => setReqPublisher(e.target.value)}
                    placeholder="Penerbit (opsional)"
                    className="af-input"
                  />
                </div>
                <textarea
                  rows={3}
                  required
                  minLength={10}
                  value={reqReason}
                  onChange={(e) => setReqReason(e.target.value)}
                  placeholder="Alasan pengadaan koleksi..."
                  className="af-input"
                />
                <button type="submit" disabled={reqSubmitting} className="af-btn-primary w-full">
                  {reqSubmitting ? "Mengirim..." : "Kirim Usulan"}
                </button>
              </form>

              <div className="space-y-2.5 lg:col-span-7">
                <h3 className="font-heading text-sm font-bold text-slate-900">
                  Status Usulan Anda
                </h3>
                {bookRequests.length === 0 ? (
                  <p className="text-xs text-slate-500">Belum ada usulan bahan pustaka.</p>
                ) : (
                  bookRequests.map((req) => (
                    <div
                      key={req.id}
                      className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-200 bg-canvas/60 p-3.5"
                    >
                      <div>
                        <p className="text-sm font-bold text-slate-900">{req.bookTitle}</p>
                        <p className="text-xs text-slate-500">
                          {req.author} &middot; {formatDateId(req.createdAt)}
                        </p>
                      </div>
                      <span
                        className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold ${statusBadgeClass(req.status)}`}
                      >
                        {req.status}
                      </span>
                    </div>
                  ))
                )}
              </div>
            </div>
          )}

          {serviceTab === "saran" && (
            <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
              <form onSubmit={handleCreateSuggestion} className="space-y-3.5 lg:col-span-5">
                <h3 className="font-heading text-sm font-bold text-slate-900">
                  Kirim Saran Layanan
                </h3>
                <select
                  value={sugCategory}
                  onChange={(e) => setSugCategory(e.target.value)}
                  className="af-input"
                >
                  <option value="Fasilitas Ruang Baca">Fasilitas Ruang Baca</option>
                  <option value="Layanan Sirkulasi">Layanan Sirkulasi</option>
                  <option value="Koleksi Digital & Katalog">Koleksi Digital &amp; Katalog</option>
                  <option value="Jam Operasional">Jam Operasional</option>
                </select>
                <textarea
                  rows={4}
                  required
                  minLength={10}
                  value={sugMessage}
                  onChange={(e) => setSugMessage(e.target.value)}
                  placeholder="Tuliskan masukan Anda..."
                  className="af-input"
                />
                <button type="submit" disabled={sugSubmitting} className="af-btn-primary w-full">
                  {sugSubmitting ? "Mengirim..." : "Kirim Saran"}
                </button>
              </form>

              <div className="space-y-2.5 lg:col-span-7">
                <h3 className="font-heading text-sm font-bold text-slate-900">
                  Riwayat Masukan Anda
                </h3>
                {suggestions.length === 0 ? (
                  <p className="text-xs text-slate-500">Belum ada saran yang dikirim.</p>
                ) : (
                  suggestions.map((s) => (
                    <div
                      key={s.id}
                      className="rounded-xl border border-slate-200 bg-canvas/60 p-3.5"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-bold text-brand-deep">{s.category}</span>
                        <span
                          className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold ${statusBadgeClass(s.status)}`}
                        >
                          {s.status}
                        </span>
                      </div>
                      <p className="mt-1.5 text-xs text-slate-700">{s.message}</p>
                      <p className="mt-1 font-mono text-[11px] text-slate-400">
                        {formatDateId(s.createdAt)}
                      </p>
                    </div>
                  ))
                )}
              </div>
            </div>
          )}
        </div>
      </section>

      <ConfirmModal
        open={Boolean(confirmState?.open)}
        title={confirmState?.title ?? "Konfirmasi"}
        description={confirmState?.description ?? ""}
        variant="danger"
        loading={confirmLoading}
        onCancel={() => setConfirmState(null)}
        onConfirm={async () => {
          if (!confirmState) return;
          setConfirmLoading(true);
          try {
            await confirmState.onConfirm();
            setConfirmState(null);
          } finally {
            setConfirmLoading(false);
          }
        }}
      />
    </div>
  );
}

