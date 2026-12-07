import type { KeyValueArea } from './area';
import { CACHE_MAX_AGE_MS } from '../scryfall/card-resolver';
import { IMAGE_CACHE_MAX_AGE_MS } from '../scryfall/card-images';
import { TYPE_CACHE_MAX_AGE_MS } from '../scryfall/card-types';

/** Cache key prefixes and how long their entries stay useful. */
const CACHES: [prefix: string, maxAgeMs: number][] = [
  ['card:', CACHE_MAX_AGE_MS],
  ['img:', IMAGE_CACHE_MAX_AGE_MS],
  ['type:', TYPE_CACHE_MAX_AGE_MS],
];

/**
 * Remove expired (or unreadable) cache entries, so local storage doesn't grow
 * forever. Reads cache entries only, in batches.
 */
export async function pruneExpired(area: KeyValueArea, now: number, batch = 500): Promise<number> {
  const keys = (await area.keys()).filter((k) => CACHES.some(([p]) => k.startsWith(p)));
  let removed = 0;
  for (let i = 0; i < keys.length; i += batch) {
    const data = await area.get(keys.slice(i, i + batch));
    const expired = Object.entries(data)
      .filter(([k, v]) => {
        const maxAge = CACHES.find(([p]) => k.startsWith(p))![1];
        const at = (v as { at?: unknown } | undefined)?.at;
        return typeof at !== 'number' || now - at >= maxAge;
      })
      .map(([k]) => k);
    if (expired.length) await area.remove(expired);
    removed += expired.length;
  }
  return removed;
}
