import type { WorkAiComparison, WorkAiResume } from "@/db/schema";
import { getWorkTypeLabel } from "./work-labels";

interface WorkSummaryInput {
  title: string;
  authorName: string;
  prodi: string;
  workType: string;
  publishYear: number;
  advisor: string;
  keywords: string;
  abstract: string;
}

type ProviderMode = "GEMINI" | "GATEWAY" | "OPENAI" | "LOCAL";

function extractJsonObject<T>(raw: string): T | null {
  const cleaned = raw
    .replace(/^```json\s*/i, "")
    .replace(/^```\s*/i, "")
    .replace(/```\s*$/i, "")
    .trim();
  const start = cleaned.indexOf("{");
  const end = cleaned.lastIndexOf("}");
  if (start === -1 || end === -1 || end <= start) return null;
  try {
    return JSON.parse(cleaned.slice(start, end + 1)) as T;
  } catch {
    return null;
  }
}

async function callConfiguredLlmJson<T>(
  systemPrompt: string,
  userPrompt: string
): Promise<{ data: T; providerMode: ProviderMode } | null> {
  const gatewayKey = process.env.AI_GATEWAY_API_KEY?.trim();
  const geminiKey = process.env.GEMINI_API_KEY?.trim();
  const openaiKey = process.env.OPENAI_API_KEY?.trim();

  if (gatewayKey) {
    try {
      const res = await fetch("https://ai-gateway.vercel.sh/v1/chat/completions", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${gatewayKey}`,
        },
        body: JSON.stringify({
          model: "google/gemini-2.5-flash",
          temperature: 0.3,
          response_format: { type: "json_object" },
          messages: [
            { role: "system", content: systemPrompt },
            { role: "user", content: userPrompt },
          ],
        }),
      });
      if (res.ok) {
        const json = (await res.json()) as {
          choices?: Array<{ message?: { content?: string } }>;
        };
        const content = json.choices?.[0]?.message?.content ?? "";
        const parsed = extractJsonObject<T>(content);
        if (parsed) return { data: parsed, providerMode: "GATEWAY" };
      }
    } catch (err) {
      console.error("[work-ai] Vercel AI Gateway fallback:", err);
    }
  }

  if (geminiKey) {
    try {
      const res = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${encodeURIComponent(
          geminiKey
        )}`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            systemInstruction: { parts: [{ text: systemPrompt }] },
            contents: [{ role: "user", parts: [{ text: userPrompt }] }],
            generationConfig: {
              temperature: 0.3,
              responseMimeType: "application/json",
            },
          }),
        }
      );
      if (res.ok) {
        const json = (await res.json()) as {
          candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
        };
        const content = json.candidates?.[0]?.content?.parts?.[0]?.text ?? "";
        const parsed = extractJsonObject<T>(content);
        if (parsed) return { data: parsed, providerMode: "GEMINI" };
      }
    } catch (err) {
      console.error("[work-ai] Gemini fallback:", err);
    }
  }

  if (openaiKey) {
    try {
      const res = await fetch("https://api.openai.com/v1/chat/completions", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${openaiKey}`,
        },
        body: JSON.stringify({
          model: "gpt-4o-mini",
          temperature: 0.3,
          response_format: { type: "json_object" },
          messages: [
            { role: "system", content: systemPrompt },
            { role: "user", content: userPrompt },
          ],
        }),
      });
      if (res.ok) {
        const json = (await res.json()) as {
          choices?: Array<{ message?: { content?: string } }>;
        };
        const content = json.choices?.[0]?.message?.content ?? "";
        const parsed = extractJsonObject<T>(content);
        if (parsed) return { data: parsed, providerMode: "OPENAI" };
      }
    } catch (err) {
      console.error("[work-ai] OpenAI fallback:", err);
    }
  }

  return null;
}

function splitSentences(text: string): string[] {
  return text
    .replace(/\s+/g, " ")
    .split(/(?<=[.!?])\s+/)
    .map((s) => s.trim())
    .filter((s) => s.length > 15);
}

function buildLocalResume(work: WorkSummaryInput): WorkAiResume {
  const sentences = splitSentences(work.abstract);
  const methodSentence =
    sentences.find((s) =>
      /(metode|pendekatan|kuantitatif|kualitatif|sampel|kuesioner|wawancara|observasi|eksperimen|analisis|pls|spss|wawancara|studi kasus)/i.test(
        s
      )
    ) ??
    sentences[1] ??
    `Penelitian disusun dalam bentuk ${getWorkTypeLabel(work.workType)} pada bidang ${work.prodi || "akademik"}.`;

  const findingSentences = sentences.filter((s) =>
    /(hasil|menunjukkan|membuktikan|berpengaruh|signifikan|meningkat|menghasilkan|ditemukan|kesimpulan)/i.test(
      s
    )
  );

  const keyFindings =
    findingSentences.length > 0
      ? findingSentences.slice(0, 3)
      : sentences.slice(Math.max(1, sentences.length - 2));

  const keywordsText = work.keywords
    ? ` Fokus bahasan terkait kata kunci: ${work.keywords}.`
    : "";

  return {
    summary:
      sentences.slice(0, 2).join(" ") ||
      `${work.title} merupakan ${getWorkTypeLabel(work.workType)} karya ${work.authorName} (${work.publishYear}).`,
    objective:
      sentences[0] ??
      `Mengkaji topik "${work.title}" dalam lingkup ${work.prodi || "keilmuan terkait"}.`,
    methodology: methodSentence,
    keyFindings:
      keyFindings.length > 0
        ? keyFindings
        : [`Menyajikan pembahasan terstruktur atas "${work.title}" sesuai abstrak naskah.`],
    contribution: `Memberikan rujukan akademik bagi peneliti dan mahasiswa di ${work.prodi || "lingkungan kampus"} (${work.publishYear}).${keywordsText}`,
    providerMode: "LOCAL",
  };
}

function tokenizeKeywords(work: WorkSummaryInput): Set<string> {
  const stopWords = new Set([
    "yang",
    "dan",
    "pada",
    "dari",
    "untuk",
    "dengan",
    "dalam",
    "atau",
    "terhadap",
    "melalui",
    "studi",
    "kasus",
    "pengaruh",
    "analisis",
    "sistem",
    "penelitian",
    "adalah",
    "oleh",
    "sebagai",
    "bahwa",
  ]);
  const raw = `${work.title} ${work.keywords} ${work.abstract}`
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, " ")
    .split(/\s+/)
    .filter((t) => t.length >= 4 && !stopWords.has(t));
  return new Set(raw);
}

function buildLocalComparison(
  source: WorkSummaryInput,
  target: WorkSummaryInput
): WorkAiComparison {
  const srcTokens = tokenizeKeywords(source);
  const tgtTokens = tokenizeKeywords(target);
  const overlap = Array.from(srcTokens).filter((t) => tgtTokens.has(t)).slice(0, 8);

  const sameProdi =
    source.prodi.trim().toLowerCase() === target.prodi.trim().toLowerCase() && Boolean(source.prodi);
  const sameType = source.workType === target.workType;

  const similarities: string[] = [];
  if (sameProdi) {
    similarities.push(`Keduanya berasal dari rumpun program studi yang sama (${source.prodi}).`);
  }
  if (sameType) {
    similarities.push(
      `Keduanya berbentuk ${getWorkTypeLabel(source.workType)} dalam repositori ilmiah kampus.`
    );
  }
  if (overlap.length > 0) {
    similarities.push(`Memiliki irisan istilah dan tema utama: ${overlap.join(", ")}.`);
  } else {
    similarities.push(
      "Keduanya berkontribusi pada pengayaan referensi ilmiah di Al Farabi Open Library dengan pendekatan analitis."
    );
  }

  const differences: string[] = [
    `Karya A ("${source.title}", ${source.publishYear}) ditulis oleh ${source.authorName}, sedangkan Karya B ("${target.title}", ${target.publishYear}) ditulis oleh ${target.authorName}.`,
  ];
  if (!sameProdi) {
    differences.push(
      `Berbeda fokus program studi: Karya A di ${source.prodi || "-"} dan Karya B di ${target.prodi || "-"}.`
    );
  }
  if (source.publishYear !== target.publishYear) {
    differences.push(
      `Rentang waktu penerbitan terpaut ${Math.abs(source.publishYear - target.publishYear)} tahun (${source.publishYear} vs ${target.publishYear}).`
    );
  }

  const srcMethod =
    splitSentences(source.abstract).find((s) =>
      /(metode|pendekatan|kuantitatif|kualitatif|sampel|analisis|eksperimen|studi kasus)/i.test(s)
    ) ?? `Mengacu pada abstrak Karya A (${getWorkTypeLabel(source.workType)}).`;
  const tgtMethod =
    splitSentences(target.abstract).find((s) =>
      /(metode|pendekatan|kuantitatif|kualitatif|sampel|analisis|eksperimen|studi kasus)/i.test(s)
    ) ?? `Mengacu pada abstrak Karya B (${getWorkTypeLabel(target.workType)}).`;

  return {
    overview: `Perbandingan antara "${source.title}" (${source.publishYear}) dan "${target.title}" (${target.publishYear}) menunjukkan ${
      overlap.length >= 3 ? "keterkaitan tema yang cukup erat" : "perbedaan sudut pandang dan konteks kajian"
    } yang dapat saling melengkapi sebagai tinjauan pustaka.`,
    similarities,
    differences,
    methodologyComparison: `Karya A: ${srcMethod} Sementara Karya B: ${tgtMethod}`,
    researchGap: `Penelitian lanjutan dapat menggabungkan variabel atau temuan dari kedua karya (${source.publishYear} dan ${target.publishYear}) pada objek studi terbaru untuk menguji konsistensi hasil.`,
    providerMode: "LOCAL",
  };
}

export async function generateWorkResume(work: WorkSummaryInput): Promise<WorkAiResume> {
  const systemPrompt =
    "Anda adalah asisten pustakawan akademik berbahasa Indonesia. Buat resume terstruktur berdasarkan metadata dan abstrak karya ilmiah secara objektif tanpa mengarang data yang tidak ada di teks. Kembalikan JSON valid dengan kunci: summary (string), objective (string), methodology (string), keyFindings (array 2-4 string), contribution (string).";

  const userPrompt = `Jenis: ${getWorkTypeLabel(work.workType)}
Judul: ${work.title}
Penulis: ${work.authorName}
Program Studi: ${work.prodi}
Tahun: ${work.publishYear}
Kata Kunci: ${work.keywords}
Abstrak:
${work.abstract}`;

  const llm = await callConfiguredLlmJson<Omit<WorkAiResume, "providerMode">>(
    systemPrompt,
    userPrompt
  );

  if (
    llm &&
    typeof llm.data.summary === "string" &&
    typeof llm.data.objective === "string" &&
    Array.isArray(llm.data.keyFindings)
  ) {
    return {
      summary: llm.data.summary.trim(),
      objective: llm.data.objective.trim(),
      methodology: String(llm.data.methodology ?? "").trim(),
      keyFindings: llm.data.keyFindings.map((x) => String(x).trim()).filter(Boolean).slice(0, 5),
      contribution: String(llm.data.contribution ?? "").trim(),
      providerMode: llm.providerMode,
    };
  }

  return buildLocalResume(work);
}

export async function generateWorkComparison(
  source: WorkSummaryInput,
  target: WorkSummaryInput
): Promise<WorkAiComparison> {
  const systemPrompt =
    "Anda adalah asisten pustakawan riset berbahasa Indonesia. Bandingkan dua karya ilmiah secara objektif berdasarkan metadata dan abstraknya tanpa mengarang angka/fakta baru. Kembalikan JSON valid dengan kunci: overview (string), similarities (array 2-4 string), differences (array 2-4 string), methodologyComparison (string), researchGap (string).";

  const userPrompt = `KARYA A:
Judul: ${source.title} (${source.publishYear})
Jenis: ${getWorkTypeLabel(source.workType)} | Prodi: ${source.prodi} | Penulis: ${source.authorName}
Kata Kunci: ${source.keywords}
Abstrak A:
${source.abstract}

KARYA B:
Judul: ${target.title} (${target.publishYear})
Jenis: ${getWorkTypeLabel(target.workType)} | Prodi: ${target.prodi} | Penulis: ${target.authorName}
Kata Kunci: ${target.keywords}
Abstrak B:
${target.abstract}`;

  const llm = await callConfiguredLlmJson<Omit<WorkAiComparison, "providerMode">>(
    systemPrompt,
    userPrompt
  );

  if (
    llm &&
    typeof llm.data.overview === "string" &&
    Array.isArray(llm.data.similarities) &&
    Array.isArray(llm.data.differences)
  ) {
    return {
      overview: llm.data.overview.trim(),
      similarities: llm.data.similarities.map((x) => String(x).trim()).filter(Boolean).slice(0, 5),
      differences: llm.data.differences.map((x) => String(x).trim()).filter(Boolean).slice(0, 5),
      methodologyComparison: String(llm.data.methodologyComparison ?? "").trim(),
      researchGap: String(llm.data.researchGap ?? "").trim(),
      providerMode: llm.providerMode,
    };
  }

  return buildLocalComparison(source, target);
}

