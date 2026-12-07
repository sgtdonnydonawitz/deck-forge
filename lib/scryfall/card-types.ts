import type { ScryfallApi } from './api';

interface TypedCard {
  oracle_id?: string;
  type_line?: string;
  card_faces?: { oracle_id?: string; type_line?: string }[];
}

interface CachedType {
  typeLine: string;
  at: number;
}

export const TYPE_CACHE_MAX_AGE_MS = 30 * 24 * 60 * 60 * 1000;
const COLLECTION_BATCH = 75;

/** Where type lines are cached (chrome.storage.local in the extension). */
export interface TypeCache {
  get(oracleIds: string[]): Promise<Map<string, CachedType>>;
  set(entries: Map<string, CachedType>): Promise<void>;
}

/**
 * Type lines of Cards (e.g. "Legendary Creature — Elf Druid"), for showing a
 * Shopping List by type. Every Printing of a Card has the same type line, so
 * Scryfall's default one is used. Entries don't store it, to stay small (ADR 0001).
 */
export class CardTypes {
  constructor(
    private readonly api: ScryfallApi,
    private readonly cache: TypeCache,
    private readonly now: () => number = () => Date.now(),
  ) {}

  /** Type lines already cached on this computer. Never asks Scryfall. */
  async cached(oracleIds: string[]): Promise<Map<string, string>> {
    const out = new Map<string, string>();
    for (const [id, hit] of await this.cache.get([...new Set(oracleIds)])) {
      if (this.now() - hit.at < TYPE_CACHE_MAX_AGE_MS) out.set(id, hit.typeLine);
    }
    return out;
  }

  /**
   * Type lines of these Cards, asking Scryfall for any not cached. A Card Scryfall
   * doesn't know gets ''. Throws if Scryfall can't be reached.
   */
  async get(oracleIds: string[]): Promise<Map<string, string>> {
    const out = await this.cached(oracleIds);
    const missing = [...new Set(oracleIds)].filter((id) => !out.has(id));
    for (let i = 0; i < missing.length; i += COLLECTION_BATCH) {
      const batch = missing.slice(i, i + COLLECTION_BATCH);
      const res = await this.api.request<{ data: TypedCard[] }>('/cards/collection', {
        method: 'POST',
        body: JSON.stringify({ identifiers: batch.map((id) => ({ oracle_id: id })) }),
      });
      if (!res) throw new Error('Scryfall gave no answer');
      const found = new Map<string, string>();
      for (const c of res.data ?? []) {
        // Reversible cards keep these on their faces only.
        const id = c.oracle_id ?? c.card_faces?.[0]?.oracle_id;
        const line = c.type_line ?? (c.card_faces ?? []).map((f) => f.type_line ?? '').join(' // ');
        if (id) found.set(id, line);
      }
      const fresh = new Map<string, CachedType>();
      for (const id of batch) {
        const typeLine = found.get(id) ?? '';
        out.set(id, typeLine);
        fresh.set(id, { typeLine, at: this.now() });
      }
      await this.cache.set(fresh);
    }
    return out;
  }
}

/** TypeCache over chrome.storage.local. */
export function storageTypeCache(area: {
  get(keys: string[]): Promise<Record<string, unknown>>;
  set(items: Record<string, unknown>): Promise<void>;
}): TypeCache {
  const key = (id: string) => `type:${id}`;
  return {
    async get(ids) {
      const data = await area.get(ids.map(key));
      const out = new Map<string, CachedType>();
      for (const id of ids) {
        const v = data[key(id)] as CachedType | undefined;
        if (v) out.set(id, v);
      }
      return out;
    },
    async set(entries) {
      await area.set(Object.fromEntries([...entries].map(([id, v]) => [key(id), v])));
    },
  };
}
