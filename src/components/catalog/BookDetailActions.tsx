"use client";

import {
  Bookmark,
  BookmarkCheck,
  BookOpen,
  BookOpenText,
  Check,
  Copy,
  ExternalLink,
  HandHelping,
  Quote,
} from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { recordEbookAccessAction, toggleBookmarkAction } from "@/actions/catalog";
import { borrowOrHoldBookAction } from "@/actions/circulation";
import { useToast } from "@/components/ui/ToastProvider";
import { generateCitation } from "@/lib/format";
import { canUseFlipbookForBook } from "@/lib/reader-policy";

interface BookDetailActionsProps {
  book: {
    id: string;
    title: string;
    author: string;
    publisher: string;
    publishYear: number;
    isbn: string;
    format: "PHYSICAL" | "EBOOK" | "HYBRID";
    availableCopies: number;
    ebookUrl: string | null;
    categoryName?: string | null;
    categorySlug?: string | null;
  };
  isLoggedIn: boolean;
  initialBookmarked: boolean;
  activeLoanStatus: "BORROWED" | "OVERDUE" | "HOLD" | null;
}

export function BookDetailActions({
  book,
  isLoggedIn,
  initialBookmarked,
  activeLoanStatus,
}: BookDetailActionsProps) {
  const router = useRouter();
  const { notify } = useToast();

  const [bookmarked, setBookmarked] = useState(initialBookmarked);
  const [bookmarkLoading, setBookmarkLoading] = useState(false);
  const [borrowLoading, setBorrowLoading] = useState(false);
  const [ebookLoading, setEbookLoading] = useState(false);
  const [citationStyle, setCitationStyle] = useState<"APA" | "IEEE" | "MLA">("APA");
  const [copied, setCopied] = useState(false);

  const citationText = generateCitation(book, citationStyle);

  async function handleToggleBookmark() {
    if (!isLoggedIn) {
      notify("Silakan masuk ke akun anggota untuk menyimpan bookmark.", "info");
      router.push(`/?auth=login&next=${encodeURIComponent(`/catalog/${book.id}`)}`);
      return;
    }

    setBookmarkLoading(true);
    try {
      const res = await toggleBookmarkAction(book.id);
      if (!res.ok) {
        notify(res.message, "error");
        return;
      }
      setBookmarked(Boolean(res.data?.bookmarked));
      notify(res.message, "success");
      router.refresh();
    } catch {
      notify("Gagal memperbarui bookmark.", "error");
    } finally {
      setBookmarkLoading(false);
    }
  }

  async function handleBorrowOrHold() {
    if (!isLoggedIn) {
      notify("Silakan masuk ke akun anggota untuk meminjam atau antre buku.", "info");
      router.push(`/?auth=login&next=${encodeURIComponent(`/catalog/${book.id}`)}`);
      return;
    }

    setBorrowLoading(true);
    try {
      const res = await borrowOrHoldBookAction(book.id);
      if (!res.ok) {
        notify(res.message, "error");
        return;
      }
      notify(res.message, "success");
      router.refresh();
    } catch {
      notify("Gagal memproses permintaan sirkulasi.", "error");
    } finally {
      setBorrowLoading(false);
    }
  }

  async function handleOpenEbook() {
    setEbookLoading(true);
    try {
      const res = await recordEbookAccessAction(book.id);
      if (!res.ok || !res.data?.ebookUrl) {
        notify(res.message, "error");
        return;
      }
      notify("Akses koleksi digital tercatat. Membuka sumber e-book...", "success");
      window.open(res.data.ebookUrl, "_blank", "noopener,noreferrer");
    } catch {
      notify("Gagal membuka tautan e-book.", "error");
    } finally {
      setEbookLoading(false);
    }
  }

  async function handleCopyCitation() {
    try {
      await navigator.clipboard.writeText(citationText);
      setCopied(true);
      notify(`Kutipan format ${citationStyle} disalin ke papan klip.`, "success");
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      notify("Gagal menyalin teks kutipan.", "error");
    }
  }

  const canPhysicalBorrow = book.format === "PHYSICAL" || book.format === "HYBRID";
  const canOpenEbook = (book.format === "EBOOK" || book.format === "HYBRID") && Boolean(book.ebookUrl);
  const supportsFlipbook = canUseFlipbookForBook({
    format: book.format,
    ebookUrl: book.ebookUrl,
    categoryName: book.categoryName,
    categorySlug: book.categorySlug,
  });

  return (
    <div className="space-y-5">
      {/* Primary Action Buttons */}
      <div className="flex flex-wrap items-center gap-2.5">
        {canPhysicalBorrow && (
          <button
            type="button"
            disabled={borrowLoading || activeLoanStatus !== null}
            onClick={handleBorrowOrHold}
            className="af-btn-primary"
          >
            <HandHelping className="h-4 w-4" aria-hidden="true" />
            {activeLoanStatus === "BORROWED" || activeLoanStatus === "OVERDUE"
              ? "Sedang Anda Pinjam"
              : activeLoanStatus === "HOLD"
                ? "Sudah di Antrean HOLD"
                : borrowLoading
                  ? "Memproses..."
                  : book.availableCopies > 0
                    ? "Pinjam Buku Fisik"
                    : "Daftar Antrean (HOLD)"}
          </button>
        )}

        {canOpenEbook && supportsFlipbook && (
          <Link
            href={`/catalog/${book.id}/read`}
            className="inline-flex items-center justify-center gap-2 rounded-xl bg-emerald-600 px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-emerald-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500 focus-visible:ring-offset-2"
          >
            <BookOpenText className="h-4 w-4" aria-hidden="true" />
            Baca E-Book
          </Link>
        )}

        {canOpenEbook && (
          <button
            type="button"
            disabled={ebookLoading}
            onClick={handleOpenEbook}
            className={
              supportsFlipbook
                ? "af-btn-secondary"
                : "inline-flex items-center justify-center gap-2 rounded-xl bg-emerald-600 px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-emerald-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500 focus-visible:ring-offset-2 disabled:opacity-50"
            }
          >
            <BookOpen className="h-4 w-4" aria-hidden="true" />
            {ebookLoading
              ? "Membuka..."
              : supportsFlipbook
                ? "Buka PDF Standar"
                : "Akses E-Book"}
            <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
        )}

        <button
          type="button"
          disabled={bookmarkLoading}
          onClick={handleToggleBookmark}
          className={`af-btn-secondary ${
            bookmarked ? "border-brand bg-brand-soft text-brand-deep" : ""
          }`}
        >
          {bookmarked ? (
            <BookmarkCheck className="h-4 w-4" aria-hidden="true" />
          ) : (
            <Bookmark className="h-4 w-4" aria-hidden="true" />
          )}
          {bookmarked ? "Tersimpan" : "Simpan Bookmark"}
        </button>
      </div>

      {/* One-Click Citation Generator */}
      <div className="rounded-2xl border border-slate-200 bg-canvas p-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Quote className="h-4 w-4 text-brand-deep" aria-hidden="true" />
            <h3 className="font-heading text-xs font-bold uppercase tracking-wide text-slate-900">
              Generator Sitasi Otomatis
            </h3>
          </div>
          <div className="inline-flex rounded-lg border border-slate-200 bg-white p-0.5">
            {(["APA", "IEEE", "MLA"] as const).map((style) => (
              <button
                key={style}
                type="button"
                onClick={() => setCitationStyle(style)}
                className={`rounded-md px-2.5 py-1 font-mono text-xs font-semibold transition-colors ${
                  citationStyle === style
                    ? "bg-brand-deep text-white"
                    : "text-slate-600 hover:text-slate-900"
                }`}
              >
                {style}
              </button>
            ))}
          </div>
        </div>

        <div className="mt-3 flex flex-col gap-2.5 sm:flex-row sm:items-center">
          <p className="flex-1 rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 font-mono text-xs leading-relaxed text-slate-800">
            {citationText}
          </p>
          <button
            type="button"
            onClick={handleCopyCitation}
            className="af-btn-secondary shrink-0 py-2.5 text-xs"
          >
            {copied ? (
              <>
                <Check className="h-4 w-4 text-emerald-600" aria-hidden="true" />
                Tersalin
              </>
            ) : (
              <>
                <Copy className="h-4 w-4" aria-hidden="true" />
                Salin Sitasi
              </>
            )}
          </button>
        </div>
      </div>
    </div>
  );
}

