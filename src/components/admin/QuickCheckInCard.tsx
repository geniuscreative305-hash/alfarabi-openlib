"use client";

import { QrCode, UserCheck } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { adminCheckInVisitorAction } from "@/actions/services";
import { useToast } from "@/components/ui/ToastProvider";

const ZONES = [
  "Ruang Baca Utama",
  "Ruang Referensi & Jurnal",
  "Ruang Diskusi Kelompok",
  "Koleksi Langka & Naskah",
  "Pojok Digital & Multimedia",
];

export function QuickCheckInCard() {
  const router = useRouter();
  const { notify } = useToast();
  const [memberCode, setMemberCode] = useState("");
  const [zoneName, setZoneName] = useState(ZONES[0]);
  const [loading, setLoading] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    try {
      const res = await adminCheckInVisitorAction({ memberCode, zoneName });
      notify(res.message, res.ok ? "success" : "error");
      if (res.ok) {
        setMemberCode("");
        router.refresh();
      }
    } catch {
      notify("Gagal mencatat check-in pengunjung.", "error");
    } finally {
      setLoading(false);
    }
  }

  return (
    <section className="af-card p-5 sm:p-6">
      <div className="flex items-center gap-2.5 border-b border-slate-100 pb-3.5">
        <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-brand-soft text-brand-deep">
          <QrCode className="h-5 w-5" aria-hidden="true" />
        </span>
        <div>
          <h2 className="font-heading text-base font-extrabold text-slate-900">
            Check-In Pengunjung Fisik Cepat
          </h2>
          <p className="text-xs text-slate-500">
            Pindai atau masukkan kode anggota (AF-YYYY-XXXX) untuk memperbarui statistik harian.
          </p>
        </div>
      </div>

      <form onSubmit={handleSubmit} className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-12">
        <div className="sm:col-span-5">
          <label htmlFor="checkin-code" className="mb-1 block text-xs font-semibold text-slate-700">
            Kode Anggota / Tamu
          </label>
          <input
            id="checkin-code"
            type="text"
            required
            value={memberCode}
            onChange={(e) => setMemberCode(e.target.value)}
            placeholder="AF-2026-0003"
            className="af-input font-mono uppercase"
          />
        </div>
        <div className="sm:col-span-4">
          <label htmlFor="checkin-zone" className="mb-1 block text-xs font-semibold text-slate-700">
            Zona Kunjungan
          </label>
          <select
            id="checkin-zone"
            value={zoneName}
            onChange={(e) => setZoneName(e.target.value)}
            className="af-input"
          >
            {ZONES.map((z) => (
              <option key={z} value={z}>
                {z}
              </option>
            ))}
          </select>
        </div>
        <div className="flex items-end sm:col-span-3">
          <button type="submit" disabled={loading} className="af-btn-primary w-full">
            <UserCheck className="h-4 w-4" aria-hidden="true" />
            {loading ? "Mencatat..." : "Catat Masuk"}
          </button>
        </div>
      </form>
    </section>
  );
}

