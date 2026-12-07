"use client";

import { BookPlus, MessageSquarePlus, Send } from "lucide-react";
import { useState } from "react";
import { createBookRequestAction, createSuggestionAction } from "@/actions/services";
import { useToast } from "@/components/ui/ToastProvider";

export function PublicServiceForms({ defaultName }: { defaultName?: string }) {
  const { notify } = useToast();

  // Book Request form
  const [reqLoading, setReqLoading] = useState(false);
  const [requesterName, setRequesterName] = useState(defaultName ?? "");
  const [bookTitle, setBookTitle] = useState("");
  const [author, setAuthor] = useState("");
  const [publisher, setPublisher] = useState("");
  const [reason, setReason] = useState("");

  // Suggestion form
  const [sugLoading, setSugLoading] = useState(false);
  const [senderName, setSenderName] = useState(defaultName ?? "");
  const [category, setCategory] = useState("Fasilitas Ruang Baca");
  const [message, setMessage] = useState("");

  async function handleBookRequest(e: React.FormEvent) {
    e.preventDefault();
    setReqLoading(true);
    try {
      const res = await createBookRequestAction({
        requesterName,
        bookTitle,
        author,
        publisher,
        reason,
      });
      if (!res.ok) {
        notify(res.message, "error");
        return;
      }
      notify(res.message, "success");
      setBookTitle("");
      setAuthor("");
      setPublisher("");
      setReason("");
    } catch {
      notify("Gagal mengirim usulan bahan pustaka.", "error");
    } finally {
      setReqLoading(false);
    }
  }

  async function handleSuggestion(e: React.FormEvent) {
    e.preventDefault();
    setSugLoading(true);
    try {
      const res = await createSuggestionAction({
        senderName,
        category,
        message,
      });
      if (!res.ok) {
        notify(res.message, "error");
        return;
      }
      notify(res.message, "success");
      setMessage("");
    } catch {
      notify("Gagal mengirim kotak saran.", "error");
    } finally {
      setSugLoading(false);
    }
  }

  return (
    <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
      {/* Usulan Bahan Pustaka */}
      <section id="usulan" className="af-card p-6">
        <div className="flex items-center gap-2.5 border-b border-slate-100 pb-4">
          <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-brand-soft text-brand-deep">
            <BookPlus className="h-5 w-5" aria-hidden="true" />
          </span>
          <div>
            <h2 className="font-heading text-lg font-extrabold text-slate-900">
              Usulan Bahan Pustaka
            </h2>
            <p className="text-xs text-slate-500">
              Ajukan judul buku atau jurnal yang belum tersedia di katalog.
            </p>
          </div>
        </div>

        <form onSubmit={handleBookRequest} className="mt-4 space-y-3.5">
          <div>
            <label htmlFor="pub-req-name" className="mb-1 block text-xs font-semibold text-slate-700">
              Nama Pengusul
            </label>
            <input
              id="pub-req-name"
              type="text"
              required
              value={requesterName}
              onChange={(e) => setRequesterName(e.target.value)}
              placeholder="Nama lengkap Anda"
              className="af-input"
            />
          </div>
          <div>
            <label htmlFor="pub-req-title" className="mb-1 block text-xs font-semibold text-slate-700">
              Judul Buku / Referensi
            </label>
            <input
              id="pub-req-title"
              type="text"
              required
              value={bookTitle}
              onChange={(e) => setBookTitle(e.target.value)}
              placeholder="Contoh: Clean Architecture"
              className="af-input"
            />
          </div>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label htmlFor="pub-req-author" className="mb-1 block text-xs font-semibold text-slate-700">
                Penulis
              </label>
              <input
                id="pub-req-author"
                type="text"
                required
                value={author}
                onChange={(e) => setAuthor(e.target.value)}
                placeholder="Nama penulis"
                className="af-input"
              />
            </div>
            <div>
              <label htmlFor="pub-req-pub" className="mb-1 block text-xs font-semibold text-slate-700">
                Penerbit (Opsional)
              </label>
              <input
                id="pub-req-pub"
                type="text"
                value={publisher}
                onChange={(e) => setPublisher(e.target.value)}
                placeholder="Nama penerbit"
                className="af-input"
              />
            </div>
          </div>
          <div>
            <label htmlFor="pub-req-reason" className="mb-1 block text-xs font-semibold text-slate-700">
              Alasan &amp; Manfaat Koleksi
            </label>
            <textarea
              id="pub-req-reason"
              rows={3}
              required
              minLength={10}
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              placeholder="Jelaskan kebutuhan mata kuliah, riset, atau bacaan umum..."
              className="af-input"
            />
          </div>
          <button type="submit" disabled={reqLoading} className="af-btn-primary w-full">
            <Send className="h-4 w-4" aria-hidden="true" />
            {reqLoading ? "Mengirim Usulan..." : "Kirim Usulan Buku"}
          </button>
        </form>
      </section>

      {/* Kotak Saran */}
      <section id="saran" className="af-card p-6">
        <div className="flex items-center gap-2.5 border-b border-slate-100 pb-4">
          <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-brand-soft text-brand-deep">
            <MessageSquarePlus className="h-5 w-5" aria-hidden="true" />
          </span>
          <div>
            <h2 className="font-heading text-lg font-extrabold text-slate-900">Kotak Saran</h2>
            <p className="text-xs text-slate-500">
              Sampaikan masukan tentang ruang baca, koleksi, atau layanan digital.
            </p>
          </div>
        </div>

        <form onSubmit={handleSuggestion} className="mt-4 space-y-3.5">
          <div>
            <label htmlFor="pub-sug-name" className="mb-1 block text-xs font-semibold text-slate-700">
              Nama Pengirim
            </label>
            <input
              id="pub-sug-name"
              type="text"
              required
              value={senderName}
              onChange={(e) => setSenderName(e.target.value)}
              placeholder="Nama Anda"
              className="af-input"
            />
          </div>
          <div>
            <label htmlFor="pub-sug-cat" className="mb-1 block text-xs font-semibold text-slate-700">
              Kategori Masukan
            </label>
            <select
              id="pub-sug-cat"
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              className="af-input"
            >
              <option value="Fasilitas Ruang Baca">Fasilitas Ruang Baca</option>
              <option value="Layanan Sirkulasi">Layanan Sirkulasi</option>
              <option value="Koleksi Digital & Katalog">Koleksi Digital &amp; Katalog</option>
              <option value="Jam Operasional">Jam Operasional</option>
              <option value="Lainnya">Lainnya</option>
            </select>
          </div>
          <div>
            <label htmlFor="pub-sug-msg" className="mb-1 block text-xs font-semibold text-slate-700">
              Pesan Saran
            </label>
            <textarea
              id="pub-sug-msg"
              rows={5}
              required
              minLength={10}
              value={message}
              onChange={(e) => setMessage(e.target.value)}
              placeholder="Tuliskan masukan Anda secara jelas agar tim kami bisa menindaklanjuti..."
              className="af-input"
            />
          </div>
          <button type="submit" disabled={sugLoading} className="af-btn-primary w-full">
            <Send className="h-4 w-4" aria-hidden="true" />
            {sugLoading ? "Mengirim Saran..." : "Kirim ke Kotak Saran"}
          </button>
        </form>
      </section>
    </div>
  );
}

