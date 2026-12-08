import { config as loadEnv } from "dotenv";
import { Pool } from "@neondatabase/serverless";

loadEnv({ path: ".env.local" });
loadEnv();

async function applyV150() {
  const url = process.env.DATABASE_URL?.trim();
  if (!url) throw new Error("DATABASE_URL tidak ditemukan.");

  const pool = new Pool({ connectionString: url });

  try {
    await pool.query(`
      ALTER TABLE "e_resources"
      ADD COLUMN IF NOT EXISTS "logo_url" text;
    `);

    await pool.query(`
      ALTER TABLE "site_settings"
      ADD COLUMN IF NOT EXISTS "footer_tagline" text NOT NULL DEFAULT 'Perpustakaan Terbuka & Repositori Pengetahuan Digital',
      ADD COLUMN IF NOT EXISTS "footer_description" text NOT NULL DEFAULT 'Menyediakan akses koleksi tercetak, buku elektronik, jurnal terbuka, serta ruang baca dan diskusi bagi mahasiswa, peneliti, dan masyarakat umum.',
      ADD COLUMN IF NOT EXISTS "footer_address" text NOT NULL DEFAULT 'Jl. Cendekia No. 42, Gedung Perpustakaan Pusat, Jakarta',
      ADD COLUMN IF NOT EXISTS "footer_email" text NOT NULL DEFAULT 'layanan@alfarabi.lib',
      ADD COLUMN IF NOT EXISTS "footer_phone" text NOT NULL DEFAULT '(021) 5082-4190',
      ADD COLUMN IF NOT EXISTS "footer_copyright" text NOT NULL DEFAULT 'Al Farabi Open Library. Seluruh hak cipta dilindungi.',
      ADD COLUMN IF NOT EXISTS "footer_note" text NOT NULL DEFAULT 'Open Library & Digital Repository Portal';
    `);

    const check = await pool.query(`
      SELECT table_name, column_name
      FROM information_schema.columns
      WHERE table_schema = 'public'
        AND (
          (table_name = 'e_resources' AND column_name = 'logo_url')
          OR (table_name = 'site_settings' AND column_name LIKE 'footer_%')
        )
      ORDER BY table_name, column_name;
    `);

    console.log(
      "Kolom v1.5.0 terpasang di Neon:",
      check.rows.map((r) => `${r.table_name}.${r.column_name}`).join(", ")
    );
  } finally {
    await pool.end();
  }
}

applyV150().catch((err) => {
  console.error("Gagal menerapkan migrasi v1.5.0:", err);
  process.exit(1);
});

