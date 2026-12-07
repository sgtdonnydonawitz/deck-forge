import { describe, expect, it } from 'vitest';
import { ScryfallApi } from '../lib/scryfall/api';
import { CATALOG_MAX_AGE_MS, CATALOG_RETRY_MS, loadCatalogs } from '../lib/hints/catalogs';

function memoryArea() {
  const data: Record<string, unknown> = {};
  return {
    data,
    get: async (keys: string[]) => Object.fromEntries(keys.filter((k) => k in data).map((k) => [k, data[k]])),
    set: async (items: Record<string, unknown>) => void Object.assign(data, items),
  };
}

describe('catalogs', () => {
  it('keeps older data for a failed catalog and retries it within the hour', async () => {
    const area = memoryArea();
    area.data['catalogs-v2'] = { types: ['Old'], keywords: ['Flying'], sets: [{ code: 'old', name: 'Old Set' }], at: 0 };
    const api = new ScryfallApi(
      async (url) =>
        url.endsWith('/sets') ? new Response('{}', { status: 500 }) : Response.json({ data: ['Goblin'] }),
      async () => {},
      () => 0,
    );
    const c = await loadCatalogs(api, area, 10 * 24 * 60 * 60 * 1000);
    expect(c.types).toEqual(['Goblin']);
    expect(c.sets).toEqual([{ code: 'old', name: 'Old Set' }]);
    // Saved, but due for a refetch within the hour rather than a day.
    const at = (area.data['catalogs-v2'] as { at: number }).at;
    expect(10 * 24 * 60 * 60 * 1000 - at).toBe(CATALOG_MAX_AGE_MS - CATALOG_RETRY_MS);
  });

  it('retries once after Scryfall says too many requests', async () => {
    let calls = 0;
    const waits: number[] = [];
    const api = new ScryfallApi(
      async () => (++calls === 1 ? new Response('{}', { status: 429 }) : Response.json({ ok: true })),
      async (ms) => void waits.push(ms),
      () => 0,
    );
    expect(await api.request('/x')).toEqual({ ok: true });
    expect(calls).toBe(2);
    expect(waits.some((ms) => ms >= 1000)).toBe(true);
  });
});
