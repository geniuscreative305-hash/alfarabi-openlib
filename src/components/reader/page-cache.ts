export interface CachedRenderedPage {
  canvas: HTMLCanvasElement;
  pixelWidth: number;
  pixelHeight: number;
}

/**
 * Lightweight bounded LRU cache for pre-rendered High-DPI PDF page canvases.
 * Keeps up to `maxEntries` (default 12) pages hot in memory for instant Next/Prev flips
 * while deterministically freeing GPU/RAM canvas buffers when evicted.
 */
export class PdfPageLruCache {
  private readonly maxEntries: number;
  private readonly store = new Map<string, CachedRenderedPage>();

  constructor(maxEntries = 12) {
    this.maxEntries = maxEntries;
  }

  static makeKey(
    pageNumber: number,
    pageWidth: number,
    pageHeight: number,
    renderScale: number,
    dpr: number
  ): string {
    return `${pageNumber}@${pageWidth}x${pageHeight}@${renderScale.toFixed(2)}@${dpr.toFixed(2)}`;
  }

  get(key: string): CachedRenderedPage | undefined {
    const hit = this.store.get(key);
    if (!hit) return undefined;
    // Refresh recency (move to most-recently-used end)
    this.store.delete(key);
    this.store.set(key, hit);
    return hit;
  }

  has(key: string): boolean {
    return this.store.has(key);
  }

  set(key: string, entry: CachedRenderedPage): void {
    if (this.store.has(key)) {
      const existing = this.store.get(key);
      if (existing && existing.canvas !== entry.canvas) {
        existing.canvas.width = 0;
        existing.canvas.height = 0;
      }
      this.store.delete(key);
    }

    this.store.set(key, entry);

    while (this.store.size > this.maxEntries) {
      const oldestKey = this.store.keys().next().value as string | undefined;
      if (!oldestKey) break;
      const oldest = this.store.get(oldestKey);
      if (oldest) {
        oldest.canvas.width = 0;
        oldest.canvas.height = 0;
      }
      this.store.delete(oldestKey);
    }
  }

  clear(): void {
    for (const entry of this.store.values()) {
      entry.canvas.width = 0;
      entry.canvas.height = 0;
    }
    this.store.clear();
  }
}

