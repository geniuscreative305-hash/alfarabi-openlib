import { and, count, desc, eq, gte, isNull, sql } from "drizzle-orm";
import { unstable_cache } from "next/cache";
import { dbRead } from "@/db";
import { academicWorks, books, bookViews, categories } from "@/db/schema";
import { CACHE_TAGS } from "@/lib/queries";

export interface PopularTopic {
  label: string;
  query: string;
  href: string;
  source: "keyword" | "category" | "book" | "fallback";
}

const FALLBACK_TOPICS: PopularTopic[] = [
  { label: "Koleksi Terbaru", query: "", href: "/catalog", source: "fallback" },
  { label: "E-Book Digital", query: "", href: "/catalog?format=EBOOK", source: "fallback" },
  { label: "Karya Ilmiah", query: "", href: "/karya", source: "fallback" },
  { label: "Terpopuler", query: "", href: "/catalog?sort=popular", source: "fallback" },
  { label: "Tersedia Sekarang", query: "", href: "/catalog?availableOnly=1", source: "fallback" },
];

const STOP_WORDS = new Set([
  "dan",
  "atau",
  "yang",
  "untuk",
  "pada",
  "dari",
  "dalam",
  "dengan",
  "studi",
  "kasus",
  "analisis",
  "pengaruh",
  "implementasi",
  "sistem",
  "berbasis",
  "tentang",
  "sebagai",
  "terhadap",
  "the",
  "and",
  "for",
  "with",
  "from",
]);

/**
 * Removes leading classification prefixes such as "000 - ", "297.1 - ", or "300: "
 * so topic chips read naturally.
 */
export function stripClassificationPrefix(raw: string): string {
  return raw
    .trim()
    .replace(/^[A-Za-z0-9.\-_/]{1,12}\s*[-–—:]\s+/, "")
    .replace(/\s+/g, " ")
    .trim();
}

function normalizeTopicKey(label: string): string {
  return label
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}

function toCleanTitleCase(raw: string): string {
  const cleaned = raw.trim().replace(/\s+/g, " ");
  if (!cleaned) return "";
  // Preserve acronyms or already mixed-case terms (e.g., "PostgreSQL", "UI/UX", "Al-Farabi")
  if (/[A-Z]/.test(cleaned) && /[a-z]/.test(cleaned)) {
    return cleaned;
  }
  return cleaned
    .split(" ")
    .map((word) => {
      if (word.length <= 2 && /^[A-Z0-9]+$/.test(word)) return word;
      return word.charAt(0).toUpperCase() + word.slice(1).toLowerCase();
    })
    .join(" ");
}

async function computePopularTopics(limitCount = 5): Promise<PopularTopic[]> {
  const thirtyDaysAgo = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000);

  const [categoryStats, recentCategoryViews, approvedWorks, topBooks] = await Promise.all([
    dbRead
      .select({
        id: categories.id,
        name: categories.name,
        slug: categories.slug,
        ddcCode: categories.ddcCode,
        bookCount: count(books.id),
        totalViews: sql<number>`COALESCE(SUM(${books.viewCount}), 0)::int`,
      })
      .from(books)
      .innerJoin(categories, eq(books.categoryId, categories.id))
      .where(isNull(books.deletedAt))
      .groupBy(categories.id, categories.name, categories.slug, categories.ddcCode)
      .orderBy(desc(count(books.id)), desc(sql`COALESCE(SUM(${books.viewCount}), 0)`))
      .limit(12),
    dbRead
      .select({
        categoryId: books.categoryId,
        recentViews: count(bookViews.id),
      })
      .from(bookViews)
      .innerJoin(books, eq(bookViews.bookId, books.id))
      .where(and(isNull(books.deletedAt), gte(bookViews.viewedAt, thirtyDaysAgo)))
      .groupBy(books.categoryId),
    dbRead
      .select({
        keywords: academicWorks.keywords,
        viewCount: academicWorks.viewCount,
        downloadCount: academicWorks.downloadCount,
      })
      .from(academicWorks)
      .where(and(eq(academicWorks.status, "APPROVED"), isNull(academicWorks.deletedAt)))
      .orderBy(desc(academicWorks.viewCount), desc(academicWorks.downloadCount))
      .limit(80),
    dbRead
      .select({
        title: books.title,
        viewCount: books.viewCount,
      })
      .from(books)
      .where(isNull(books.deletedAt))
      .orderBy(desc(books.viewCount), desc(books.createdAt))
      .limit(20),
  ]);

  // If BOTH catalog books and academic works are completely empty, return safe fallback
  if (categoryStats.length === 0 && approvedWorks.length === 0 && topBooks.length === 0) {
    return FALLBACK_TOPICS.slice(0, limitCount);
  }

  // 1. Score recurring keywords from approved academic works
  const keywordScores = new Map<
    string,
    { label: string; score: number; frequency: number }
  >();

  for (const work of approvedWorks) {
    if (!work.keywords) continue;
    const rawTags = work.keywords
      .split(/[,;|]+/)
      .map((t) => stripClassificationPrefix(t))
      .filter((t) => t.length >= 3 && t.length <= 32);

    const seenInWork = new Set<string>();
    const engagementBoost = 1 + Math.min(20, (work.viewCount ?? 0) + (work.downloadCount ?? 0) * 2);

    for (const tag of rawTags) {
      const words = tag.split(/\s+/);
      if (words.length > 4) continue;
      const key = normalizeTopicKey(tag);
      if (!key || STOP_WORDS.has(key) || seenInWork.has(key)) continue;
      seenInWork.add(key);

      const prev = keywordScores.get(key);
      if (prev) {
        prev.frequency += 1;
        prev.score += 12 + engagementBoost;
      } else {
        keywordScores.set(key, {
          label: toCleanTitleCase(tag),
          frequency: 1,
          score: 12 + engagementBoost,
        });
      }
    }
  }

  const rankedKeywords = Array.from(keywordScores.values()).sort((a, b) => {
    if (b.frequency !== a.frequency) return b.frequency - a.frequency;
    return b.score - a.score;
  });

  // 2. Score categories with active collections + recent views
  const recentViewMap = new Map<number, number>();
  for (const row of recentCategoryViews) {
    recentViewMap.set(row.categoryId, Number(row.recentViews) || 0);
  }

  const rankedCategories = categoryStats
    .map((cat) => {
      const cleanName = stripClassificationPrefix(cat.name);
      const recentViews = recentViewMap.get(cat.id) ?? 0;
      const score = Number(cat.bookCount) * 15 + Number(cat.totalViews) + recentViews * 3;
      return {
        label: cleanName,
        slug: cat.slug,
        score,
      };
    })
    .filter((c) => c.label.length >= 2)
    .sort((a, b) => b.score - a.score);

  // 3. Merge cleanly: prioritize top keywords (up to 3 when categories exist) + top categories
  const selected: PopularTopic[] = [];
  const usedKeys = new Set<string>();

  const pushUnique = (topic: PopularTopic) => {
    const key = normalizeTopicKey(topic.label);
    if (!key || usedKeys.has(key) || selected.length >= limitCount) return;
    usedKeys.add(key);
    selected.push(topic);
  };

  const keywordQuota =
    rankedCategories.length >= 2 ? Math.min(3, limitCount) : limitCount;

  for (const kw of rankedKeywords) {
    if (selected.length >= keywordQuota) break;
    pushUnique({
      label: kw.label,
      query: kw.label,
      href: `/karya?q=${encodeURIComponent(kw.label)}`,
      source: "keyword",
    });
  }

  for (const cat of rankedCategories) {
    if (selected.length >= limitCount) break;
    pushUnique({
      label: cat.label,
      query: cat.label,
      href: `/catalog?category=${encodeURIComponent(cat.slug)}`,
      source: "category",
    });
  }

  // Fill remaining slots with additional keywords if categories were fewer than needed
  for (const kw of rankedKeywords) {
    if (selected.length >= limitCount) break;
    pushUnique({
      label: kw.label,
      query: kw.label,
      href: `/karya?q=${encodeURIComponent(kw.label)}`,
      source: "keyword",
    });
  }

  // Fill remaining slots from top viewed active book titles (short concise phrase)
  for (const b of topBooks) {
    if (selected.length >= limitCount) break;
    const shortPhrase = b.title
      .split(/[:–—|(-]/)[0]
      ?.trim()
      .split(/\s+/)
      .slice(0, 3)
      .join(" ");
    if (!shortPhrase || shortPhrase.length < 3 || shortPhrase.length > 32) continue;
    pushUnique({
      label: shortPhrase,
      query: shortPhrase,
      href: `/catalog?q=${encodeURIComponent(shortPhrase)}`,
      source: "book",
    });
  }

  return selected.slice(0, limitCount);
}

export const getPopularTopics = unstable_cache(
  async (limitCount = 5): Promise<PopularTopic[]> => {
    try {
      return await computePopularTopics(limitCount);
    } catch (err) {
      console.error("[getPopularTopics] Error:", err);
      return FALLBACK_TOPICS.slice(0, limitCount);
    }
  },
  ["popular-topics-v1"],
  {
    revalidate: 120,
    tags: [CACHE_TAGS.books, CACHE_TAGS.works],
  }
);

