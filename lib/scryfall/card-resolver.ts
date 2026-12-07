import type { CardIdentity } from '../domain/types';
import { listingName } from '../domain/export';
import type { ScryfallApi } from './api';

/** Fields of a Scryfall card object the resolver reads. */
export interface ScryfallCard {
  id: string;
  oracle_id?: string;
  name: string;
  layout: string;
  games?: string[];
  card_faces?: { oracle_id?: string }[];
}

interface CachedCard extends CardIdentity {
  at: number;
}

/** Where resolved Cards are cached (chrome.storage.local in the extension). */
export interface CardCache {
  get(printingIds: string[]): Promise<Map<string, CachedCard>>;
  set(entries: Map<string, CachedCard>): Promise<void>;
}

export const CACHE_MAX_AGE_MS = 7 * 24 * 60 * 60 * 1000;
const COLLECTION_BATCH = 75;
const PAPER_CHECK_BATCH = 10;

/**
 * Resolves the Printings shown on a results page to Cards: oracle ID, English
 * Card name, and whether any paper Printing exists (Digital-Only is judged by Card).
 */
export class CardResolver {
  constructor(
    private readonly api: ScryfallApi,
    private readonly cache: CardCache,
    private readonly now: () => number = () => Date.now(),
  ) {}

  async resolve(printingIds: string[]): Promise<Map<string, CardIdentity>> {
    const unique = [...new Set(printingIds)];
    const cached = await this.cache.get(unique);
    const result = new Map<string, CardIdentity>();
    const missing: string[] = [];
    for (const id of unique) {
      const hit = cached.get(id);
      if (hit && this.now() - hit.at < CACHE_MAX_AGE_MS) {
        result.set(id, { oracleId: hit.oracleId, name: hit.name, paper: hit.paper });
      } else missing.push(id);
    }
    if (missing.length === 0) return result;

    const cards: ScryfallCard[] = [];
    for (let i = 0; i < missing.length; i += COLLECTION_BATCH) {
      const batch = missing.slice(i, i + COLLECTION_BATCH);
      const res = await this.api.request<{ data: ScryfallCard[] }>('/cards/collection', {
        method: 'POST',
        body: JSON.stringify({ identifiers: batch.map((id) => ({ id })) }),
      });
      cards.push(...(res?.data ?? []));
    }

    // A Printing that is itself in paper settles it. Otherwise ask whether any
    // other Printing of the Card is.
    const needCheck = new Set<string>();
    for (const c of cards) {
      const oracleId = oracleIdOf(c);
      if (oracleId && !c.games?.includes('paper')) needCheck.add(oracleId);
    }
    const paperOracles = await this.paperOracleIds([...needCheck]);

    const fresh = new Map<string, CachedCard>();
    for (const c of cards) {
      const oracleId = oracleIdOf(c);
      if (!oracleId) continue;
      const identity: CardIdentity = {
        oracleId,
        name: listingName(c.name, c.layout),
        paper: c.games?.includes('paper') === true || paperOracles.has(oracleId),
      };
      result.set(c.id, identity);
      fresh.set(c.id, { ...identity, at: this.now() });
    }
    await this.cache.set(fresh);
    return result;
  }

  private async paperOracleIds(oracleIds: string[]): Promise<Set<string>> {
    const found = new Set<string>();
    for (let i = 0; i < oracleIds.length; i += PAPER_CHECK_BATCH) {
      const batch = oracleIds.slice(i, i + PAPER_CHECK_BATCH);
      // include:extras: tokens and other extras are hidden from searches otherwise.
      const q = `game:paper include:extras (${batch.map((id) => `oracleid:${id}`).join(' or ')})`;
      const res = await this.api.request<{ data: ScryfallCard[] }>(
        `/cards/search?unique=cards&q=${encodeURIComponent(q)}`,
      );
      for (const c of res?.data ?? []) {
        const id = oracleIdOf(c);
        if (id) found.add(id);
      }
    }
    return found;
  }
}

function oracleIdOf(c: ScryfallCard): string | undefined {
  return c.oracle_id ?? c.card_faces?.[0]?.oracle_id;
}

/** CardCache over chrome.storage.local. */
export function storageCardCache(area: {
  get(keys: string[]): Promise<Record<string, unknown>>;
  set(items: Record<string, unknown>): Promise<void>;
}): CardCache {
  const key = (id: string) => `card:${id}`;
  return {
    async get(ids) {
      const data = await area.get(ids.map(key));
      const out = new Map<string, CachedCard>();
      for (const id of ids) {
        const v = data[key(id)] as CachedCard | undefined;
        if (v) out.set(id, v);
      }
      return out;
    },
    async set(entries) {
      await area.set(Object.fromEntries([...entries].map(([id, v]) => [key(id), v])));
    },
  };
}
