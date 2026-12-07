"use client";

import { BookOpen, Eye, EyeOff, Lock, Mail, User, X } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { loginAction, signupAction } from "@/actions/auth";
import { useToast } from "@/components/ui/ToastProvider";

interface AuthModalProps {
  open: boolean;
  initialMode: "login" | "signup";
  redirectNext?: string | null;
  onClose: () => void;
}

export function AuthModal({ open, initialMode, redirectNext, onClose }: AuthModalProps) {
  const router = useRouter();
  const { notify } = useToast();
  const [mode, setMode] = useState<"login" | "signup">(initialMode);
  const [loading, setLoading] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string[]>>({});

  const [identifier, setIdentifier] = useState("");
  const [password, setPassword] = useState("");

  const [fullName, setFullName] = useState("");
  const [username, setUsername] = useState("");
  const [email, setEmail] = useState("");
  const [signupPassword, setSignupPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");

  useEffect(() => {
    setMode(initialMode);
    setErrorMessage(null);
    setFieldErrors({});
  }, [initialMode, open]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape" && !loading) onClose();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open, loading, onClose]);

  if (!open) return null;

  async function handleLoginSubmit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setErrorMessage(null);
    setFieldErrors({});

    try {
      const res = await loginAction({ identifier, password });
      if (!res.ok) {
        setErrorMessage(res.message);
        if (res.fieldErrors) setFieldErrors(res.fieldErrors);
        return;
      }

      notify(res.message, "success");
      onClose();
      if (res.data?.mustChangePassword) {
        router.push("/dashboard");
      } else if (redirectNext && redirectNext.startsWith("/") && !redirectNext.startsWith("//")) {
        router.push(redirectNext);
      }
      router.refresh();
    } catch {
      setErrorMessage("Terjadi kendala koneksi ke server. Silakan coba lagi.");
    } finally {
      setLoading(false);
    }
  }

  async function handleSignupSubmit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setErrorMessage(null);
    setFieldErrors({});

    try {
      const res = await signupAction({
        fullName,
        username,
        email,
        password: signupPassword,
        confirmPassword,
      });

      if (!res.ok) {
        setErrorMessage(res.message);
        if (res.fieldErrors) setFieldErrors(res.fieldErrors);
        return;
      }

      notify(res.message, "success");
      onClose();
      router.push("/dashboard");
      router.refresh();
    } catch {
      setErrorMessage("Terjadi kendala saat mendaftar. Silakan coba lagi.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="auth-modal-heading"
      className="fixed inset-0 z-[70] flex items-end justify-center bg-slate-950/60 p-0 backdrop-blur-[1px] sm:items-center sm:p-4"
    >
      <div className="flex max-h-[88dvh] w-full max-w-md flex-col overflow-hidden rounded-t-2xl border border-slate-200 bg-white shadow-2xl sm:rounded-2xl">
        {/* Header #1E6CC7 */}
        <div className="flex items-center justify-between bg-brand-deep px-6 py-4 text-white">
          <div className="flex items-center gap-2.5">
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-white/15">
              <BookOpen className="h-5 w-5 text-white" aria-hidden="true" />
            </span>
            <div>
              <h2 id="auth-modal-heading" className="font-heading text-base font-bold text-white">
                {mode === "login" ? "Masuk ke Akun Anggota" : "Daftar Anggota Baru"}
              </h2>
              <p className="text-xs text-white/80">Al Farabi Open Library</p>
            </div>
          </div>
          <button
            type="button"
            disabled={loading}
            onClick={onClose}
            aria-label="Tutup modal autentikasi"
            className="inline-flex min-h-[44px] min-w-[44px] touch-manipulation items-center justify-center rounded-xl text-white/80 transition-colors hover:bg-white/15 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white"
          >
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>

        {/* Tab switch */}
        <div className="grid grid-cols-2 border-b border-slate-200 bg-slate-50 p-1.5">
          <button
            type="button"
            onClick={() => {
              setMode("login");
              setErrorMessage(null);
              setFieldErrors({});
            }}
            className={`min-h-[44px] touch-manipulation rounded-xl py-2 text-sm font-semibold transition-colors ${
              mode === "login"
                ? "bg-white text-brand-deep shadow-sm"
                : "text-slate-600 hover:text-slate-900"
            }`}
          >
            Masuk
          </button>
          <button
            type="button"
            onClick={() => {
              setMode("signup");
              setErrorMessage(null);
              setFieldErrors({});
            }}
            className={`min-h-[44px] touch-manipulation rounded-xl py-2 text-sm font-semibold transition-colors ${
              mode === "signup"
                ? "bg-white text-brand-deep shadow-sm"
                : "text-slate-600 hover:text-slate-900"
            }`}
          >
            Daftar Anggota
          </button>
        </div>

        <div className="flex-1 overflow-y-auto overscroll-contain p-5 pb-[calc(1.5rem+env(safe-area-inset-bottom))] sm:p-6">
          {errorMessage && (
            <div
              role="alert"
              className="mb-4 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-sm font-medium text-rose-700"
            >
              {errorMessage}
            </div>
          )}

          {mode === "login" ? (
            <form onSubmit={handleLoginSubmit} className="space-y-4">
              <div className="rounded-xl border border-brand/25 bg-brand-soft px-3.5 py-2.5 text-xs leading-relaxed text-slate-700">
                <span className="font-semibold text-brand-deep">Login Mahasiswa:</span> masukkan{" "}
                <span className="font-mono font-bold text-slate-900">NIM</span> dan kata sandi awal{" "}
                <span className="font-mono font-bold text-slate-900">12345678</span>. Setelah masuk,
                Anda wajib membuat kata sandi pribadi baru.
              </div>

              <div>
                <label
                  htmlFor="login-identifier"
                  className="mb-1.5 block text-xs font-semibold text-slate-700"
                >
                  NIM / Email / Username
                </label>
                <div className="relative">
                  <Mail
                    className="pointer-events-none absolute left-3.5 top-3 h-4 w-4 text-slate-400"
                    aria-hidden="true"
                  />
                  <input
                    id="login-identifier"
                    type="text"
                    autoComplete="username"
                    required
                    value={identifier}
                    onChange={(e) => setIdentifier(e.target.value)}
                    placeholder="Contoh NIM: 1152301023 atau email/username"
                    className="af-input pl-10"
                  />
                </div>
                {fieldErrors.identifier?.[0] && (
                  <p className="mt-1 text-xs text-rose-600">{fieldErrors.identifier[0]}</p>
                )}
              </div>

              <div>
                <label
                  htmlFor="login-password"
                  className="mb-1.5 block text-xs font-semibold text-slate-700"
                >
                  Kata Sandi
                </label>
                <div className="relative">
                  <Lock
                    className="pointer-events-none absolute left-3.5 top-3 h-4 w-4 text-slate-400"
                    aria-hidden="true"
                  />
                  <input
                    id="login-password"
                    type={showPassword ? "text" : "password"}
                    autoComplete="current-password"
                    required
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Masukkan kata sandi Anda"
                    className="af-input pl-10 pr-10"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((prev) => !prev)}
                    aria-label={showPassword ? "Sembunyikan kata sandi" : "Tampilkan kata sandi"}
                    className="absolute right-2.5 top-2 rounded-lg p-1 text-slate-400 hover:text-slate-600"
                  >
                    {showPassword ? (
                      <EyeOff className="h-4 w-4" aria-hidden="true" />
                    ) : (
                      <Eye className="h-4 w-4" aria-hidden="true" />
                    )}
                  </button>
                </div>
                {fieldErrors.password?.[0] && (
                  <p className="mt-1 text-xs text-rose-600">{fieldErrors.password[0]}</p>
                )}
              </div>

              <button type="submit" disabled={loading} className="af-btn-primary w-full py-2.5">
                {loading ? "Memverifikasi..." : "Masuk Sekarang"}
              </button>
            </form>
          ) : (
            <form onSubmit={handleSignupSubmit} className="space-y-3.5">
              <div>
                <label
                  htmlFor="signup-fullname"
                  className="mb-1 block text-xs font-semibold text-slate-700"
                >
                  Nama Lengkap
                </label>
                <div className="relative">
                  <User
                    className="pointer-events-none absolute left-3.5 top-3 h-4 w-4 text-slate-400"
                    aria-hidden="true"
                  />
                  <input
                    id="signup-fullname"
                    type="text"
                    required
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    placeholder="Contoh: Ahmad Fauzan"
                    className="af-input pl-10"
                  />
                </div>
                {fieldErrors.fullName?.[0] && (
                  <p className="mt-1 text-xs text-rose-600">{fieldErrors.fullName[0]}</p>
                )}
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label
                    htmlFor="signup-username"
                    className="mb-1 block text-xs font-semibold text-slate-700"
                  >
                    Username
                  </label>
                  <input
                    id="signup-username"
                    type="text"
                    required
                    value={username}
                    onChange={(e) => setUsername(e.target.value)}
                    placeholder="ahmad.fauzan"
                    className="af-input"
                  />
                  {fieldErrors.username?.[0] && (
                    <p className="mt-1 text-xs text-rose-600">{fieldErrors.username[0]}</p>
                  )}
                </div>

                <div>
                  <label
                    htmlFor="signup-email"
                    className="mb-1 block text-xs font-semibold text-slate-700"
                  >
                    Email
                  </label>
                  <input
                    id="signup-email"
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="nama@domain.id"
                    className="af-input"
                  />
                  {fieldErrors.email?.[0] && (
                    <p className="mt-1 text-xs text-rose-600">{fieldErrors.email[0]}</p>
                  )}
                </div>
              </div>

              <div>
                <label
                  htmlFor="signup-password"
                  className="mb-1 block text-xs font-semibold text-slate-700"
                >
                  Kata Sandi
                </label>
                <input
                  id="signup-password"
                  type={showPassword ? "text" : "password"}
                  autoComplete="new-password"
                  required
                  value={signupPassword}
                  onChange={(e) => setSignupPassword(e.target.value)}
                  placeholder="Min. 10 karakter (huruf besar, kecil, angka)"
                  className="af-input"
                />
                {fieldErrors.password?.[0] && (
                  <p className="mt-1 text-xs text-rose-600">{fieldErrors.password[0]}</p>
                )}
              </div>

              <div>
                <label
                  htmlFor="signup-confirm"
                  className="mb-1 block text-xs font-semibold text-slate-700"
                >
                  Ulangi Kata Sandi
                </label>
                <input
                  id="signup-confirm"
                  type={showPassword ? "text" : "password"}
                  autoComplete="new-password"
                  required
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  placeholder="Ketik ulang kata sandi"
                  className="af-input"
                />
                {fieldErrors.confirmPassword?.[0] && (
                  <p className="mt-1 text-xs text-rose-600">{fieldErrors.confirmPassword[0]}</p>
                )}
              </div>

              <button type="submit" disabled={loading} className="af-btn-primary w-full py-2.5">
                {loading ? "Mendaftarkan Akun..." : "Buat Kartu Anggota"}
              </button>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}

