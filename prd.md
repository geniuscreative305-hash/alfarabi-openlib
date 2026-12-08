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

- **Status Arsitektur Aktif**: Next.js 15.5.29 App Router + Drizzle ORM + Neon Serverless Pool (`src/db/index.ts`, `src/db/schema.ts`, `src/db/seed.ts`, `src/db/import-mahasiswa.ts`) + Vercel Blob (`@vercel/blob` via `/api/blob/upload`).
- **Skema Basis Data Aktif**: 20 tabel penuh dengan indeks pencarian, check constraints (`availableCopies >= 0`, `availableCopies <= totalCopies`), dan enum PostgreSQL:
  - 18 tabel inti portal perpustakaan + sirkulasi + CMS + audit log.
  - Tabel `users` memiliki kolom tambahan khusus mahasiswa: `nim` (unik, nullable, terindeks `users_nim_idx`), `prodi` (`PIAUD`, `MPI`, `BKPI`, `MBS`, `HKI`), `semester` (dihitung dari `tahun_masuk`), dan `mustChangePassword` (`boolean`, default `false`).
  - Tabel `academic_works`: repositori karya ilmiah mahasiswa/civitas (`workCode` sekuensial `WORK-YYYY-XXXX`, jenis karya `SKRIPSI`/`TUGAS_AKHIR`/`MAKALAH`/`ARTIKEL_JURNAL`/`PROSIDING`/`MODUL`/`LAINNYA`, status kurasi `PENDING`/`REVISION`/`APPROVED`/`REJECTED`, catatan kurator, berkas PDF & sampul via Vercel Blob, penghitung lihat & unduh).
  - Tabel `site_settings`: konfigurasi branding tunggal (`id = 1`) untuk nama portal, tagline, deskripsi meta, `logoUrl`, dan `faviconUrl` dinamis.
- **Penyimpanan Unggahan Vercel Blob**:
  - Jalur token unggahan langsung dari browser: `/api/blob/upload` (`@vercel/blob/client`, melewati batas payload 4,5 MB serverless function untuk PDF hingga 20-25 MB).
  - Proteksi ketat: wajib login (`getSession`), memblokir akun dengan `mustChangePassword = true`, memeriksa izin peran per kategori berkas (`work-pdf`/`work-cover` untuk MEMBER+, `catalog-*`/`cms-*` untuk STAFF/ADMIN, `site-logo`/`site-favicon` khusus ADMIN), validasi prefix folder, dan rate limit 30 unggahan/jam per akun.
  - Berkas lama yang dikelola Vercel Blob dibersihkan otomatis saat diganti.
- **Alur Karya Ilmiah & Pengaturan Situs**:
  - Mahasiswa mengunggah karya PDF di `/dashboard#karya-saya` (status awal `PENDING`), dapat memperbaiki saat `PENDING`/`REVISION`, dan membaca catatan kurasi pustakawan.
  - Admin/Staff melakukan kurasi (`Setujui`, `Minta Revisi`, `Tolak`), menyunting, mengunggah langsung, atau mengarsipkan karya melalui `/admin/works`.
  - Karya berstatus `APPROVED` tampil terbuka di `/karya` dan `/karya/[id]` lengkap dengan generator sitasi APA/IEEE/MLA dan pencatatan `DIGITAL_ACCESS`.
  - Admin mengelola nama portal, logo web (Navbar & Sidebar Admin), dan logo tab browser (Favicon via `generateMetadata()`) melalui `/admin/settings`.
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
  - v1.1.1: Perbaikan hotfix login produksi (`AUTH_SECRET` dengan fallback `SESSION_SECRET` di `src/lib/auth.ts` & `src/middleware.ts`, cache `Pool` Neon aktif di produksi, serta `try/catch` pada `loginAction` & `signupAction`).
  - v1.2.0: Penambahan modul Repositori Karya Ilmiah Mahasiswa + moderasi/edit Admin (`/karya`, `/karya/[id]`, `/dashboard#karya-saya`, `/admin/works`), integrasi Vercel Blob (`/api/blob/upload`, `BlobUploadField`) untuk cover katalog, e-book, banner, agenda, berita, PDF karya, logo web, dan favicon, serta menu Pengaturan Situs (`/admin/settings`) dengan branding & favicon dinamis.
  - v1.2.1: Perapian Navbar satu baris (`whitespace-nowrap`), slot logo khusus gambar (tanpa teks samping) di Navbar & Sidebar Admin, serta penyederhanaan `/admin/settings` khusus unggah Logo Web & Favicon.
  - v1.2.2: Penghapusan latar putih logo di Navbar & Sidebar Admin, penambahan animasi loading ikon tab browser + progress bar (`RouteLoadingIndicator.tsx`) + skeleton `loading.tsx`, serta optimasi performa ekstrem (`vercel.json` region `sin1` sejajar Neon Singapura, `dbRead` via `drizzle-orm/neon-http`, React `cache()` pada `getSession()` & `getSiteSettings()`, dan streaming `<Suspense>` rekomendasi beranda).
  - v1.3.0: Multi-file per bagian pada Karya Ilmiah (`academic_work_files`, jenis baru `TESIS`/`DISERTASI`, bagian wajib Cover/Abstrak/Daftar Isi/BAB I untuk Skripsi/Tesis/Disertasi/Tugas Akhir), gerbang `Perlu Login` ketat pada seluruh daftar File Digital `/karya/[id]` tanpa membocorkan URL ke publik (kategori buku/novel `/catalog` tidak diubah), ekspor sitasi RIS & BibTeX, serta kartu **Resume AI** dan **Komparasi AI** + riwayatnya (`work_comparisons`).
  - v1.3.1: Penggantian nama akun admin bawaan menjadi `"Super Admin"` di seed & Neon DB, paginasi slide 30 pengguna/halaman + filter peran di `/admin/users`, serta CRUD penuh (tambah, edit semua kolom, hapus berkonfirmasi) untuk zona layanan / jam operasional di `/admin/cms`.
  - v1.3.2: Pemetaan resmi nama Program Studi (`Prodi 1 = PIAUD`, `Prodi 2 = MPI`, `Prodi 3 = BKPI`, `Prodi 4 = MBS`, `Prodi 5 = HKI`) di seluruh data Neon DB (`users` & `academic_works`), skrip impor mahasiswa, dataset lokal, filter `/karya`, serta dropdown form karya ilmiah.
  - v1.3.3: Optimasi kecepatan gambar (`next/image` AVIF/WebP + cache CDN 30 hari untuk seluruh domain Vercel Blob pada sampul buku/karya, banner, berita, event, dan logo + shimmer fade-in + kompresi/resize WebP otomatis di browser sebelum unggah ke Vercel Blob).
  - v1.4.0: Refactor menyeluruh Mobile-First & Tablet (Android, iOS/Safari, iPad): `viewportFit: 'cover'`, `overflow-x-clip`, anti-zoom `16px` iOS, target sentuh `>= 44px`, header sticky berlatar frosted + laci geser `h-dvh` terintegrasi aksesibilitas, Hero Search bar tunggal + topik gulir horizontal, banner proporsional, Akses Cepat 3 kolom, grid 2 kolom Koleksi & Agenda + badge tanggal kanan atas tanpa menimpa cover fallback, 1 FAB bantuan ringkas di mobile, sheet filter `/catalog`, modal berbasis `dvh`, Kartu QR ramah 360px, serta laci geser `AdminSidebar` dan tabel admin `whitespace-nowrap`.
  - v1.4.1: Penyempurnaan rasio panoramik hero banner (`aspect-[12/5]` / `16:5` / `21:6`) dengan panah samping melayang dan pratinjau tautan Open Graph kotak `512x512` (`/api/og`) untuk berbagi link di WhatsApp dan media sosial.
  - v1.5.0: Penambahan editor **Informasi Footer & Kontak** dinamis di `/admin/settings` (nama portal, tagline, deskripsi, alamat, email, telepon, hak cipta, catatan bawah + pratinjau langsung, terhubung ke `site_settings` dan `Footer.tsx`), pembaruan CRUD penuh (**Tambah, Edit, Hapus berkonfirmasi**) pada seluruh 5 tab CMS Portal (`/admin/cms`: Banner, Event, Berita, Jam Operasional, E-Resources) dengan pembersihan otomatis berkas Vercel Blob lama, serta dukungan unggah logo asli E-Resources (`e_resources.logo_url`, scope `cms-eresource` PNG/JPG/WebP/SVG maks. 2 MB) yang tampil tajam di beranda maupun daftar CMS dengan fallback inisial otomatis.
  - v1.5.1: Penataan ulang layout Beranda bagian **Berita & Informasi** dan **E-Resources & Jejaring Jurnal** dari 2 kolom berdampingan menjadi 2 seksi penuh bertumpuk ke bawah; Berita tampil dalam grid kartu (4 kartu di mobile, hingga 6 kartu di desktop + tombol Lihat Semua / Baca selengkapnya), sementara E-Resources tampil lega 3 kolom dengan kotak showcase logo horizontal (`h-20`, lebar logo hingga `180px`) agar logo resmi mitra (Garuda, Perpusnas, DOAJ, SINTA, IEEE, Scopus) terbaca jelas.

