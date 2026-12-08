import { sql } from "drizzle-orm";
import {
  boolean,
  check,
  date,
  index,
  integer,
  jsonb,
  pgEnum,
  pgTable,
  serial,
  text,
  timestamp,
  uniqueIndex,
  uuid,
} from "drizzle-orm/pg-core";

export const userRoleEnum = pgEnum("user_role", ["ADMIN", "STAFF", "MEMBER"]);
export const userStatusEnum = pgEnum("user_status", ["ACTIVE", "SUSPENDED"]);
export const bookFormatEnum = pgEnum("book_format", ["PHYSICAL", "EBOOK", "HYBRID"]);
export const loanStatusEnum = pgEnum("loan_status", ["BORROWED", "RETURNED", "OVERDUE", "HOLD"]);
export const reservationStatusEnum = pgEnum("reservation_status", [
  "PENDING",
  "APPROVED",
  "REJECTED",
  "CANCELLED",
]);
export const bookRequestStatusEnum = pgEnum("book_request_status", [
  "PENDING",
  "REVIEWED",
  "APPROVED",
  "REJECTED",
]);
export const suggestionStatusEnum = pgEnum("suggestion_status", ["NEW", "READ", "RESOLVED"]);
export const eventStatusEnum = pgEnum("event_status", ["OPEN", "CLOSED"]);
export const visitTypeEnum = pgEnum("visit_type", ["PHYSICAL_CHECKIN", "DIGITAL_ACCESS"]);
export const academicWorkTypeEnum = pgEnum("academic_work_type", [
  "SKRIPSI",
  "TESIS",
  "DISERTASI",
  "TUGAS_AKHIR",
  "MAKALAH",
  "ARTIKEL_JURNAL",
  "PROSIDING",
  "MODUL",
  "LAINNYA",
]);
export const academicWorkStatusEnum = pgEnum("academic_work_status", [
  "PENDING",
  "REVISION",
  "APPROVED",
  "REJECTED",
]);

export const users = pgTable(
  "users",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    memberCode: text("member_code").notNull().unique(),
    nim: text("nim").unique(),
    username: text("username").notNull().unique(),
    email: text("email").notNull().unique(),
    fullName: text("full_name").notNull(),
    prodi: text("prodi"),
    semester: text("semester"),
    passwordHash: text("password_hash").notNull(),
    mustChangePassword: boolean("must_change_password").notNull().default(false),
    role: userRoleEnum("role").notNull().default("MEMBER"),
    status: userStatusEnum("status").notNull().default("ACTIVE"),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
    deletedAt: timestamp("deleted_at", { withTimezone: true }),
  },
  (table) => [
    index("users_role_status_idx").on(table.role, table.status),
    index("users_member_code_idx").on(table.memberCode),
    index("users_nim_idx").on(table.nim),
  ]
);

export const sessions = pgTable(
  "sessions",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    tokenHash: text("token_hash").notNull().unique(),
    ipAddress: text("ip_address"),
    userAgent: text("user_agent"),
    expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
    revokedAt: timestamp("revoked_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [
    index("sessions_user_id_idx").on(table.userId),
    index("sessions_expires_at_idx").on(table.expiresAt),
  ]
);

export const rateLimits = pgTable("rate_limits", {
  key: text("key").primaryKey(),
  attempts: integer("attempts").notNull().default(0),
  windowStart: timestamp("window_start", { withTimezone: true }).defaultNow().notNull(),
  lockedUntil: timestamp("locked_until", { withTimezone: true }),
});

export const categories = pgTable("categories", {
  id: serial("id").primaryKey(),
  name: text("name").notNull(),
  slug: text("slug").notNull().unique(),
  ddcCode: text("ddc_code").notNull(),
  description: text("description").notNull().default(""),
});

export const books = pgTable(
  "books",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    catalogCode: text("catalog_code").notNull().unique(),
    isbn: text("isbn").notNull().default(""),
    title: text("title").notNull(),
    author: text("author").notNull(),
    publisher: text("publisher").notNull(),
    publishYear: integer("publish_year").notNull(),
    callNumber: text("call_number").notNull(),
    categoryId: integer("category_id")
      .notNull()
      .references(() => categories.id, { onDelete: "restrict" }),
    format: bookFormatEnum("format").notNull().default("PHYSICAL"),
    totalCopies: integer("total_copies").notNull().default(1),
    availableCopies: integer("available_copies").notNull().default(1),
    coverUrl: text("cover_url"),
    ebookUrl: text("ebook_url"),
    synopsis: text("synopsis").notNull().default(""),
    language: text("language").notNull().default("Indonesia"),
    viewCount: integer("view_count").notNull().default(0),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
    deletedAt: timestamp("deleted_at", { withTimezone: true }),
  },
  (table) => [
    index("books_title_idx").on(table.title),
    index("books_author_idx").on(table.author),
    index("books_catalog_code_idx").on(table.catalogCode),
    index("books_category_id_idx").on(table.categoryId),
    check("books_total_copies_non_negative", sql`${table.totalCopies} >= 0`),
    check("books_available_copies_non_negative", sql`${table.availableCopies} >= 0`),
    check("books_available_lte_total", sql`${table.availableCopies} <= ${table.totalCopies}`),
  ]
);

export const bookViews = pgTable(
  "book_views",
  {
    id: serial("id").primaryKey(),
    userId: uuid("user_id").references(() => users.id, { onDelete: "set null" }),
    bookId: uuid("book_id")
      .notNull()
      .references(() => books.id, { onDelete: "cascade" }),
    viewedAt: timestamp("viewed_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [
    index("book_views_user_viewed_idx").on(table.userId, table.viewedAt),
    index("book_views_book_id_idx").on(table.bookId),
  ]
);

export const bookmarks = pgTable(
  "bookmarks",
  {
    id: serial("id").primaryKey(),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    bookId: uuid("book_id")
      .notNull()
      .references(() => books.id, { onDelete: "cascade" }),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [uniqueIndex("bookmarks_user_book_unique").on(table.userId, table.bookId)]
);

export const loans = pgTable(
  "loans",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    loanCode: text("loan_code").notNull().unique(),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "restrict" }),
    bookId: uuid("book_id")
      .notNull()
      .references(() => books.id, { onDelete: "restrict" }),
    borrowedAt: timestamp("borrowed_at", { withTimezone: true }).defaultNow().notNull(),
    dueAt: timestamp("due_at", { withTimezone: true }).notNull(),
    returnedAt: timestamp("returned_at", { withTimezone: true }),
    renewCount: integer("renew_count").notNull().default(0),
    status: loanStatusEnum("status").notNull().default("BORROWED"),
    fineAmount: integer("fine_amount").notNull().default(0),
    finePaid: boolean("fine_paid").notNull().default(false),
    processedBy: uuid("processed_by").references(() => users.id, { onDelete: "set null" }),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [
    index("loans_user_status_idx").on(table.userId, table.status),
    index("loans_book_status_idx").on(table.bookId, table.status),
    index("loans_borrowed_at_idx").on(table.borrowedAt),
    check("loans_renew_count_non_negative", sql`${table.renewCount} >= 0`),
    check("loans_fine_amount_non_negative", sql`${table.fineAmount} >= 0`),
  ]
);

export const roomReservations = pgTable(
  "room_reservations",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    reservationCode: text("reservation_code").notNull().unique(),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    roomName: text("room_name").notNull(),
    reservationDate: date("reservation_date").notNull(),
    startTime: text("start_time").notNull(),
    endTime: text("end_time").notNull(),
    purpose: text("purpose").notNull(),
    status: reservationStatusEnum("status").notNull().default("PENDING"),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [
    index("room_res_room_date_idx").on(table.roomName, table.reservationDate),
    index("room_res_user_idx").on(table.userId),
  ]
);

export const bookRequests = pgTable(
  "book_requests",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    userId: uuid("user_id").references(() => users.id, { onDelete: "set null" }),
    requesterName: text("requester_name").notNull(),
    bookTitle: text("book_title").notNull(),
    author: text("author").notNull(),
    publisher: text("publisher").notNull().default(""),
    reason: text("reason").notNull(),
    status: bookRequestStatusEnum("status").notNull().default("PENDING"),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [index("book_requests_status_idx").on(table.status)]
);

export const suggestions = pgTable(
  "suggestions",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    userId: uuid("user_id").references(() => users.id, { onDelete: "set null" }),
    senderName: text("sender_name").notNull(),
    category: text("category").notNull(),
    message: text("message").notNull(),
    status: suggestionStatusEnum("status").notNull().default("NEW"),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [index("suggestions_status_idx").on(table.status)]
);

export const banners = pgTable(
  "banners",
  {
    id: serial("id").primaryKey(),
    title: text("title").notNull(),
    subtitle: text("subtitle").notNull().default(""),
    imageUrl: text("image_url"),
    linkUrl: text("link_url"),
    displayOrder: integer("display_order").notNull().default(0),
    isActive: boolean("is_active").notNull().default(true),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [index("banners_active_order_idx").on(table.isActive, table.displayOrder)]
);

export const events = pgTable(
  "events",
  {
    id: serial("id").primaryKey(),
    title: text("title").notNull(),
    slug: text("slug").notNull().unique(),
    description: text("description").notNull(),
    posterUrl: text("poster_url"),
    eventDate: timestamp("event_date", { withTimezone: true }).notNull(),
    location: text("location").notNull(),
    status: eventStatusEnum("status").notNull().default("OPEN"),
    registrationUrl: text("registration_url"),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [index("events_date_idx").on(table.eventDate)]
);

export const news = pgTable(
  "news",
  {
    id: serial("id").primaryKey(),
    title: text("title").notNull(),
    slug: text("slug").notNull().unique(),
    excerpt: text("excerpt").notNull(),
    content: text("content").notNull(),
    imageUrl: text("image_url"),
    viewCount: integer("view_count").notNull().default(0),
    publishedAt: timestamp("published_at", { withTimezone: true }).defaultNow().notNull(),
    isPublished: boolean("is_published").notNull().default(true),
  },
  (table) => [index("news_published_idx").on(table.isPublished, table.publishedAt)]
);

export const eResources = pgTable(
  "e_resources",
  {
    id: serial("id").primaryKey(),
    name: text("name").notNull(),
    category: text("category").notNull(),
    description: text("description").notNull().default(""),
    logoText: text("logo_text").notNull(),
    logoUrl: text("logo_url"),
    url: text("url").notNull(),
    isActive: boolean("is_active").notNull().default(true),
    displayOrder: integer("display_order").notNull().default(0),
  },
  (table) => [index("e_resources_active_order_idx").on(table.isActive, table.displayOrder)]
);

export const operationalHours = pgTable(
  "operational_hours",
  {
    id: serial("id").primaryKey(),
    zoneName: text("zone_name").notNull(),
    locationLabel: text("location_label").notNull(),
    dayType: text("day_type").notNull(),
    openTime: text("open_time").notNull(),
    closeTime: text("close_time").notNull(),
    isOpenOverride: boolean("is_open_override"),
    displayOrder: integer("display_order").notNull().default(0),
  },
  (table) => [index("operational_hours_order_idx").on(table.displayOrder)]
);

export const dailyVisits = pgTable(
  "daily_visits",
  {
    id: serial("id").primaryKey(),
    userId: uuid("user_id").references(() => users.id, { onDelete: "set null" }),
    memberCode: text("member_code"),
    visitType: visitTypeEnum("visit_type").notNull(),
    zoneName: text("zone_name").notNull(),
    visitedAt: timestamp("visited_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [
    index("daily_visits_visited_at_idx").on(table.visitedAt),
    index("daily_visits_type_zone_idx").on(table.visitType, table.zoneName),
  ]
);

export const auditLogs = pgTable(
  "audit_logs",
  {
    id: serial("id").primaryKey(),
    actorId: uuid("actor_id").references(() => users.id, { onDelete: "set null" }),
    action: text("action").notNull(),
    targetType: text("target_type").notNull(),
    targetId: text("target_id").notNull(),
    metadata: jsonb("metadata").$type<Record<string, unknown>>().default({}).notNull(),
    ipAddress: text("ip_address"),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [
    index("audit_logs_created_at_idx").on(table.createdAt),
    index("audit_logs_actor_action_idx").on(table.actorId, table.action),
  ]
);

export interface WorkAiResume {
  summary: string;
  objective: string;
  methodology: string;
  keyFindings: string[];
  contribution: string;
  providerMode: "GEMINI" | "GATEWAY" | "OPENAI" | "LOCAL";
}

export interface WorkAiComparison {
  overview: string;
  similarities: string[];
  differences: string[];
  methodologyComparison: string;
  researchGap: string;
  providerMode: "GEMINI" | "GATEWAY" | "OPENAI" | "LOCAL";
}

export const academicWorks = pgTable(
  "academic_works",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    workCode: text("work_code").notNull().unique(),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "restrict" }),
    authorName: text("author_name").notNull(),
    authorNim: text("author_nim"),
    prodi: text("prodi").notNull().default(""),
    semester: text("semester").notNull().default(""),
    workType: academicWorkTypeEnum("work_type").notNull().default("SKRIPSI"),
    title: text("title").notNull(),
    abstract: text("abstract").notNull(),
    keywords: text("keywords").notNull().default(""),
    advisor: text("advisor").notNull().default(""),
    publishYear: integer("publish_year").notNull(),
    fileUrl: text("file_url").notNull(),
    coverUrl: text("cover_url"),
    status: academicWorkStatusEnum("status").notNull().default("PENDING"),
    reviewerNote: text("reviewer_note").notNull().default(""),
    reviewedBy: uuid("reviewed_by").references(() => users.id, { onDelete: "set null" }),
    reviewedAt: timestamp("reviewed_at", { withTimezone: true }),
    aiResume: jsonb("ai_resume").$type<WorkAiResume | null>(),
    aiResumeGeneratedAt: timestamp("ai_resume_generated_at", { withTimezone: true }),
    viewCount: integer("view_count").notNull().default(0),
    downloadCount: integer("download_count").notNull().default(0),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
    deletedAt: timestamp("deleted_at", { withTimezone: true }),
  },
  (table) => [
    index("academic_works_status_idx").on(table.status),
    index("academic_works_user_idx").on(table.userId),
    index("academic_works_title_idx").on(table.title),
    index("academic_works_year_idx").on(table.publishYear),
  ]
);

export const academicWorkFiles = pgTable(
  "academic_work_files",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    workId: uuid("work_id")
      .notNull()
      .references(() => academicWorks.id, { onDelete: "cascade" }),
    sectionCode: text("section_code").notNull(),
    sectionLabel: text("section_label").notNull(),
    fileName: text("file_name").notNull(),
    fileUrl: text("file_url").notNull(),
    sortOrder: integer("sort_order").notNull().default(0),
    downloadCount: integer("download_count").notNull().default(0),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [index("academic_work_files_work_order_idx").on(table.workId, table.sortOrder)]
);

export const workComparisons = pgTable(
  "work_comparisons",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    sourceWorkId: uuid("source_work_id")
      .notNull()
      .references(() => academicWorks.id, { onDelete: "cascade" }),
    targetWorkId: uuid("target_work_id")
      .notNull()
      .references(() => academicWorks.id, { onDelete: "cascade" }),
    userId: uuid("user_id").references(() => users.id, { onDelete: "set null" }),
    comparison: jsonb("comparison").$type<WorkAiComparison>().notNull(),
    providerMode: text("provider_mode").notNull().default("LOCAL"),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [index("work_comparisons_source_idx").on(table.sourceWorkId, table.createdAt)]
);

export const siteSettings = pgTable("site_settings", {
  id: integer("id").primaryKey().default(1),
  siteName: text("site_name").notNull().default("Al Farabi Open Library"),
  siteTagline: text("site_tagline").notNull().default("Open Library"),
  siteDescription: text("site_description")
    .notNull()
    .default(
      "Katalog terbuka, repositori buku digital, layanan sirkulasi mandiri, dan reservasi ruang baca Al Farabi Open Library."
    ),
  logoUrl: text("logo_url"),
  faviconUrl: text("favicon_url"),
  footerTagline: text("footer_tagline")
    .notNull()
    .default("Perpustakaan Terbuka & Repositori Pengetahuan Digital"),
  footerDescription: text("footer_description")
    .notNull()
    .default(
      "Menyediakan akses koleksi tercetak, buku elektronik, jurnal terbuka, serta ruang baca dan diskusi bagi mahasiswa, peneliti, dan masyarakat umum."
    ),
  footerAddress: text("footer_address")
    .notNull()
    .default("Jl. Cendekia No. 42, Gedung Perpustakaan Pusat, Jakarta"),
  footerEmail: text("footer_email").notNull().default("layanan@alfarabi.lib"),
  footerPhone: text("footer_phone").notNull().default("(021) 5082-4190"),
  footerCopyright: text("footer_copyright")
    .notNull()
    .default("Al Farabi Open Library. Seluruh hak cipta dilindungi."),
  footerNote: text("footer_note")
    .notNull()
    .default("Open Library & Digital Repository Portal"),
  updatedBy: uuid("updated_by").references(() => users.id, { onDelete: "set null" }),
  updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
});

export type User = typeof users.$inferSelect;
export type Book = typeof books.$inferSelect;
export type Category = typeof categories.$inferSelect;
export type Loan = typeof loans.$inferSelect;
export type RoomReservation = typeof roomReservations.$inferSelect;
export type BookRequest = typeof bookRequests.$inferSelect;
export type Suggestion = typeof suggestions.$inferSelect;
export type Banner = typeof banners.$inferSelect;
export type LibraryEvent = typeof events.$inferSelect;
export type NewsArticle = typeof news.$inferSelect;
export type EResource = typeof eResources.$inferSelect;
export type OperationalHour = typeof operationalHours.$inferSelect;
export type AuditLog = typeof auditLogs.$inferSelect;
export type AcademicWork = typeof academicWorks.$inferSelect;
export type AcademicWorkFile = typeof academicWorkFiles.$inferSelect;
export type WorkComparison = typeof workComparisons.$inferSelect;
export type SiteSetting = typeof siteSettings.$inferSelect;

