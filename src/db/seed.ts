import { config as loadEnv } from "dotenv";
import bcrypt from "bcryptjs";

loadEnv({ path: ".env.local" });
loadEnv();
import { eq } from "drizzle-orm";
import { getDb } from "./index";
import {
  banners,
  bookmarks,
  bookRequests,
  books,
  bookViews,
  categories,
  dailyVisits,
  eResources,
  events,
  loans,
  news,
  operationalHours,
  roomReservations,
  suggestions,
  users,
} from "./schema";

async function seed() {
  const db = getDb();
  console.log("Memulai proses seed Al Farabi Open Library...");

  const [adminHash, staffHash, memberHash] = await Promise.all([
    bcrypt.hash("AdminAlfarabi2026!", 12),
    bcrypt.hash("StaffAlfarabi2026!", 12),
    bcrypt.hash("MemberAlfarabi2026!", 12),
  ]);

  const seedUsers = [
    {
      memberCode: "AF-2026-0001",
      username: "admin",
      email: "admin@alfarabi.lib",
      fullName: "Dr. Hendra Wijaya",
      passwordHash: adminHash,
      role: "ADMIN" as const,
      status: "ACTIVE" as const,
    },
    {
      memberCode: "AF-2026-0002",
      username: "pustakawan",
      email: "pustakawan@alfarabi.lib",
      fullName: "Rina Kartika, S.IIP.",
      passwordHash: staffHash,
      role: "STAFF" as const,
      status: "ACTIVE" as const,
    },
    {
      memberCode: "AF-2026-0003",
      username: "nadia.putri",
      email: "anggota@alfarabi.lib",
      fullName: "Nadia Putri Rahmawati",
      passwordHash: memberHash,
      role: "MEMBER" as const,
      status: "ACTIVE" as const,
    },
  ];

  for (const u of seedUsers) {
    await db.insert(users).values(u).onConflictDoNothing({ target: users.email });
  }

  const allUsers = await db.select().from(users);
  const adminUser = allUsers.find((u) => u.email === "admin@alfarabi.lib");
  const staffUser = allUsers.find((u) => u.email === "pustakawan@alfarabi.lib");
  const memberUser = allUsers.find((u) => u.email === "anggota@alfarabi.lib");

  if (!adminUser || !staffUser || !memberUser) {
    throw new Error("Gagal memastikan akun dasar seed tersedia.");
  }

  const seedCategories = [
    {
      name: "Ilmu Komputer & Informatika",
      slug: "ilmu-komputer",
      ddcCode: "000",
      description: "Algoritma, rekayasa perangkat lunak, jaringan komputer, dan keamanan informasi.",
    },
    {
      name: "Filsafat & Psikologi",
      slug: "filsafat-psikologi",
      ddcCode: "100",
      description: "Logika, etika, sejarah filsafat klasik dan modern, serta psikologi kognitif.",
    },
    {
      name: "Ilmu Sosial & Ekonomi",
      slug: "ilmu-sosial-ekonomi",
      ddcCode: "300",
      description: "Ekonomi publik, sosiologi perkotaan, kebijakan negara, dan hukum.",
    },
    {
      name: "Sains Murni & Matematika",
      slug: "sains-matematika",
      ddcCode: "500",
      description: "Kalkulus, statistika terapan, fisika dasar, kimia, dan biologi lingkungan.",
    },
    {
      name: "Teknologi & Rekayasa",
      slug: "teknologi-rekayasa",
      ddcCode: "600",
      description: "Teknik elektro, energi terbarukan, manajemen rantai pasok, dan arsitektur sistem.",
    },
    {
      name: "Seni, Desain & Arsitektur",
      slug: "seni-arsitektur",
      ddcCode: "700",
      description: "Tipografi, tata ruang kota, desain antarmuka, dan sejarah arsitektur Nusantara.",
    },
    {
      name: "Bahasa & Kesusastraan",
      slug: "bahasa-sastra",
      ddcCode: "800",
      description: "Linguistik terapan, kritik sastra Indonesia, dan antologi esai kebudayaan.",
    },
    {
      name: "Sejarah & Geografi",
      slug: "sejarah-geografi",
      ddcCode: "900",
      description: "Sejarah maritim Asia Tenggara, kartografi, dan arsip peradaban ilmu pengetahuan.",
    },
  ];

  for (const cat of seedCategories) {
    await db.insert(categories).values(cat).onConflictDoNothing({ target: categories.slug });
  }

  const allCategories = await db.select().from(categories);
  const catBySlug = new Map(allCategories.map((c) => [c.slug, c.id]));

  const seedBooks = [
    {
      catalogCode: "CAT-2026-0001",
      isbn: "978-623-01-1420-3",
      title: "Arsitektur Basis Data Relasional Modern",
      author: "Dr. Bagas Prasetyo",
      publisher: "Pustaka Informatika Bandung",
      publishYear: 2025,
      callNumber: "005.74 PRA a",
      categoryId: catBySlug.get("ilmu-komputer")!,
      format: "HYBRID" as const,
      totalCopies: 6,
      availableCopies: 5,
      ebookUrl: "https://openlibrary.org/works/OL45804W",
      synopsis:
        "Membahas perancangan skema relasional, normalisasi tingkat lanjut, penguncian transaksi paralel, dan penyetelan indeks pada PostgreSQL untuk aplikasi berskala produksi.",
      language: "Indonesia",
      viewCount: 148,
    },
    {
      catalogCode: "CAT-2026-0002",
      isbn: "978-602-441-298-1",
      title: "Al-Farabi dan Klasifikasi Ilmu Pengetahuan",
      author: "Prof. Ahmad Syafii M.",
      publisher: "Balai Kajian Filsafat Jakarta",
      publishYear: 2024,
      callNumber: "181.07 SYA a",
      categoryId: catBySlug.get("filsafat-psikologi")!,
      format: "PHYSICAL" as const,
      totalCopies: 4,
      availableCopies: 4,
      synopsis:
        "Telaah teks Ihsa al-Ulum karya Abu Nasr al-Farabi mengenai susunan logika, matematika, fisika, metafisika, dan ilmu politik dalam tradisi intelektual abad ke-10.",
      language: "Indonesia",
      viewCount: 215,
    },
    {
      catalogCode: "CAT-2026-0003",
      isbn: "978-623-220-811-7",
      title: "Keamanan Aplikasi Web: Audit, Ancaman, dan Mitigasi",
      author: "Dian Kusumawardhani, M.T.",
      publisher: "Lentera Siber Nusantara",
      publishYear: 2026,
      callNumber: "005.8 KUS k",
      categoryId: catBySlug.get("ilmu-komputer")!,
      format: "HYBRID" as const,
      totalCopies: 5,
      availableCopies: 4,
      ebookUrl: "https://owasp.org/www-project-top-ten/",
      synopsis:
        "Panduan teknis menyusun pertahanan berlapis pada aplikasi web: validasi input, pengelolaan sesi stateful, pencegahan injeksi SQL, kontrol akses berbasis peran, dan kebijakan CSP.",
      language: "Indonesia",
      viewCount: 189,
    },
    {
      catalogCode: "CAT-2026-0004",
      isbn: "978-602-06-6721-9",
      title: "Ekonomi Perkotaan dan Transportasi Publik Indonesia",
      author: "Dr. Ratna Dewi Lestari",
      publisher: "Penerbit Ekonomi Rakyat",
      publishYear: 2023,
      callNumber: "330.9598 LES e",
      categoryId: catBySlug.get("ilmu-sosial-ekonomi")!,
      format: "PHYSICAL" as const,
      totalCopies: 5,
      availableCopies: 5,
      synopsis:
        "Analisis pembiayaan angkutan massal di enam kota metropolitan Indonesia, dampak tata guna lahan terhadap waktu tempuh warga, serta skema subsidi berbasis kinerja.",
      language: "Indonesia",
      viewCount: 92,
    },
    {
      catalogCode: "CAT-2026-0005",
      isbn: "978-623-789-045-2",
      title: "Statistika Bayesian untuk Riset Terapan",
      author: "Ir. Fajar Nugroho, Ph.D.",
      publisher: "Gama Sains Press",
      publishYear: 2025,
      callNumber: "519.542 NUG s",
      categoryId: catBySlug.get("sains-matematika")!,
      format: "EBOOK" as const,
      totalCopies: 0,
      availableCopies: 0,
      ebookUrl: "https://doaj.org/",
      synopsis:
        "Pengantar pemodelan probabilistik, pemilihan distribusi prior, simulasi Monte Carlo rantai Markov, serta contoh studi kasus data kesehatan dan lingkungan.",
      language: "Indonesia",
      viewCount: 134,
    },
    {
      catalogCode: "CAT-2026-0006",
      isbn: "978-602-881-512-4",
      title: "Sistem Energi Surya Fotovoltaik Skala Komunitas",
      author: "Prof. Ir. Bambang Sutrisno",
      publisher: "Teknika Press Surabaya",
      publishYear: 2024,
      callNumber: "621.31244 SUT s",
      categoryId: catBySlug.get("teknologi-rekayasa")!,
      format: "PHYSICAL" as const,
      totalCopies: 3,
      availableCopies: 3,
      synopsis:
        "Perhitungan beban harian, ukuran baterai penyimpan, efisiensi inverter, dan tata kelola perawatan panel surya pada desa kepulauan di kawasan timur Indonesia.",
      language: "Indonesia",
      viewCount: 76,
    },
    {
      catalogCode: "CAT-2026-0007",
      isbn: "978-623-511-204-8",
      title: "Tipografi Editorial dan Grid untuk Media Cetak dan Layar",
      author: "Saraswati Wibowo",
      publisher: "Ruang Rupa Pustaka",
      publishYear: 2025,
      callNumber: "686.22 WIB t",
      categoryId: catBySlug.get("seni-arsitektur")!,
      format: "HYBRID" as const,
      totalCopies: 4,
      availableCopies: 4,
      ebookUrl: "https://fonts.google.com/knowledge",
      synopsis:
        "Membahas proporsi huruf, ritme baris, hierarki informasi pada halaman padat teks, serta penyesuaian kontras warna untuk kenyamanan membaca jangka panjang.",
      language: "Indonesia",
      viewCount: 162,
    },
    {
      catalogCode: "CAT-2026-0008",
      isbn: "978-602-424-910-3",
      title: "Sejarah Pelayaran Niaga Selat Malaka 1500-1800",
      author: "Dr. M. Ridwan Alamsyah",
      publisher: "Arsip Maritim Nusantara",
      publishYear: 2022,
      callNumber: "959.8 ALA s",
      categoryId: catBySlug.get("sejarah-geografi")!,
      format: "PHYSICAL" as const,
      totalCopies: 3,
      availableCopies: 2,
      synopsis:
        "Rekonstruksi jalur perdagangan rempah, catatan syahbandar, hukum laut tradisional, dan perubahan peta pelabuhan utama di sekitar Selat Malaka.",
      language: "Indonesia",
      viewCount: 118,
    },
    {
      catalogCode: "CAT-2026-0009",
      isbn: "978-623-104-552-0",
      title: "Algoritma Graf dan Optimasi Jaringan Logistik",
      author: "Reza Mahendra, M.Kom.",
      publisher: "Pustaka Informatika Bandung",
      publishYear: 2025,
      callNumber: "511.5 MAH a",
      categoryId: catBySlug.get("ilmu-komputer")!,
      format: "HYBRID" as const,
      totalCopies: 5,
      availableCopies: 5,
      ebookUrl: "https://arxiv.org/list/cs.DS/recent",
      synopsis:
        "Penerapan algoritma jalur terpendek, aliran maksimum, dan penjadwalan armada distribusi untuk menekan biaya pengiriman antarwilayah.",
      language: "Indonesia",
      viewCount: 105,
    },
    {
      catalogCode: "CAT-2026-0010",
      isbn: "978-602-378-619-6",
      title: "Psikologi Memori dan Kebiasaan Membaca Mendalam",
      author: "Dr. Laila Nurhasanah",
      publisher: "Cendekia Humaniora",
      publishYear: 2024,
      callNumber: "153.12 NUR p",
      categoryId: catBySlug.get("filsafat-psikologi")!,
      format: "PHYSICAL" as const,
      totalCopies: 4,
      availableCopies: 4,
      synopsis:
        "Kajian eksperimental tentang perhatian berkelanjutan, pencatatan aktif, dan perbedaan retensi bacaan antara teks tercetak dan layar gawai.",
      language: "Indonesia",
      viewCount: 141,
    },
    {
      catalogCode: "CAT-2026-0011",
      isbn: "978-623-902-310-1",
      title: "Hukum Hak Cipta dan Repositori Terbuka di Perguruan Tinggi",
      author: "Dr. Haryo Setiawan, S.H., LL.M.",
      publisher: "Pustaka Hukum Akademika",
      publishYear: 2025,
      callNumber: "346.0482 SET h",
      categoryId: catBySlug.get("ilmu-sosial-ekonomi")!,
      format: "EBOOK" as const,
      totalCopies: 0,
      availableCopies: 0,
      ebookUrl: "https://creativecommons.org/licenses/",
      synopsis:
        "Ulasan regulasi hak cipta nasional, lisensi Creative Commons, batas pengutipan wajar, dan tata kelola publikasi tugas akhir pada repositori institusi.",
      language: "Indonesia",
      viewCount: 98,
    },
    {
      catalogCode: "CAT-2026-0012",
      isbn: "978-602-198-774-5",
      title: "Pengantar Biologi Konservasi Hutan Tropis",
      author: "Prof. Dr. Endang Triwahyuni",
      publisher: "Wana Ilmu Press",
      publishYear: 2023,
      callNumber: "577.34 TRI p",
      categoryId: catBySlug.get("sains-matematika")!,
      format: "PHYSICAL" as const,
      totalCopies: 4,
      availableCopies: 4,
      synopsis:
        "Pemetaan keanekaragaman hayati lahan gambut, koridor satwa, metode pemantauan tutupan tajuk, dan pemulihan habitat pascakebakaran.",
      language: "Indonesia",
      viewCount: 83,
    },
    {
      catalogCode: "CAT-2026-0013",
      isbn: "978-623-412-608-9",
      title: "Arsitektur Vernakular Tropis: Ventilasi Alami dan Material Lokal",
      author: "Ar. Dimas Pranoto, IAI",
      publisher: "Ruang Rupa Pustaka",
      publishYear: 2024,
      callNumber: "720.9598 PRA a",
      categoryId: catBySlug.get("seni-arsitektur")!,
      format: "PHYSICAL" as const,
      totalCopies: 3,
      availableCopies: 3,
      synopsis:
        "Dokumentasi terukur rumah panggung, atap tinggi, dan bukaan silang di Sumatra, Kalimantan, serta Sulawesi untuk meredam panas lembap tanpa pendingin mekanis.",
      language: "Indonesia",
      viewCount: 127,
    },
    {
      catalogCode: "CAT-2026-0014",
      isbn: "978-602-554-129-0",
      title: "Antologi Esai Sastra dan Kota-Kota Pesisir",
      author: "Taufik Hidayatullah (Ed.)",
      publisher: "Pustaka Aksara",
      publishYear: 2023,
      callNumber: "899.2214 HID a",
      categoryId: catBySlug.get("bahasa-sastra")!,
      format: "PHYSICAL" as const,
      totalCopies: 5,
      availableCopies: 5,
      synopsis:
        "Kumpulan dua belas esai dari penulis lintas daerah yang merekam bahasa keseharian, pasar ikan, dan perubahan sosial di kota pelabuhan Nusantara.",
      language: "Indonesia",
      viewCount: 71,
    },
    {
      catalogCode: "CAT-2026-0015",
      isbn: "978-623-661-084-4",
      title: "Rekayasa Perangkat Lunak dengan TypeScript Ketat",
      author: "Raka Adriansyah",
      publisher: "Pustaka Informatika Bandung",
      publishYear: 2026,
      callNumber: "005.133 ADR r",
      categoryId: catBySlug.get("ilmu-komputer")!,
      format: "HYBRID" as const,
      totalCopies: 6,
      availableCopies: 6,
      ebookUrl: "https://www.typescriptlang.org/docs/",
      synopsis:
        "Praktik pemodelan domain dengan sistem tipe statis, validasi batas runtime memakai Zod, pengujian kontrak API, dan pemeliharaan kode tim besar.",
      language: "Indonesia",
      viewCount: 204,
    },
    {
      catalogCode: "CAT-2026-0016",
      isbn: "978-602-773-402-8",
      title: "Manajemen Rantai Pasok Pangan Dingin",
      author: "Dr. Ir. Wahyu Santoso",
      publisher: "Teknika Press Surabaya",
      publishYear: 2024,
      callNumber: "658.7 SAN m",
      categoryId: catBySlug.get("teknologi-rekayasa")!,
      format: "EBOOK" as const,
      totalCopies: 0,
      availableCopies: 0,
      ebookUrl: "https://garuda.kemdikbud.go.id/",
      synopsis:
        "Standar suhu penyimpanan hasil perikanan dan hortikultura, pemantauan sensor jarak jauh, serta pencegahan susut mutu dari sentra produksi ke pasar kota.",
      language: "Indonesia",
      viewCount: 64,
    },
    {
      catalogCode: "CAT-2026-0017",
      isbn: "978-623-305-190-7",
      title: "Pengantar Linguistik Korpus Bahasa Indonesia",
      author: "Dr. Melati Kusumaningrum",
      publisher: "Pustaka Aksara",
      publishYear: 2025,
      callNumber: "499.221 KUS p",
      categoryId: catBySlug.get("bahasa-sastra")!,
      format: "HYBRID" as const,
      totalCopies: 3,
      availableCopies: 3,
      ebookUrl: "https://kbbi.kemdikbud.go.id/",
      synopsis:
        "Metode penghimpunan korpus teks berita dan karya ilmiah, anotasi kelas kata, serta pembacaan pola kolokasi kosakata bahasa Indonesia kontemporer.",
      language: "Indonesia",
      viewCount: 89,
    },
    {
      catalogCode: "CAT-2026-0018",
      isbn: "978-602-910-445-6",
      title: "Peta Kuno dan Catatan Perjalanan Ilmuwan Baghdad",
      author: "Hafizuddin Rahman, M.Hum.",
      publisher: "Arsip Maritim Nusantara",
      publishYear: 2025,
      callNumber: "911.567 RAH p",
      categoryId: catBySlug.get("sejarah-geografi")!,
      format: "PHYSICAL" as const,
      totalCopies: 2,
      availableCopies: 0,
      synopsis:
        "Menelusuri tradisi kartografi astronomi, penerjemahan manuskrip sains di Bayt al-Hikmah, dan jaringan perpustakaan umum pada masa keemasan ilmu pengetahuan.",
      language: "Indonesia",
      viewCount: 173,
    },
  ];

  for (const b of seedBooks) {
    await db.insert(books).values(b).onConflictDoNothing({ target: books.catalogCode });
  }

  const allBooks = await db.select().from(books);
  const bookByCode = new Map(allBooks.map((b) => [b.catalogCode, b]));

  const existingBanners = await db.select().from(banners);
  if (existingBanners.length === 0) {
    await db.insert(banners).values([
      {
        title: "Koleksi Buku Referensi Semester Genap 2026 Telah Tersedia",
        subtitle:
          "Lebih dari 320 judul baru bidang informatika, ekonomi publik, dan filsafat sains siap dipinjam di Ruang Baca Utama maupun diakses secara digital.",
        linkUrl: "/catalog?sort=newest",
        displayOrder: 1,
        isActive: true,
      },
      {
        title: "Layanan Reservasi Ruang Diskusi Kelompok Online",
        subtitle:
          "Anggota terdaftar dapat memesan Ruang Diskusi A, B, dan Studio Riset hingga 7 hari sebelumnya tanpa antre di meja layanan.",
        linkUrl: "/dashboard",
        displayOrder: 2,
        isActive: true,
      },
      {
        title: "Klinik Sitasi Zotero, APA 7, dan IEEE Setiap Rabu",
        subtitle:
          "Pustakawan referensi mendampingi penyusunan daftar pustaka tugas akhir dan artikel jurnal pukul 13.00-15.00 WIB di Lantai 2.",
        linkUrl: "/berita",
        displayOrder: 3,
        isActive: true,
      },
    ]);
  }

  const seedEvents = [
    {
      title: "Bedah Buku: Al-Farabi dan Klasifikasi Ilmu Pengetahuan",
      slug: "bedah-buku-alfarabi-klasifikasi-ilmu",
      description:
        "Diskusi terbuka bersama Prof. Ahmad Syafii M. membahas relevansi pemetaan disiplin ilmu klasik terhadap riset lintas bidang saat ini.",
      eventDate: new Date("2026-12-18T09:30:00+07:00"),
      location: "Auditorium Lantai 3, Al Farabi Open Library",
      status: "OPEN" as const,
      registrationUrl: "https://example.org/pendaftaran-bedah-buku-alfarabi",
    },
    {
      title: "Lokakarya Penelusuran Jurnal Terindeks & Manajemen Referensi",
      slug: "lokakarya-penelusuran-jurnal-referensi",
      description:
        "Sesi praktik langsung mencari literatur ilmiah di DOAJ, Garuda, dan SINTA serta menata sitasi otomatis untuk skripsi dan tesis.",
      eventDate: new Date("2026-12-22T13:00:00+07:00"),
      location: "Pojok Digital & Multimedia, Lantai 2",
      status: "OPEN" as const,
      registrationUrl: "https://example.org/lokakarya-referensi-2026",
    },
    {
      title: "Kelas Terbuka Audit Keamanan Aplikasi Web untuk Mahasiswa",
      slug: "kelas-terbuka-audit-keamanan-web",
      description:
        "Pengenalan praktik pengujian keamanan dasar bersama penulis buku Keamanan Aplikasi Web, Dian Kusumawardhani, M.T.",
      eventDate: new Date("2026-12-29T10:00:00+07:00"),
      location: "Ruang Diskusi Kelompok A, Lantai 2",
      status: "OPEN" as const,
      registrationUrl: "https://example.org/kelas-keamanan-web",
    },
    {
      title: "Pameran Arsip Peta Maritim Nusantara Abad ke-17",
      slug: "pameran-arsip-peta-maritim-nusantara",
      description:
        "Pameran reproduksi peta pelayaran dan naskah catatan pelabuhan dari koleksi langka Al Farabi Open Library.",
      eventDate: new Date("2026-11-20T09:00:00+07:00"),
      location: "Galeri Koleksi Langka, Lantai 1",
      status: "CLOSED" as const,
      registrationUrl: null,
    },
  ];

  for (const ev of seedEvents) {
    await db.insert(events).values(ev).onConflictDoNothing({ target: events.slug });
  }

  const seedNews = [
    {
      title: "Penambahan Jam Layanan Ruang Baca Utama Menjelang Pekan Ujian",
      slug: "penambahan-jam-layanan-pekan-ujian",
      excerpt:
        "Mulai 10 Desember 2026, Ruang Baca Utama dibuka hingga pukul 21.00 WIB pada hari Senin sampai Jumat.",
      content:
        "Untuk mendukung persiapan ujian akhir semester, Al Farabi Open Library memperpanjang jam buka Ruang Baca Utama di Lantai 1 menjadi pukul 08.00 hingga 21.00 WIB pada hari kerja. Layanan meja sirkulasi tetap melayani pengembalian mandiri hingga pukul 20.30 WIB.\n\nPengunjung diminta melakukan pindai kartu anggota QR pada gerbang masuk agar data okupansi ruang baca tercatat akurat. Kursi baca tambahan juga disediakan di sayap timur Lantai 2.",
      viewCount: 342,
      publishedAt: new Date("2026-12-06T09:00:00+07:00"),
      isPublished: true,
    },
    {
      title: "Integrasi Akses Katalog Terbuka dengan Repositori Garuda dan DOAJ",
      slug: "integrasi-akses-katalog-garuda-doaj",
      excerpt:
        "Anggota kini dapat menelusuri tautan langsung ke enam basis data jurnal terbuka dari halaman utama portal.",
      content:
        "Direktori E-Resources di portal Al Farabi Open Library telah diperbarui dengan tautan terverifikasi ke Garuda Kemdikbud, Perpusnas e-Resources, DOAJ, SINTA, IEEE Xplore Open, dan Repositori Al Farabi.\n\nSetiap akses ke koleksi e-book dari halaman detail katalog tercatat otomatis dalam statistik harian perpustakaan sehingga pengelola dapat memetakan kebutuhan langganan jurnal tahun berikutnya secara lebih tepat.",
      viewCount: 219,
      publishedAt: new Date("2026-12-04T14:15:00+07:00"),
      isPublished: true,
    },
    {
      title: "Kebijakan Baru Perpanjangan Mandiri dan Antrean Buku (Hold)",
      slug: "kebijakan-perpanjangan-mandiri-dan-antrean",
      excerpt:
        "Anggota dapat memperpanjang masa pinjam satu kali selama 7 hari langsung dari dasbor apabila buku belum terlambat.",
      content:
        "Mulai bulan ini, anggota tidak perlu datang ke meja sirkulasi untuk memperpanjang masa pinjam buku fisik. Cukup buka halaman Dasbor Anggota lalu klik tombol Perpanjang pada daftar pinjaman aktif.\n\nPerpanjangan berlaku otomatis selama buku tidak sedang melewati tanggal jatuh tempo dan tidak ada anggota lain yang mengantre (status HOLD) pada judul tersebut. Denda keterlambatan tetap dihitung Rp 1.000 per hari kalender.",
      viewCount: 287,
      publishedAt: new Date("2026-12-01T10:30:00+07:00"),
      isPublished: true,
    },
    {
      title: "Hasil Survei Kepuasan Pengunjung Triwulan IV 2026",
      slug: "hasil-survei-kepuasan-triwulan-iv-2026",
      excerpt:
        "Lebih dari 480 responden memberi masukan terkait pencahayaan ruang diskusi dan penambahan stopkontak meja baca.",
      content:
        "Terima kasih kepada 486 anggota yang telah mengisi Kotak Saran dan survei triwulan. Dua perbaikan utama yang segera dikerjakan bulan ini adalah penggantian lampu baca LED anti-silau di Ruang Referensi serta penambahan 24 titik daya listrik di meja baca bersama.\n\nRingkasan lengkap tindak lanjut usulan bahan pustaka dan perbaikan fasilitas dapat dipantau pada menu Layanan.",
      viewCount: 164,
      publishedAt: new Date("2026-11-26T11:00:00+07:00"),
      isPublished: true,
    },
    {
      title: "Peluncuran Kartu Anggota Digital Berbasis QR Code",
      slug: "peluncuran-kartu-anggota-digital-qr",
      excerpt:
        "Nomor anggota AF-YYYY-XXXX kini tampil sebagai kode QR di Dasbor Anggota untuk mempercepat proses check-in fisik.",
      content:
        "Pengunjung terdaftar tidak lagi wajib membawa kartu cetak untuk masuk ke zona baca atau meminjam koleksi di meja sirkulasi. Cukup tunjukkan Kartu Anggota QR dari Dasbor Anggota di layar ponsel Anda.\n\nPustakawan akan memindai atau memasukkan kode anggota tersebut untuk mencatat kunjungan fisik harian secara langsung.",
      viewCount: 198,
      publishedAt: new Date("2026-11-19T08:45:00+07:00"),
      isPublished: true,
    },
  ];

  for (const article of seedNews) {
    await db.insert(news).values(article).onConflictDoNothing({ target: news.slug });
  }

  const existingResources = await db.select().from(eResources);
  if (existingResources.length === 0) {
    await db.insert(eResources).values([
      {
        name: "Garuda Kemdikbud",
        category: "Jurnal Nasional",
        description: "Garba Rujukan Digital untuk publikasi ilmiah dan prosiding perguruan tinggi Indonesia.",
        logoText: "GRD",
        url: "https://garuda.kemdikbud.go.id",
        isActive: true,
        displayOrder: 1,
      },
      {
        name: "Perpusnas e-Resources",
        category: "Perpustakaan Nasional",
        description: "Koleksi buku elektronik, jurnal internasional, dan arsip digital Perpustakaan Nasional RI.",
        logoText: "PNRI",
        url: "https://e-resources.perpusnas.go.id",
        isActive: true,
        displayOrder: 2,
      },
      {
        name: "DOAJ Open Access",
        category: "Jurnal Internasional",
        description: "Direktori jurnal akses terbuka peer-reviewed dari seluruh dunia lintas disiplin ilmu.",
        logoText: "DOAJ",
        url: "https://doaj.org",
        isActive: true,
        displayOrder: 3,
      },
      {
        name: "SINTA Ristekdikti",
        category: "Indeks Riset",
        description: "Pemetaan sitasi, profil peneliti, dan peringkat akreditasi jurnal ilmiah nasional.",
        logoText: "SNTA",
        url: "https://sinta.kemdikbud.go.id",
        isActive: true,
        displayOrder: 4,
      },
      {
        name: "IEEE Xplore Open",
        category: "Teknik & Informatika",
        description: "Artikel akses terbuka bidang rekayasa elektro, komputasi, dan sistem komunikasi.",
        logoText: "IEEE",
        url: "https://ieeexplore.ieee.org",
        isActive: true,
        displayOrder: 5,
      },
      {
        name: "Open Library Archive",
        category: "Buku Digital",
        description: "Katalog bibliografi terbuka dan koleksi buku domain publik internasional.",
        logoText: "OLA",
        url: "https://openlibrary.org",
        isActive: true,
        displayOrder: 6,
      },
    ]);
  }

  const existingHours = await db.select().from(operationalHours);
  if (existingHours.length === 0) {
    await db.insert(operationalHours).values([
      {
        zoneName: "Ruang Baca Utama",
        locationLabel: "Gedung A, Lantai 1",
        dayType: "Senin - Sabtu",
        openTime: "08:00",
        closeTime: "21:00",
        isOpenOverride: null,
        displayOrder: 1,
      },
      {
        zoneName: "Ruang Referensi & Jurnal",
        locationLabel: "Gedung A, Lantai 2",
        dayType: "Senin - Jumat",
        openTime: "08:30",
        closeTime: "18:00",
        isOpenOverride: null,
        displayOrder: 2,
      },
      {
        zoneName: "Ruang Diskusi Kelompok",
        locationLabel: "Gedung B, Lantai 2",
        dayType: "Senin - Sabtu",
        openTime: "09:00",
        closeTime: "20:00",
        isOpenOverride: null,
        displayOrder: 3,
      },
      {
        zoneName: "Koleksi Langka & Naskah",
        locationLabel: "Gedung A, Lantai 1 Sayap Barat",
        dayType: "Senin - Jumat",
        openTime: "09:00",
        closeTime: "16:00",
        isOpenOverride: null,
        displayOrder: 4,
      },
      {
        zoneName: "Pojok Digital & Multimedia",
        locationLabel: "Gedung B, Lantai 1",
        dayType: "Senin - Sabtu",
        openTime: "08:00",
        closeTime: "20:30",
        isOpenOverride: null,
        displayOrder: 5,
      },
    ]);
  }

  const book1 = bookByCode.get("CAT-2026-0001");
  const book3 = bookByCode.get("CAT-2026-0003");
  const book8 = bookByCode.get("CAT-2026-0008");
  const book18 = bookByCode.get("CAT-2026-0018");

  const existingLoans = await db.select().from(loans);
  if (existingLoans.length === 0 && book1 && book3 && book8 && book18) {
    const now = new Date();
    const inTenDays = new Date(now.getTime() + 10 * 24 * 60 * 60 * 1000);
    const threeDaysAgo = new Date(now.getTime() - 3 * 24 * 60 * 60 * 1000);
    const tenDaysAgo = new Date(now.getTime() - 10 * 24 * 60 * 60 * 1000);
    const twentyDaysAgo = new Date(now.getTime() - 20 * 24 * 60 * 60 * 1000);

    await db.insert(loans).values([
      {
        loanCode: "LOAN-20261207-0001",
        userId: memberUser.id,
        bookId: book1.id,
        borrowedAt: now,
        dueAt: inTenDays,
        renewCount: 0,
        status: "BORROWED",
        fineAmount: 0,
        finePaid: false,
        processedBy: staffUser.id,
      },
      {
        loanCode: "LOAN-20261120-0001",
        userId: memberUser.id,
        bookId: book3.id,
        borrowedAt: twentyDaysAgo,
        dueAt: threeDaysAgo,
        returnedAt: now,
        renewCount: 0,
        status: "RETURNED",
        fineAmount: 3000,
        finePaid: true,
        processedBy: staffUser.id,
      },
      {
        loanCode: "LOAN-20261127-0001",
        userId: staffUser.id,
        bookId: book8.id,
        borrowedAt: tenDaysAgo,
        dueAt: inTenDays,
        renewCount: 0,
        status: "BORROWED",
        fineAmount: 0,
        finePaid: false,
        processedBy: adminUser.id,
      },
      {
        loanCode: "LOAN-20261207-0002",
        userId: memberUser.id,
        bookId: book18.id,
        borrowedAt: now,
        dueAt: inTenDays,
        renewCount: 0,
        status: "HOLD",
        fineAmount: 0,
        finePaid: false,
      },
    ]);
  }

  if (book1 && book3) {
    await db
      .insert(bookmarks)
      .values([
        { userId: memberUser.id, bookId: book1.id },
        { userId: memberUser.id, bookId: book3.id },
      ])
      .onConflictDoNothing();

    const existingViews = await db
      .select()
      .from(bookViews)
      .where(eq(bookViews.userId, memberUser.id));

    if (existingViews.length === 0) {
      await db.insert(bookViews).values([
        { userId: memberUser.id, bookId: book1.id },
        { userId: memberUser.id, bookId: book3.id },
      ]);
    }
  }

  const existingReservations = await db.select().from(roomReservations);
  if (existingReservations.length === 0) {
    await db.insert(roomReservations).values({
      reservationCode: "RES-20261207-0001",
      userId: memberUser.id,
      roomName: "Ruang Diskusi Kelompok A",
      reservationDate: "2026-12-09",
      startTime: "10:00",
      endTime: "12:00",
      purpose: "Diskusi kelompok perancangan basis data mata kuliah Sistem Informasi",
      status: "APPROVED",
    });
  }

  const existingRequests = await db.select().from(bookRequests);
  if (existingRequests.length === 0) {
    await db.insert(bookRequests).values({
      userId: memberUser.id,
      requesterName: memberUser.fullName,
      bookTitle: "Designing Data-Intensive Applications (Edisi Terbaru)",
      author: "Martin Kleppmann",
      publisher: "O'Reilly Media",
      reason: "Diperlukan sebagai referensi utama mata kuliah sistem terdistribusi dan proyek akhir.",
      status: "REVIEWED",
    });
  }

  const existingSuggestions = await db.select().from(suggestions);
  if (existingSuggestions.length === 0) {
    await db.insert(suggestions).values({
      userId: memberUser.id,
      senderName: memberUser.fullName,
      category: "Fasilitas Ruang Baca",
      message: "Mohon penambahan rak penyimpanan tas dekat pintu masuk Ruang Referensi Lantai 2.",
      status: "READ",
    });
  }

  const existingVisits = await db.select().from(dailyVisits);
  if (existingVisits.length === 0) {
    const now = new Date();
    await db.insert(dailyVisits).values([
      {
        userId: memberUser.id,
        memberCode: memberUser.memberCode,
        visitType: "PHYSICAL_CHECKIN",
        zoneName: "Ruang Baca Utama",
        visitedAt: now,
      },
      {
        userId: null,
        memberCode: "AF-2026-0012",
        visitType: "PHYSICAL_CHECKIN",
        zoneName: "Ruang Baca Utama",
        visitedAt: now,
      },
      {
        userId: null,
        memberCode: "AF-2026-0018",
        visitType: "PHYSICAL_CHECKIN",
        zoneName: "Ruang Referensi & Jurnal",
        visitedAt: now,
      },
      {
        userId: null,
        memberCode: "AF-2026-0024",
        visitType: "PHYSICAL_CHECKIN",
        zoneName: "Ruang Diskusi Kelompok",
        visitedAt: now,
      },
      {
        userId: memberUser.id,
        memberCode: memberUser.memberCode,
        visitType: "DIGITAL_ACCESS",
        zoneName: "Pojok Digital & Multimedia",
        visitedAt: now,
      },
      {
        userId: null,
        memberCode: null,
        visitType: "DIGITAL_ACCESS",
        zoneName: "Pojok Digital & Multimedia",
        visitedAt: now,
      },
    ]);
  }

  console.log("Seed Al Farabi Open Library selesai dengan sukses.");
  process.exit(0);
}

seed().catch((err) => {
  console.error("Gagal menjalankan seed:", err);
  process.exit(1);
});

