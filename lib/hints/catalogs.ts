import type { ScryfallApi } from '../scryfall/api';
import type { Catalogs } from './engine';

export const CATALOG_MAX_AGE_MS = 24 * 60 * 60 * 1000;
// Bumped when the catalog contents change, so old caches are refetched.
const CATALOG_KEY = 'catalogs-v2';

const TYPE_CATALOGS = [
  'card-types',
  'supertypes',
  'creature-types',
  'planeswalker-types',
  'land-types',
  'artifact-types',
  'enchantment-types',
  'spell-types',
  'battle-types',
];

interface CachedCatalogs extends Catalogs {
  at: number;
}

/** Fetch Scryfall's catalogs (types, keyword abilities, sets). */
export async function fetchCatalogs(
  api: ScryfallApi,
): Promise<Catalogs & { complete: Record<keyof Catalogs, boolean> }> {
  // One failing catalog must not lose the others, but that field is then incomplete.
  const complete = { types: true, keywords: true, sets: true };
  const get = <T>(path: string, field: keyof Catalogs) =>
    api.request<T>(path).then(
      (r) => {
        if (r === null) complete[field] = false;
        return r;
      },
      () => {
        complete[field] = false;
        return null;
      },
    );
  const types = new Set<string>();
  for (const name of TYPE_CATALOGS) {
    const res = await get<{ data: string[] }>(`/catalog/${name}`, 'types');
    for (const t of res?.data ?? []) types.add(t);
  }
  const keywords = new Set<string>();
  for (const name of ['keyword-abilities', 'ability-words', 'keyword-actions']) {
    const res = await get<{ data: string[] }>(`/catalog/${name}`, 'keywords');
    for (const k of res?.data ?? []) keywords.add(k);
  }
  const sets = await get<{ data: { code: string; name: string; digital: boolean }[] }>('/sets', 'sets');
  return {
    types: [...types].sort(),
    keywords: [...keywords].sort(),
    sets: (sets?.data ?? []).filter((s) => !s.digital).map((s) => ({ code: s.code, name: s.name })),
    complete,
  };
}

/** After a partial failure, try again this soon rather than on every page. */
export const CATALOG_RETRY_MS = 60 * 60 * 1000;

/** Cached catalogs, refreshed about daily. Falls back to older data if a fetch fails. */
export async function loadCatalogs(
  api: ScryfallApi,
  area: { get(keys: string[]): Promise<Record<string, unknown>>; set(items: Record<string, unknown>): Promise<void> },
  now = Date.now(),
): Promise<Catalogs> {
  const cached = (await area.get([CATALOG_KEY]))[CATALOG_KEY] as CachedCatalogs | undefined;
  if (cached && now - cached.at < CATALOG_MAX_AGE_MS) return cached;
  try {
    const { complete, ...fresh } = await fetchCatalogs(api);
    // A field that failed in part (offline, rate-limited) keeps its older, whole copy.
    const pick = <K extends keyof Catalogs>(k: K): Catalogs[K] =>
      complete[k] || !cached?.[k]?.length ? fresh[k] : cached[k];
    const result: Catalogs = { types: pick('types'), keywords: pick('keywords'), sets: pick('sets') };
    if (result.types.length === 0) return result; // nothing useful (offline): save nothing
    const whole = complete.types && complete.keywords && complete.sets;
    // A partial result is saved too, but marked to be refetched within the hour,
    // so a failing catalog doesn't make every page refetch all of them.
    const at = whole ? now : now - CATALOG_MAX_AGE_MS + CATALOG_RETRY_MS;
    await area.set({ [CATALOG_KEY]: { ...result, at } satisfies CachedCatalogs });
    return result;
  } catch {
    return cached ?? { types: [], keywords: [], sets: [] };
  }
}
