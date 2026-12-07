# PRD: Al Farabi Open Library

## ZONA ATAS: SPESIFIKASI KEBUTUHAN PRODUK (BLUEPRINT AWAL)

### 1. Nama Projek & Masalah yang Diselesaikan
Nama aplikasi: **Al Farabi Open Library**.
Aplikasi ini menyatukan katalog perpustakaan terbuka, repositori buku digital, layanan sirkulasi anggota, reservasi ruang baca, dan panel administrasi pustakawan dalam satu portal web berbasis Next.js dan PostgreSQL (Neon).

### 2. Peran Pengguna
- **Pengunjung Publik**: Mencari katalog, melihat detail buku dan kutipan (APA/IEEE/MLA), membaca berita dan agenda, mengecek jam operasional WIB, serta mengirim usulan buku dan kotak saran.
- **Anggota (MEMBER)**: Mengakses rekomendasi buku terpersonalisasi, kartu anggota QR, meminjam atau memesan antrean (HOLD), memperpanjang pinjaman mandiri, menyimpan bookmark, memesan ruang diskusi, dan memantau status layanan.
- **Pustakawan (STAFF)**: Melakukan check-in pengunjung fisik, mengelola katalog (CRUD + soft delete), meja sirkulasi (pinjam, kembali, hitung denda otomatis Rp 1.000/hari, pelunasan denda, ekspor CSV aman), moderasi layanan, dan CMS portal.
- **Administrator (ADMIN)**: Seluruh hak STAFF ditambah manajemen pengguna (aktif/tangguhkan, ubah peran, paksa keluar seluruh sesi) dan audit log.

### 3. Arsitektur & Lingkungan Kerja
- **Framework**: Next.js 15 App Router, TypeScript strict mode, Tailwind CSS.
- **Basis Data**: PostgreSQL di Neon melalui `@neondatabase/serverless` (Pool + `sslmode=require`) dan Drizzle ORM.
- **Keamanan**: Autentikasi sesi stateful (`jose` JWT + hash SHA-256 tersimpan di tabel `sessions`), cookie `HttpOnly`, `bcryptjs` 12 putaran, rate limiting berbasis tabel `rateLimits`, transaksi atomik `SELECT ... FOR UPDATE`, validasi URL ketat `https://`, sanitasi ekspor CSV, dan header keamanan HTTP.
- **Hosting**: Siap deploy ke Vercel tanpa penyimpanan file berbayar eksternal.

### 4. Alur Kerja Utama
1. Pengunjung membuka beranda, mencari koleksi dari Hero Search, atau menjelajahi katalog dengan filter berbasis URL.
2. Anggota masuk melalui modal Login; beranda langsung menampilkan blok rekomendasi buku berdasarkan riwayat baca dan kategori pinjaman.
3. Di halaman detail buku, anggota dapat menyalin kutipan, menyimpan bookmark, meminjam atau antre buku, atau mengakses e-book (otomatis tercatat di `dailyVisits`).
4. Pustakawan mengelola transaksi sirkulasi dan CMS melalui `/admin`; setiap perubahan CMS memanggil `revalidateTag()` agar data beranda selalu mutakhir dengan beban database rendah.

### 5. Desain Basis Data (18 Tabel Terrelasi)
`users`, `sessions`, `rateLimits`, `categories`, `books`, `bookViews`, `bookmarks`, `loans`, `roomReservations`, `bookRequests`, `suggestions`, `banners`, `events`, `news`, `eResources`, `operationalHours`, `dailyVisits`, dan `auditLogs`.

### 6. Aturan Validasi & Logika Bisnis
- Penomoran otomatis sekuensial anti-tabrakan (`MAX + 1` di dalam transaksi ber-lock): `AF-YYYY-XXXX`, `LOAN-YYYYMMDD-XXXX`, `RES-YYYYMMDD-XXXX`, `CAT-YYYY-XXXX`.
- Denda keterlambatan dihitung di server: Rp 1.000 per hari lewat jatuh tempo.
- Perpanjangan mandiri diizinkan maksimal 1 kali (+7 hari), selama pinjaman belum terlambat dan tidak ada antrean `HOLD` aktif pada buku tersebut.
- Reservasi ruangan memeriksa bentrok jam secara atomik di dalam transaksi sehingga satu ruangan tidak pernah dipesan ganda.

### 7. Rencana Antarmuka
- Tema editorial bersih (Anti-AI-Slop): `#1E6CC7` (primer gelap), `#4B9DEF` (aksen identitas), `#EBF5FF` (permukaan lembut), `#F4F7FB` (latar), `#FFFFFF` (kartu), dengan font Plus Jakarta Sans, Inter, dan JetBrains Mono.
- Widget aksesibilitas mengambang (skala huruf A-/A+ dan mode kontras tinggi) serta modal Bantuan & FAQ.

### 8. Kriteria Pengujian
- `npm run typecheck` lulus tanpa galat tipe.
- `npm run lint` lulus tanpa galat ESLint.
- `npm run build` lulus kompilasi produksi Next.js.

---

## ZONA BAWAH: MASTER CONTEXT & LOGIKA SISTEM TERKINI (LIVING CONTEXT)

- **Status Arsitektur Aktif**: Next.js 15.5.29 App Router + Drizzle ORM + Neon Serverless Pool (`src/db/index.ts`, `src/db/schema.ts`, `src/db/seed.ts`, `src/db/import-mahasiswa.ts`).
- **Skema Basis Data Aktif**: 18 tabel penuh dengan indeks pencarian, check constraints (`availableCopies >= 0`, `availableCopies <= totalCopies`), dan enum PostgreSQL.
  - Tabel `users` memiliki kolom tambahan khusus mahasiswa: `nim` (unik, nullable, terindeks `users_nim_idx`), `prodi` (sementara berlabel `Prodi 1` sampai `Prodi 5`), `semester` (dihitung dari `tahun_masuk`), dan `mustChangePassword` (`boolean`, default `false`).
- **Struktur Login Mahasiswa & Minimisasi Data**:
  - Mahasiswa masuk menggunakan **NIM** (selain email dan username yang tetap aktif untuk akun publik, staf, dan admin) dengan kata sandi bawaan `"12345678"` (disimpan sebagai hash `bcryptjs` 12 putaran).
  - Pendaftaran akun publik (tab **Daftar** pada modal masuk) tetap terbuka untuk anggota umum.
  - Prinsip minimisasi PII: impor mahasiswa hanya mengambil 4 elemen (`nim`, `pass` bawaan, `prodi`, `semester`). Nama, NIK/KTP, alamat, nomor telepon, email pribadi, dan data orang tua dari dump SIAKAD tidak disimpan (`memberCode = nim`, `username = nim`, `fullName = "Mahasiswa " + nim`, `email = "<nim>@mahasiswa.alfarabi.lib"`).
  - Folder `/data/` dikecualikan di `.gitignore` agar dataset lokal dan dump `.sql` tidak pernah masuk ke Git.
  - Skrip impor idempoten: `npm run db:import-students` (membaca `data/mahasiswa-minimal.json` berisi 490 mahasiswa bersih, atau mendukung argumen file dump SQL seperti `npm run db:import-students -- data/as_mahasiswa.sql`).
- **Kebijakan Wajib Ganti Kata Sandi**:
  - Setiap akun mahasiswa baru hasil impor maupun akun yang direset admin memiliki `mustChangePassword = true`.
  - Saat masuk, modal **Wajib Ganti Kata Sandi** (`ChangePasswordModal` mode paksa) langsung muncul di seluruh halaman publik dan dasbor serta tidak dapat ditutup sampai kata sandi diganti (atau pengguna memilih keluar).
  - Server Action sirkulasi (`borrowOrHoldBookAction`, `selfRenewLoanAction`) dan reservasi ruangan (`createRoomReservationAction`) menolak permintaan apabila `mustChangePassword === true`.
  - Kata sandi baru wajib minimal 10 karakter, mengandung huruf besar, huruf kecil, dan angka, serta tidak boleh sama dengan `"12345678"` atau kata sandi lama.
  - Admin dapat mereset kata sandi pengguna kembali ke `"12345678"` melalui `/admin/users` (otomatis mengaktifkan `mustChangePassword = true`, mencabut seluruh sesi aktif, dan mencatat `ADMIN_RESET_PASSWORD_DEFAULT` ke `auditLogs`).
- **Logika Bisnis Berlaku**:
  - Masa pinjam standar: 14 hari kalender.
  - Perpanjangan mandiri: +7 hari, maksimal 1 kali, tanpa keterlambatan dan tanpa antrean HOLD.
  - Denda keterlambatan: Rp 1.000/hari (server-side).
  - Rate limit login: 5 gagal dalam 15 menit per kombinasi IP + pengenal.
  - Zona waktu operasional: `Asia/Jakarta` (WIB).
- **Log Pembaruan Resmi**:
  - v1.0.0: Inisialisasi penuh arsitektur, skema 18 tabel, portal publik 10 bagian, katalog + detail, dasbor anggota QR, dan panel admin + audit log.
  - v1.1.0: Integrasi login mahasiswa berbasis NIM (`12345678`), minimisasi data (hanya `nim`, `pass`, `prodi`, `semester` untuk 490 data bersih), modal & guard wajib ganti kata sandi, tampilan Prodi/Semester di Dasbor & Admin, serta fitur Admin Reset Sandi ke default.

