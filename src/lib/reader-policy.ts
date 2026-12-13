export const STANDARD_ONLY_WORK_TYPES = new Set<string>([
  "SKRIPSI",
  "TESIS",
  "DISERTASI",
]);

const THESIS_KEYWORDS = ["skripsi", "tesis", "disertasi"];

export function isThesisAcademicWork(workType: string | null | undefined): boolean {
  if (!workType) return false;
  return STANDARD_ONLY_WORK_TYPES.has(workType.toUpperCase());
}

export function isStandardOnlyBookCategory(
  categoryName?: string | null,
  categorySlug?: string | null
): boolean {
  const combined = `${categoryName ?? ""} ${categorySlug ?? ""}`.toLowerCase();
  return THESIS_KEYWORDS.some((kw) => combined.includes(kw));
}

export function canUseFlipbookForBook(params: {
  format: "PHYSICAL" | "EBOOK" | "HYBRID";
  ebookUrl: string | null;
  categoryName?: string | null;
  categorySlug?: string | null;
}): boolean {
  if (params.format !== "EBOOK" && params.format !== "HYBRID") {
    return false;
  }
  if (!params.ebookUrl || !params.ebookUrl.trim()) {
    return false;
  }
  if (isStandardOnlyBookCategory(params.categoryName, params.categorySlug)) {
    return false;
  }
  return true;
}

export function canUseFlipbookForWork(workType: string | null | undefined): boolean {
  return !isThesisAcademicWork(workType);
}

