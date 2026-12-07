import { config as loadEnv } from "dotenv";
import { Pool } from "@neondatabase/serverless";

loadEnv({ path: ".env.local" });
loadEnv();

async function applyV130() {
  const url = process.env.DATABASE_URL?.trim();
  if (!url) throw new Error("DATABASE_URL tidak ditemukan.");

  const pool = new Pool({ connectionString: url });

  try {
    await pool.query(`ALTER TYPE "public"."academic_work_type" ADD VALUE IF NOT EXISTS 'TESIS';`);
    await pool.query(`ALTER TYPE "public"."academic_work_type" ADD VALUE IF NOT EXISTS 'DISERTASI';`);

    await pool.query(`
      ALTER TABLE "academic_works"
      ADD COLUMN IF NOT EXISTS "ai_resume" jsonb,
      ADD COLUMN IF NOT EXISTS "ai_resume_generated_at" timestamp with time zone;
    `);

    await pool.query(`
      CREATE TABLE IF NOT EXISTS "academic_work_files" (
        "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
        "work_id" uuid NOT NULL REFERENCES "public"."academic_works"("id") ON DELETE cascade,
        "section_code" text NOT NULL,
        "section_label" text NOT NULL,
        "file_name" text NOT NULL,
        "file_url" text NOT NULL,
        "sort_order" integer DEFAULT 0 NOT NULL,
        "download_count" integer DEFAULT 0 NOT NULL,
        "created_at" timestamp with time zone DEFAULT now() NOT NULL
      );
    `);

    await pool.query(`
      CREATE INDEX IF NOT EXISTS "academic_work_files_work_order_idx"
      ON "academic_work_files" USING btree ("work_id", "sort_order");
    `);

    await pool.query(`
      CREATE TABLE IF NOT EXISTS "work_comparisons" (
        "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
        "source_work_id" uuid NOT NULL REFERENCES "public"."academic_works"("id") ON DELETE cascade,
        "target_work_id" uuid NOT NULL REFERENCES "public"."academic_works"("id") ON DELETE cascade,
        "user_id" uuid REFERENCES "public"."users"("id") ON DELETE set null,
        "comparison" jsonb NOT NULL,
        "provider_mode" text DEFAULT 'LOCAL' NOT NULL,
        "created_at" timestamp with time zone DEFAULT now() NOT NULL
      );
    `);

    await pool.query(`
      CREATE INDEX IF NOT EXISTS "work_comparisons_source_idx"
      ON "work_comparisons" USING btree ("source_work_id", "created_at");
    `);

    const check = await pool.query(`
      SELECT table_name FROM information_schema.tables
      WHERE table_schema = 'public' AND table_name IN ('academic_work_files', 'work_comparisons')
      ORDER BY table_name;
    `);
    console.log("Tabel v1.3.0 terpasang di Neon:", check.rows.map((r) => r.table_name).join(", "));
  } finally {
    await pool.end();
  }
}

applyV130().catch((err) => {
  console.error("Gagal menerapkan migrasi v1.3.0:", err);
  process.exit(1);
});

