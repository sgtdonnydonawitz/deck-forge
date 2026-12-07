import type { ScryfallApi } from './api';

interface ImageCard {
  image_uris?: { normal?: string };
  card_faces?: { image_uris?: { normal?: string } }[];
}

interface CachedImages {
  urls: string[];
  at: number;
}

export const IMAGE_CACHE_MAX_AGE_MS = 30 * 24 * 60 * 60 * 1000;

/** Where image URLs are cached (chrome.storage.local in the extension). */
export interface ImageCache {
  get(key: string): Promise<CachedImages | undefined>;
  set(key: string, value: CachedImages): Promise<void>;
}

/**
 * Image URLs for a Card (any Printing will do, so Scryfall's default one is used).
 * Double-faced cards return both faces. Returns [] if Scryfall has no image.
 */
export class CardImages {
  private inflight = new Map<string, Promise<string[]>>();

  constructor(
    private readonly api: ScryfallApi,
    private readonly cache: ImageCache,
    private readonly now: () => number = () => Date.now(),
  ) {}

  get(oracleId: string): Promise<string[]> {
    let p = this.inflight.get(oracleId);
    if (!p) {
      p = this.load(oracleId).finally(() => this.inflight.delete(oracleId));
      this.inflight.set(oracleId, p);
    }
    return p;
  }

  private async load(oracleId: string): Promise<string[]> {
    const key = `img:${oracleId}`;
    const hit = await this.cache.get(key);
    if (hit && this.now() - hit.at < IMAGE_CACHE_MAX_AGE_MS) return hit.urls;
    const q = `oracleid:${oracleId} include:extras`;
    const res = await this.api.request<{ data: ImageCard[] }>(`/cards/search?unique=cards&q=${encodeURIComponent(q)}`);
    const card = res?.data?.[0];
    const urls = card?.image_uris?.normal
      ? [card.image_uris.normal]
      : (card?.card_faces ?? []).map((f) => f.image_uris?.normal).filter((u): u is string => !!u);
    await this.cache.set(key, { urls, at: this.now() });
    return urls;
  }
}

/** ImageCache over chrome.storage.local. */
export function storageImageCache(area: {
  get(keys: string[]): Promise<Record<string, unknown>>;
  set(items: Record<string, unknown>): Promise<void>;
}): ImageCache {
  return {
    async get(key) {
      return (await area.get([key]))[key] as CachedImages | undefined;
    },
    async set(key, value) {
      await area.set({ [key]: value });
    },
  };
}
