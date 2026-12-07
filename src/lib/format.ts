export const JAKARTA_TIMEZONE = "Asia/Jakarta";
export const FINE_PER_DAY_IDR = 1000;
export const DEFAULT_LOAN_DAYS = 14;
export const RENEWAL_DAYS = 7;

export function getJakartaParts(date: Date = new Date()): {
  year: string;
  month: string;
  day: string;
  hour: string;
  minute: string;
  weekday: string;
  dateYmd: string;
  timeHHmm: string;
} {
  const formatter = new Intl.DateTimeFormat("en-GB", {
    timeZone: JAKARTA_TIMEZONE,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    weekday: "short",
    hour12: false,
  });

  const parts = formatter.formatToParts(date);
  const pick = (type: Intl.DateTimeFormatPartTypes) =>
    parts.find((p) => p.type === type)?.value ?? "";

  const year = pick("year");
  const month = pick("month");
  const day = pick("day");
  const hour = pick("hour") === "24" ? "00" : pick("hour");
  const minute = pick("minute");
  const weekday = pick("weekday");

  return {
    year,
    month,
    day,
    hour,
    minute,
    weekday,
    dateYmd: `${year}-${month}-${day}`,
    timeHHmm: `${hour}:${minute}`,
  };
}

export function getJakartaTodayRange(): { startUtc: Date; endUtc: Date; dateYmd: string } {
  const { dateYmd } = getJakartaParts(new Date());
  const startUtc = new Date(`${dateYmd}T00:00:00+07:00`);
  const endUtc = new Date(`${dateYmd}T23:59:59.999+07:00`);
  return { startUtc, endUtc, dateYmd };
}

export function isZoneOpenNow(params: {
  openTime: string;
  closeTime: string;
  dayType: string;
  isOpenOverride: boolean | null;
}): boolean {
  if (params.isOpenOverride === true) return true;
  if (params.isOpenOverride === false) return false;

  const { weekday, timeHHmm } = getJakartaParts(new Date());
  const normalizedDay = params.dayType.toLowerCase();

  if (weekday === "Sun" && !normalizedDay.includes("minggu") && !normalizedDay.includes("setiap")) {
    return false;
  }
  if (weekday === "Sat" && normalizedDay.includes("jumat") && !normalizedDay.includes("sabtu")) {
    return false;
  }

  return timeHHmm >= params.openTime && timeHHmm < params.closeTime;
}

export function formatDateId(dateInput: Date | string): string {
  const date = typeof dateInput === "string" ? new Date(dateInput) : dateInput;
  if (Number.isNaN(date.getTime())) return "-";
  return new Intl.DateTimeFormat("id-ID", {
    timeZone: JAKARTA_TIMEZONE,
    day: "numeric",
    month: "short",
    year: "numeric",
  }).format(date);
}

export function formatDateTimeId(dateInput: Date | string): string {
  const date = typeof dateInput === "string" ? new Date(dateInput) : dateInput;
  if (Number.isNaN(date.getTime())) return "-";
  return (
    new Intl.DateTimeFormat("id-ID", {
      timeZone: JAKARTA_TIMEZONE,
      day: "numeric",
      month: "short",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
      hour12: false,
    }).format(date) + " WIB"
  );
}

export function formatRupiah(amount: number): string {
  return new Intl.NumberFormat("id-ID", {
    style: "currency",
    currency: "IDR",
    maximumFractionDigits: 0,
  }).format(amount);
}

export function calculateOverdueDays(dueAt: Date, referenceDate: Date = new Date()): number {
  const diffMs = referenceDate.getTime() - dueAt.getTime();
  if (diffMs <= 0) return 0;
  return Math.ceil(diffMs / (24 * 60 * 60 * 1000));
}

export function calculateOverdueFine(dueAt: Date, referenceDate: Date = new Date()): number {
  return calculateOverdueDays(dueAt, referenceDate) * FINE_PER_DAY_IDR;
}

export function formatBookFormatLabel(format: "PHYSICAL" | "EBOOK" | "HYBRID"): string {
  switch (format) {
    case "PHYSICAL":
      return "Fisik";
    case "EBOOK":
      return "E-Book";
    case "HYBRID":
      return "Hybrid";
  }
}

export function generateCitation(
  book: {
    title: string;
    author: string;
    publisher: string;
    publishYear: number;
    isbn?: string | null;
  },
  style: "APA" | "IEEE" | "MLA"
): string {
  const cleanAuthor = book.author.trim();
  const cleanTitle = book.title.trim();
  const cleanPublisher = book.publisher.trim();
  const year = book.publishYear;

  if (style === "APA") {
    return `${cleanAuthor}. (${year}). ${cleanTitle}. ${cleanPublisher}.`;
  }
  if (style === "IEEE") {
    return `${cleanAuthor}, ${cleanTitle}. ${cleanPublisher}, ${year}.`;
  }
  return `${cleanAuthor}. ${cleanTitle}. ${cleanPublisher}, ${year}.`;
}

