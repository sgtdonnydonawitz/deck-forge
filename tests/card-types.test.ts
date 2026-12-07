import { describe, expect, it } from 'vitest';
import { ScryfallApi } from '../lib/scryfall/api';
import { CardTypes, TYPE_CACHE_MAX_AGE_MS, type TypeCache } from '../lib/scryfall/card-types';

/** Scryfall's collection endpoint over a fixed set of cards, keyed by oracle ID. */
function setup(cards: Record<string, object>, status = 200) {
  const requested: string[][] = [];
  const api = new ScryfallApi(
    async (_url, init) => {
      const ids = (JSON.parse(String(init?.body)).identifiers as { oracle_id: string }[]).map((i) => i.oracle_id);
      requested.push(ids);
      if (status !== 200) return new Response('{}', { status });
      return Response.json({
        data: ids.filter((id) => cards[id]).map((id) => cards[id]),
        not_found: ids.filter((id) => !cards[id]).map((id) => ({ oracle_id: id })),
      });
    },
    async () => {},
    () => 0,
  );
  const map = new Map<string, any>();
  const cache: TypeCache = {
    get: async (ids) => new Map(ids.filter((id) => map.has(id)).map((id) => [id, map.get(id)])),
    set: async (entries) => void entries.forEach((v, k) => map.set(k, v)),
  };
  return { api, cache, requested, map };
}

describe('card types', () => {
  it('looks up type lines by oracle ID, including both faces of a reversible card', async () => {
    const { api, cache } = setup({
      bolt: { oracle_id: 'bolt', type_line: 'Instant' },
      rev: { card_faces: [{ oracle_id: 'rev', type_line: 'Creature — Elf' }, { oracle_id: 'rev', type_line: 'Creature — Elf' }] },
    });
    const types = await new CardTypes(api, cache).get(['bolt', 'rev']);
    expect(types).toEqual(
      new Map([
        ['bolt', 'Instant'],
        ['rev', 'Creature — Elf // Creature — Elf'],
      ]),
    );
  });

  it('gives Cards Scryfall does not know an empty type line, and remembers that', async () => {
    const { api, cache, requested } = setup({});
    const types = new CardTypes(api, cache);
    expect(await types.get(['gone'])).toEqual(new Map([['gone', '']]));
    await types.get(['gone']);
    expect(requested).toHaveLength(1);
  });

  it('asks in batches of 75, only for Cards not cached, and again after 30 days', async () => {
    const ids = Array.from({ length: 80 }, (_, i) => `c${i}`);
    const { api, cache, requested } = setup(Object.fromEntries(ids.map((id) => [id, { oracle_id: id, type_line: 'Land' }])));
    let now = 0;
    const types = new CardTypes(api, cache, () => now);
    await types.get(ids.slice(0, 10));
    await types.get(ids);
    expect(requested.map((r) => r.length)).toEqual([10, 70]);
    expect(await types.cached(ids)).toHaveProperty('size', 80);

    now = TYPE_CACHE_MAX_AGE_MS;
    expect(await types.cached(ids)).toHaveProperty('size', 0);
    await types.get(ids);
    expect(requested.map((r) => r.length)).toEqual([10, 70, 75, 5]);
  });

  it('throws, caching nothing, when Scryfall fails', async () => {
    const { api, cache, map } = setup({}, 500);
    await expect(new CardTypes(api, cache).get(['x'])).rejects.toThrow();
    expect(map.size).toBe(0);
  });
});
