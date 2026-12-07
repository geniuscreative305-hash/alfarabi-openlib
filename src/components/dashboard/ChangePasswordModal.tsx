"use client";

import { Eye, EyeOff, KeyRound, Lock, LogOut, ShieldAlert, X } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { changePasswordAction, logoutAction } from "@/actions/auth";
import { useToast } from "@/components/ui/ToastProvider";

interface ChangePasswordModalProps {
  open: boolean;
  forced?: boolean;
  onClose?: () => void;
}

export function ChangePasswordModal({
  open,
  forced = false,
  onClose,
}: ChangePasswordModalProps) {
  const router = useRouter();
  const { notify } = useToast();

  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPass, setShowPass] = useState(false);
  const [loading, setLoading] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string[]>>({});

  useEffect(() => {
    if (!open || forced) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape" && !loading) onClose?.();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open, forced, loading, onClose]);

  if (!open) return null;

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setErrorMessage(null);
    setFieldErrors({});

    try {
      const res = await changePasswordAction({
        currentPassword,
        newPassword,
        confirmPassword,
      });

      if (!res.ok) {
        setErrorMessage(res.message);
        if (res.fieldErrors) setFieldErrors(res.fieldErrors);
        return;
      }

      notify(res.message, "success");
      setCurrentPassword("");
      setNewPassword("");
      setConfirmPassword("");
      onClose?.();
      router.refresh();
    } catch {
      setErrorMessage("Terjadi kendala koneksi saat memperbarui kata sandi.");
    } finally {
      setLoading(false);
    }
  }

  async function handleLogout() {
    setLoggingOut(true);
    try {
      const res = await logoutAction();
      notify(res.message, "info");
      router.push("/");
      router.refresh();
    } finally {
      setLoggingOut(false);
    }
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="change-password-heading"
      className="fixed inset-0 z-[85] flex items-end justify-center bg-slate-950/65 p-0 backdrop-blur-[1px] sm:items-center sm:p-4"
    >
      <div className="flex max-h-[88dvh] w-full max-w-md flex-col overflow-hidden rounded-t-2xl border border-slate-200 bg-white shadow-2xl sm:rounded-2xl">
        <div className="flex items-center justify-between bg-brand-deep px-6 py-4 text-white">
          <div className="flex items-center gap-2.5">
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-white/15">
              <KeyRound className="h-5 w-5 text-white" aria-hidden="true" />
            </span>
            <div>
              <h2
                id="change-password-heading"
                className="font-heading text-base font-bold text-white"
              >
                {forced ? "Wajib Ganti Kata Sandi Bawaan" : "Ubah Kata Sandi Akun"}
              </h2>
              <p className="text-xs text-blue-100">Keamanan Akun Al Farabi Open Library</p>
            </div>
          </div>
          {!forced && onClose && (
            <button
              type="button"
              disabled={loading}
              onClick={onClose}
              aria-label="Tutup jendela ubah kata sandi"
              className="rounded-lg p-1.5 text-white/80 hover:bg-white/15 hover:text-white"
            >
              <X className="h-5 w-5" aria-hidden="true" />
            </button>
          )}
        </div>

        <div className="flex-1 space-y-4 overflow-y-auto overscroll-contain p-5 pb-[calc(1.5rem+env(safe-area-inset-bottom))] sm:p-6">
          {forced && (
            <div className="flex items-start gap-2.5 rounded-xl border border-amber-200 bg-amber-50 p-3.5 text-xs leading-relaxed text-amber-900">
              <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" aria-hidden="true" />
              <p>
                Akun Anda masih memakai kata sandi bawaan (<span className="font-mono font-bold">12345678</span>).
                Buat kata sandi pribadi baru agar akun peminjaman Anda aman sebelum melanjutkan.
              </p>
            </div>
          )}

          {errorMessage && (
            <div
              role="alert"
              className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-semibold text-rose-700"
            >
              {errorMessage}
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-3.5">
            <div>
              <label
                htmlFor="cp-current"
                className="mb-1 block text-xs font-semibold text-slate-700"
              >
                Kata Sandi Saat Ini
              </label>
              <div className="relative">
                <Lock
                  className="pointer-events-none absolute left-3.5 top-3 h-4 w-4 text-slate-400"
                  aria-hidden="true"
                />
                <input
                  id="cp-current"
                  type={showPass ? "text" : "password"}
                  autoComplete="current-password"
                  required
                  value={currentPassword}
                  onChange={(e) => setCurrentPassword(e.target.value)}
                  placeholder={forced ? "Masukkan 12345678" : "Masukkan kata sandi saat ini"}
                  className="af-input pl-10 pr-10"
                />
                <button
                  type="button"
                  onClick={() => setShowPass((v) => !v)}
                  aria-label={showPass ? "Sembunyikan sandi" : "Tampilkan sandi"}
                  className="absolute right-2.5 top-2 rounded-lg p-1 text-slate-400 hover:text-slate-600"
                >
                  {showPass ? (
                    <EyeOff className="h-4 w-4" aria-hidden="true" />
                  ) : (
                    <Eye className="h-4 w-4" aria-hidden="true" />
                  )}
                </button>
              </div>
              {fieldErrors.currentPassword?.[0] && (
                <p className="mt-1 text-xs text-rose-600">{fieldErrors.currentPassword[0]}</p>
              )}
            </div>

            <div>
              <label htmlFor="cp-new" className="mb-1 block text-xs font-semibold text-slate-700">
                Kata Sandi Baru
              </label>
              <input
                id="cp-new"
                type={showPass ? "text" : "password"}
                autoComplete="new-password"
                required
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                placeholder="Min. 10 karakter (huruf besar, kecil, angka)"
                className="af-input"
              />
              {fieldErrors.newPassword?.[0] && (
                <p className="mt-1 text-xs text-rose-600">{fieldErrors.newPassword[0]}</p>
              )}
            </div>

            <div>
              <label
                htmlFor="cp-confirm"
                className="mb-1 block text-xs font-semibold text-slate-700"
              >
                Ulangi Kata Sandi Baru
              </label>
              <input
                id="cp-confirm"
                type={showPass ? "text" : "password"}
                autoComplete="new-password"
                required
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                placeholder="Ketik ulang kata sandi baru"
                className="af-input"
              />
              {fieldErrors.confirmPassword?.[0] && (
                <p className="mt-1 text-xs text-rose-600">{fieldErrors.confirmPassword[0]}</p>
              )}
            </div>

            <button type="submit" disabled={loading} className="af-btn-primary w-full py-2.5">
              {loading ? "Menyimpan Kata Sandi..." : "Simpan Kata Sandi Baru"}
            </button>
          </form>

          {forced && (
            <div className="border-t border-slate-100 pt-3 text-center">
              <button
                type="button"
                disabled={loggingOut}
                onClick={handleLogout}
                className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-500 hover:text-rose-600"
              >
                <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
                {loggingOut ? "Keluar..." : "Bukan akun Anda? Keluar"}
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

