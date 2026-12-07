import { del } from "@vercel/blob";

export function isBlobConfigured(): boolean {
  return Boolean(process.env.BLOB_READ_WRITE_TOKEN && process.env.BLOB_READ_WRITE_TOKEN.trim().length > 10);
}

export function isManagedVercelBlobUrl(url: string | null | undefined): boolean {
  if (!url) return false;
  try {
    const parsed = new URL(url);
    return (
      parsed.protocol === "https:" &&
      (parsed.hostname.endsWith(".public.blob.vercel-storage.com") ||
        parsed.hostname.endsWith(".blob.vercel-storage.com"))
    );
  } catch {
    return false;
  }
}

export async function deleteBlobIfManaged(url: string | null | undefined): Promise<void> {
  if (!isBlobConfigured() || !isManagedVercelBlobUrl(url) || !url) {
    return;
  }
  try {
    await del(url);
  } catch (err) {
    console.error("[blob] Gagal menghapus berkas lama:", err);
  }
}

