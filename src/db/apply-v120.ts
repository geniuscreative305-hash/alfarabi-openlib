import { config as loadEnv } from "dotenv";
import { Pool } from "@neondatabase/serverless";

loadEnv({ path: ".env.local" });
loadEnv();

async function applyV120() {
  const url = process.env.DATABASE_URL?.trim();
  if (!url) {
    throw new Error("DATABASE_URL tidak ditemukan.");
  }

  const pool = new Pool({ connectionString: url });

  try {
    await pool.query(`
      DO $$ BEGIN
        CREATE TYPE "public"."academic_work_status" AS ENUM('PENDING', 'REVISION', 'APPROVED', 'REJECTED');
      EXCEPTION
        WHEN duplicate_object THEN NULL;
      END $$;
    `);

    await pool.query(`
      DO $$ BEGIN
        CREATE TYPE "public"."academic_work_type" AS ENUM('SKRIPSI', 'TUGAS_AKHIR', 'MAKALAH', 'ARTIKEL_JURNAL', 'PROSIDING', 'MODUL', 'LAINNYA');
      EXCEPTION
        WHEN duplicate_object THEN NULL;
      END $$;
    `);

    await pool.query(`
      CREATE TABLE IF NOT EXISTS "academic_works" (
        "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
        "work_code" text NOT NULL UNIQUE,
        "user_id" uuid NOT NULL REFERENCES "public"."users"("id") ON DELETE restrict,
        "author_name" text NOT NULL,
        "author_nim" text,
        "prodi" text DEFAULT '' NOT NULL,
        "semester" text DEFAULT '' NOT NULL,
        "work_type" "academic_work_type" DEFAULT 'SKRIPSI' NOT NULL,
        "title" text NOT NULL,
        "abstract" text NOT NULL,
        "keywords" text DEFAULT '' NOT NULL,
        "advisor" text DEFAULT '' NOT NULL,
        "publish_year" integer NOT NULL,
        "file_url" text NOT NULL,
        "cover_url" text,
        "status" "academic_work_status" DEFAULT 'PENDING' NOT NULL,
        "reviewer_note" text DEFAULT '' NOT NULL,
        "reviewed_by" uuid REFERENCES "public"."users"("id") ON DELETE set null,
        "reviewed_at" timestamp with time zone,
        "view_count" integer DEFAULT 0 NOT NULL,
        "download_count" integer DEFAULT 0 NOT NULL,
        "created_at" timestamp with time zone DEFAULT now() NOT NULL,
        "updated_at" timestamp with time zone DEFAULT now() NOT NULL,
        "deleted_at" timestamp with time zone
      );
    `);

    await pool.query(`
      CREATE TABLE IF NOT EXISTS "site_settings" (
        "id" integer PRIMARY KEY DEFAULT 1 NOT NULL,
        "site_name" text DEFAULT 'Al Farabi Open Library' NOT NULL,
        "site_tagline" text DEFAULT 'Open Library' NOT NULL,
        "site_description" text DEFAULT 'Katalog terbuka, repositori buku digital, layanan sirkulasi mandiri, dan reservasi ruang baca Al Farabi Open Library.' NOT NULL,
        "logo_url" text,
        "favicon_url" text,
        "updated_by" uuid REFERENCES "public"."users"("id") ON DELETE set null,
        "updated_at" timestamp with time zone DEFAULT now() NOT NULL
      );
    `);

    await pool.query(`CREATE INDEX IF NOT EXISTS "academic_works_status_idx" ON "academic_works" USING btree ("status");`);
    await pool.query(`CREATE INDEX IF NOT EXISTS "academic_works_user_idx" ON "academic_works" USING btree ("user_id");`);
    await pool.query(`CREATE INDEX IF NOT EXISTS "academic_works_title_idx" ON "academic_works" USING btree ("title");`);
    await pool.query(`CREATE INDEX IF NOT EXISTS "academic_works_year_idx" ON "academic_works" USING btree ("publish_year");`);

    await pool.query(`
      INSERT INTO "site_settings" ("id") VALUES (1) ON CONFLICT ("id") DO NOTHING;
    `);

    const check = await pool.query(`
      SELECT table_name FROM information_schema.tables
      WHERE table_schema = 'public' AND table_name IN ('academic_works', 'site_settings')
      ORDER BY table_name;
    `);

    console.log("Tabel v1.2.0 terpasang di Neon:", check.rows.map((r) => r.table_name).join(", "));
  } finally {
    await pool.end();
  }
}

applyV120().catch((err) => {
  console.error("Gagal menerapkan migrasi v1.2.0:", err);
  process.exit(1);
});

