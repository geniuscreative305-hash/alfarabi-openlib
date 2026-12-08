import type { UserRole } from "./auth";

export type BlobUploadScope =
  | "work-pdf"
  | "work-cover"
  | "catalog-cover"
  | "catalog-ebook"
  | "cms-banner"
  | "cms-event"
  | "cms-news"
  | "cms-eresource"
  | "site-logo"
  | "site-favicon";

export interface BlobScopeConfig {
  prefix: string;
  allowedRoles: readonly UserRole[];
  allowedContentTypes: string[];
  acceptAttr: string;
  maxBytes: number;
  maxLabel: string;
  kind: "image" | "pdf";
}

const IMAGE_MIME_TYPES = ["image/jpeg", "image/png", "image/webp"];
const LOGO_MIME_TYPES = ["image/png", "image/jpeg", "image/webp", "image/svg+xml"];
const FAVICON_MIME_TYPES = [
  "image/png",
  "image/x-icon",
  "image/vnd.microsoft.icon",
  "image/svg+xml",
  "image/webp",
];
const PDF_MIME_TYPES = ["application/pdf"];

export const BLOB_UPLOAD_SCOPES: Record<BlobUploadScope, BlobScopeConfig> = {
  "work-pdf": {
    prefix: "works/pdf/",
    allowedRoles: ["MEMBER", "STAFF", "ADMIN"],
    allowedContentTypes: PDF_MIME_TYPES,
    acceptAttr: "application/pdf,.pdf",
    maxBytes: 20 * 1024 * 1024,
    maxLabel: "20 MB",
    kind: "pdf",
  },
  "work-cover": {
    prefix: "works/covers/",
    allowedRoles: ["MEMBER", "STAFF", "ADMIN"],
    allowedContentTypes: IMAGE_MIME_TYPES,
    acceptAttr: "image/jpeg,image/png,image/webp",
    maxBytes: 5 * 1024 * 1024,
    maxLabel: "5 MB",
    kind: "image",
  },
  "catalog-cover": {
    prefix: "catalog/covers/",
    allowedRoles: ["STAFF", "ADMIN"],
    allowedContentTypes: IMAGE_MIME_TYPES,
    acceptAttr: "image/jpeg,image/png,image/webp",
    maxBytes: 5 * 1024 * 1024,
    maxLabel: "5 MB",
    kind: "image",
  },
  "catalog-ebook": {
    prefix: "catalog/ebooks/",
    allowedRoles: ["STAFF", "ADMIN"],
    allowedContentTypes: PDF_MIME_TYPES,
    acceptAttr: "application/pdf,.pdf",
    maxBytes: 25 * 1024 * 1024,
    maxLabel: "25 MB",
    kind: "pdf",
  },
  "cms-banner": {
    prefix: "cms/banners/",
    allowedRoles: ["STAFF", "ADMIN"],
    allowedContentTypes: IMAGE_MIME_TYPES,
    acceptAttr: "image/jpeg,image/png,image/webp",
    maxBytes: 5 * 1024 * 1024,
    maxLabel: "5 MB",
    kind: "image",
  },
  "cms-event": {
    prefix: "cms/events/",
    allowedRoles: ["STAFF", "ADMIN"],
    allowedContentTypes: IMAGE_MIME_TYPES,
    acceptAttr: "image/jpeg,image/png,image/webp",
    maxBytes: 5 * 1024 * 1024,
    maxLabel: "5 MB",
    kind: "image",
  },
  "cms-news": {
    prefix: "cms/news/",
    allowedRoles: ["STAFF", "ADMIN"],
    allowedContentTypes: IMAGE_MIME_TYPES,
    acceptAttr: "image/jpeg,image/png,image/webp",
    maxBytes: 5 * 1024 * 1024,
    maxLabel: "5 MB",
    kind: "image",
  },
  "cms-eresource": {
    prefix: "cms/eresources/",
    allowedRoles: ["STAFF", "ADMIN"],
    allowedContentTypes: LOGO_MIME_TYPES,
    acceptAttr: "image/png,image/jpeg,image/webp,image/svg+xml",
    maxBytes: 2 * 1024 * 1024,
    maxLabel: "2 MB",
    kind: "image",
  },
  "site-logo": {
    prefix: "branding/logo/",
    allowedRoles: ["ADMIN"],
    allowedContentTypes: LOGO_MIME_TYPES,
    acceptAttr: "image/png,image/jpeg,image/webp,image/svg+xml",
    maxBytes: 2 * 1024 * 1024,
    maxLabel: "2 MB",
    kind: "image",
  },
  "site-favicon": {
    prefix: "branding/favicon/",
    allowedRoles: ["ADMIN"],
    allowedContentTypes: FAVICON_MIME_TYPES,
    acceptAttr: "image/png,image/x-icon,.ico,image/svg+xml,image/webp",
    maxBytes: 1 * 1024 * 1024,
    maxLabel: "1 MB",
    kind: "image",
  },
};

export function isValidBlobScope(value: unknown): value is BlobUploadScope {
  return typeof value === "string" && Object.prototype.hasOwnProperty.call(BLOB_UPLOAD_SCOPES, value);
}

export function sanitizeUploadFilename(originalName: string): string {
  const cleaned = originalName
    .toLowerCase()
    .replace(/[^a-z0-9._-]+/g, "-")
    .replace(/-+/g, "-")
    .replace(/^[-.]+|[-.]+$/g, "");
  return cleaned.slice(0, 80) || "berkas";
}

export function buildBlobPathname(scope: BlobUploadScope, originalFilename: string): string {
  const cfg = BLOB_UPLOAD_SCOPES[scope];
  const safeName = sanitizeUploadFilename(originalFilename);
  return `${cfg.prefix}${Date.now()}-${safeName}`;
}

export function isOptimizableBlobUrl(url: string | null | undefined): boolean {
  if (!url) return false;
  try {
    const parsed = new URL(url);
    if (parsed.protocol !== "https:") return false;
    const isBlobHost =
      parsed.hostname.endsWith(".public.blob.vercel-storage.com") ||
      parsed.hostname.endsWith(".blob.vercel-storage.com");
    if (!isBlobHost) return false;
    const lowerPath = parsed.pathname.toLowerCase();
    if (lowerPath.endsWith(".svg") || lowerPath.endsWith(".ico")) return false;
    return true;
  } catch {
    return false;
  }
}

