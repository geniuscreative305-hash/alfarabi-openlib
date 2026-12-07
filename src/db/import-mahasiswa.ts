import { config as loadEnv } from "dotenv";
import fs from "fs";

loadEnv({ path: ".env.local" });
loadEnv();
import path from "path";
import bcrypt from "bcryptjs";
import { getDb } from "./index";
import { users } from "./schema";

export const DEFAULT_STUDENT_PASSWORD = "12345678";

interface MinimalStudentRecord {
  nim: string;
  prodi: string;
  semester: string;
}

const PRODI_LABEL_MAP: Record<string, string> = {
  "1": "PIAUD",
  "2": "MPI",
  "3": "BKPI",
  "4": "MBS",
  "5": "HKI",
  "Prodi 1": "PIAUD",
  "Prodi 2": "MPI",
  "Prodi 3": "BKPI",
  "Prodi 4": "MBS",
  "Prodi 5": "HKI",
};

const BLOCKED_PLACEHOLDER_NIMS = new Set(["11500000000000"]);

function formatProdiLabel(code: string): string {
  const clean = code.trim();
  return PRODI_LABEL_MAP[clean] ?? (clean ? `Prodi ${clean}` : "Prodi -");
}

function computeSemesterLabel(tahunMasuk: string): string {
  const year = Number.parseInt(tahunMasuk.trim(), 10);
  if (Number.isNaN(year) || year < 2015 || year > 2035) {
    return "Semester 1";
  }
  const nowYear = new Date().getFullYear();
  const sem = Math.min(14, Math.max(1, (nowYear - year) * 2 + 1));
  return `Semester ${sem}`;
}

/**
 * Minimal SQL tuple parser khusus tabel `as_mahasiswa` phpMyAdmin.
 * Hanya mengekstrak 3 kolom: NIM (index 6), kode_program_studi (index 1), tahun_masuk (index 69).
 * Data PII lain diabaikan sepenuhnya.
 */
function parseAsMahasiswaSql(sqlText: string): {
  records: MinimalStudentRecord[];
  skipped: string[];
} {
  const records: MinimalStudentRecord[] = [];
  const skipped: string[] = [];
  const seenNimCounts = new Map<string, number>();
  const rawExtracted: Array<{ nim: string; prodi: string; semester: string }> = [];

  const insertBlockRegex = /INSERT INTO `as_mahasiswa`[^;]*?VALUES\s*([\s\S]*?);/gi;
  let blockMatch: RegExpExecArray | null;

  while ((blockMatch = insertBlockRegex.exec(sqlText)) !== null) {
    const valuesSection = blockMatch[1];
    const tuples = splitSqlTuples(valuesSection);

    for (const tuple of tuples) {
      const fields = splitTupleFields(tuple);
      if (fields.length < 70) continue;

      const prodiCode = unquoteSql(fields[1]);
      const rawNim = unquoteSql(fields[6]).trim();
      const rawName = unquoteSql(fields[9]).trim();
      const tahunMasuk = unquoteSql(fields[69]).trim();

      if (!rawNim) {
        skipped.push(`NIM kosong (prodi=${prodiCode})`);
        continue;
      }
      if (BLOCKED_PLACEHOLDER_NIMS.has(rawNim)) {
        skipped.push(`NIM placeholder diblokir: ${rawNim}`);
        continue;
      }
      if (!rawName || rawName === "RT Probe" || rawName === "ANABHA1") {
        skipped.push(`Baris uji/nama kosong dilewati: ${rawNim}`);
        continue;
      }

      seenNimCounts.set(rawNim, (seenNimCounts.get(rawNim) ?? 0) + 1);
      rawExtracted.push({
        nim: rawNim,
        prodi: formatProdiLabel(prodiCode),
        semester: computeSemesterLabel(tahunMasuk),
      });
    }
  }

  const emitted = new Set<string>();
  for (const item of rawExtracted) {
    if ((seenNimCounts.get(item.nim) ?? 0) > 1) {
      if (!emitted.has(item.nim)) {
        skipped.push(`NIM duplikat di dump dilewati: ${item.nim}`);
        emitted.add(item.nim);
      }
      continue;
    }
    records.push(item);
  }

  return { records, skipped };
}

function splitSqlTuples(section: string): string[] {
  const tuples: string[] = [];
  let inString = false;
  let escapeNext = false;
  let depth = 0;
  let start = -1;

  for (let i = 0; i < section.length; i += 1) {
    const ch = section[i];
    if (escapeNext) {
      escapeNext = false;
      continue;
    }
    if (inString) {
      if (ch === "\\") {
        escapeNext = true;
      } else if (ch === "'") {
        if (section[i + 1] === "'") {
          i += 1;
        } else {
          inString = false;
        }
      }
      continue;
    }
    if (ch === "'") {
      inString = true;
    } else if (ch === "(") {
      if (depth === 0) start = i + 1;
      depth += 1;
    } else if (ch === ")") {
      depth -= 1;
      if (depth === 0 && start !== -1) {
        tuples.push(section.slice(start, i));
        start = -1;
      }
    }
  }

  return tuples;
}

function splitTupleFields(tuple: string): string[] {
  const fields: string[] = [];
  let inString = false;
  let escapeNext = false;
  let start = 0;

  for (let i = 0; i < tuple.length; i += 1) {
    const ch = tuple[i];
    if (escapeNext) {
      escapeNext = false;
      continue;
    }
    if (inString) {
      if (ch === "\\") {
        escapeNext = true;
      } else if (ch === "'") {
        if (tuple[i + 1] === "'") {
          i += 1;
        } else {
          inString = false;
        }
      }
      continue;
    }
    if (ch === "'") {
      inString = true;
    } else if (ch === ",") {
      fields.push(tuple.slice(start, i).trim());
      start = i + 1;
    }
  }

  fields.push(tuple.slice(start).trim());
  return fields;
}

function unquoteSql(token: string): string {
  const trimmed = token.trim();
  if (trimmed.toUpperCase() === "NULL") return "";
  if (trimmed.startsWith("'") && trimmed.endsWith("'")) {
    return trimmed
      .slice(1, -1)
      .replace(/\\'/g, "'")
      .replace(/''/g, "'")
      .replace(/\\t/g, "\t")
      .replace(/\\n/g, "\n");
  }
  return trimmed;
}

async function runImport() {
  const argPath = process.argv[2];
  const defaultJsonPath = path.resolve(process.cwd(), "data/mahasiswa-minimal.json");
  const targetPath = argPath ? path.resolve(process.cwd(), argPath) : defaultJsonPath;

  if (!fs.existsSync(targetPath)) {
    throw new Error(
      `File sumber tidak ditemukan di: ${targetPath}. Sediakan data/mahasiswa-minimal.json atau arahkan ke file .sql.`
    );
  }

  let records: MinimalStudentRecord[] = [];
  let skipped: string[] = [];

  if (targetPath.toLowerCase().endsWith(".sql")) {
    const rawSql = fs.readFileSync(targetPath, "utf8");
    const parsed = parseAsMahasiswaSql(rawSql);
    records = parsed.records;
    skipped = parsed.skipped;
  } else {
    const rawJson = fs.readFileSync(targetPath, "utf8");
    const parsed = JSON.parse(rawJson) as MinimalStudentRecord[];
    records = parsed
      .map((item) => {
        const rawProdi = String(item.prodi ?? "").trim();
        return {
          nim: String(item.nim ?? "").trim(),
          prodi: PRODI_LABEL_MAP[rawProdi] ?? (rawProdi || "-"),
          semester: String(item.semester ?? "").trim() || "Semester 1",
        };
      })
      .filter((item) => Boolean(item.nim) && !BLOCKED_PLACEHOLDER_NIMS.has(item.nim));
  }

  console.log(`Memproses ${records.length} data mahasiswa minimal (nim, pass, prodi, semester)...`);
  if (skipped.length > 0) {
    console.log(`Dilewati ${skipped.length} baris anomali:`);
    for (const note of skipped.slice(0, 15)) {
      console.log(`  - ${note}`);
    }
  }

  const defaultHash = await bcrypt.hash(DEFAULT_STUDENT_PASSWORD, 12);
  const db = getDb();

  let insertedCount = 0;
  let existingCount = 0;

  const chunkSize = 50;
  for (let i = 0; i < records.length; i += chunkSize) {
    const batch = records.slice(i, i + chunkSize).map((item) => ({
      memberCode: item.nim,
      nim: item.nim,
      username: item.nim.toLowerCase(),
      email: `${item.nim.toLowerCase()}@mahasiswa.alfarabi.lib`,
      fullName: `Mahasiswa ${item.nim}`,
      prodi: item.prodi,
      semester: item.semester,
      passwordHash: defaultHash,
      mustChangePassword: true,
      role: "MEMBER" as const,
      status: "ACTIVE" as const,
    }));

    const inserted = await db
      .insert(users)
      .values(batch)
      .onConflictDoNothing()
      .returning({ id: users.id });

    insertedCount += inserted.length;
    existingCount += batch.length - inserted.length;
  }

  console.log(
    `Impor selesai: ${insertedCount} mahasiswa baru ditambahkan, ${existingCount} sudah ada sebelumnya.`
  );
  console.log(
    `Kata sandi awal seluruh akun baru: "${DEFAULT_STUDENT_PASSWORD}" (mustChangePassword = true).`
  );
  process.exit(0);
}

runImport().catch((err) => {
  console.error("Gagal menjalankan impor mahasiswa:", err);
  process.exit(1);
});

