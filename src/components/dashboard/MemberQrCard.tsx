"use client";

import { BookOpen, Download, KeyRound, QrCode } from "lucide-react";
import QRCode from "qrcode";
import { useEffect, useState } from "react";
import { ChangePasswordModal } from "@/components/dashboard/ChangePasswordModal";

interface MemberQrCardProps {
  fullName: string;
  memberCode: string;
  nim?: string | null;
  prodi?: string | null;
  semester?: string | null;
  email: string;
  role: string;
}

export function MemberQrCard({
  fullName,
  memberCode,
  nim,
  prodi,
  semester,
  email,
  role,
}: MemberQrCardProps) {
  const [qrDataUrl, setQrDataUrl] = useState<string | null>(null);
  const [passModalOpen, setPassModalOpen] = useState(false);

  useEffect(() => {
    let active = true;
    QRCode.toDataURL(memberCode, {
      width: 220,
      margin: 1,
      color: {
        dark: "#0F172A",
        light: "#FFFFFF",
      },
    })
      .then((url) => {
        if (active) setQrDataUrl(url);
      })
      .catch(() => {
        if (active) setQrDataUrl(null);
      });
    return () => {
      active = false;
    };
  }, [memberCode]);

  function handleDownloadQr() {
    if (!qrDataUrl) return;
    const link = document.createElement("a");
    link.href = qrDataUrl;
    link.download = `kartu-qr-${memberCode}.png`;
    link.click();
  }

  return (
    <>
      <section
        id="kartu-qr"
        aria-labelledby="member-qr-heading"
        className="overflow-hidden rounded-2xl border border-brand-deep/20 bg-white shadow-card"
      >
        <div className="flex items-center justify-between bg-brand-deep px-5 py-4 text-white">
          <div className="flex items-center gap-2.5">
            <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-white text-brand-deep">
              <BookOpen className="h-4 w-4" aria-hidden="true" />
            </span>
            <div>
              <p className="font-heading text-sm font-extrabold text-white">
                Al Farabi Open Library
              </p>
              <p className="text-[11px] text-blue-100">Kartu Anggota Digital</p>
            </div>
          </div>
          <span className="rounded-full bg-white/15 px-2.5 py-0.5 font-mono text-[11px] font-semibold text-white">
            {role}
          </span>
        </div>

        <div className="flex flex-col items-center gap-4 p-4 sm:flex-row sm:items-center sm:gap-5 sm:p-5">
          <div className="flex h-32 w-32 shrink-0 items-center justify-center rounded-xl border border-slate-200 bg-white p-2 sm:h-36 sm:w-36">
            {qrDataUrl ? (
              <img
                src={qrDataUrl}
                alt={`Kode QR keanggotaan ${memberCode}`}
                className="h-full w-full object-contain"
              />
            ) : (
              <div className="flex flex-col items-center gap-1 text-slate-400">
                <QrCode className="h-8 w-8" aria-hidden="true" />
                <span className="text-[11px]">Memuat QR...</span>
              </div>
            )}
          </div>

          <div className="flex-1 text-center sm:text-left">
            <h2 id="member-qr-heading" className="font-heading text-lg font-extrabold text-slate-900">
              {fullName}
            </h2>
            {!nim && <p className="mt-0.5 text-xs text-slate-500">{email}</p>}

            <div className="mt-2.5 flex flex-wrap items-center justify-center gap-2 sm:justify-start">
              <div className="inline-flex items-center gap-2 rounded-xl bg-brand-soft px-3 py-1.5">
                <span className="text-[11px] font-semibold text-slate-600">
                  {nim ? "NIM" : "Kode"}
                </span>
                <span className="font-mono text-sm font-extrabold text-brand-deep">
                  {nim ?? memberCode}
                </span>
              </div>
              {prodi && (
                <span className="rounded-xl border border-slate-200 bg-canvas px-2.5 py-1.5 text-xs font-semibold text-slate-700">
                  {prodi}
                </span>
              )}
              {semester && (
                <span className="rounded-xl border border-slate-200 bg-canvas px-2.5 py-1.5 font-mono text-xs font-semibold text-slate-700">
                  {semester}
                </span>
              )}
            </div>

            <p className="mt-3 text-xs leading-relaxed text-slate-500">
              Tunjukkan kode QR ini di meja check-in ruang baca atau saat transaksi peminjaman buku.
            </p>
            <div className="mt-3 grid grid-cols-2 gap-2 sm:flex sm:flex-wrap sm:justify-start">
              <button
                type="button"
                disabled={!qrDataUrl}
                onClick={handleDownloadQr}
                className="af-btn-secondary px-3 py-2 text-xs"
              >
                <Download className="h-3.5 w-3.5" aria-hidden="true" />
                Unduh QR
              </button>
              <button
                type="button"
                onClick={() => setPassModalOpen(true)}
                className="af-btn-secondary px-3 py-2 text-xs"
              >
                <KeyRound className="h-3.5 w-3.5" aria-hidden="true" />
                Ubah Sandi
              </button>
            </div>
          </div>
        </div>
      </section>

      <ChangePasswordModal
        open={passModalOpen}
        forced={false}
        onClose={() => setPassModalOpen(false)}
      />
    </>
  );
}
