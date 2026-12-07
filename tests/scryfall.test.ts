import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { readGrid } from '../lib/scryfall/grid-reader';
import { ScryfallApi } from '../lib/scryfall/api';
import { CACHE_MAX_AGE_MS, CardResolver, type CardCache, type ScryfallCard } from '../lib/scryfall/card-resolver';

function page(file: string): Document {
  const html = readFileSync(resolve(process.cwd(), 'tests/fixtures', file), 'utf8');
  // Drop stylesheets and scripts so the test DOM doesn't try to load them.
  const stripped = html.replace(/<link[^>]*>/gi, '').replace(/<script[\s\S]*?<\/script>/gi, '');
  return new DOMParser().parseFromString(stripped, 'text/html');
}
const searchUrl = (extra = '') => new URL(`https://scryfall.com/search?q=t%3Agoblin${extra}`);

describe('grid reader', () => {
  it('reads every card on a saved results page', () => {
    const r = readGrid(page('results-goblins-mh3.html'), searchUrl());
    expect(r.status).toBe('grid');
    if (r.status !== 'grid') return;
    expect(r.cards).toHaveLength(7);
    expect(r.cards[0]!.printingId).toBe('d0d484a6-5610-4f1d-95ec-eda273c255e4');
    expect(r.cards.every((c) => c.tile.classList.contains('card-grid-item'))).toBe(true);
  });

  it('reads token results', () => {
    const r = readGrid(page('results-treasure-tokens.html'), searchUrl());
    expect(r.status).toBe('grid');
    if (r.status === 'grid') expect(r.cards.length).toBeGreaterThan(0);
  });

  it('ignores pages and views without a card grid', () => {
    expect(readGrid(page('homepage.html'), new URL('https://scryfall.com/')).status).toBe('no-grid');
    expect(readGrid(page('results-goblins-mh3.html'), searchUrl('&as=checklist')).status).toBe('no-grid');
  });

  it('respects a saved non-grid view when the URL does not name one', () => {
    const doc = page('results-goblins-mh3.html');
    for (const el of doc.querySelectorAll('.card-grid')) el.remove();
    for (const sel of doc.querySelectorAll<HTMLSelectElement>('select#as')) sel.value = 'checklist';
    expect(readGrid(doc, searchUrl()).status).toBe('no-grid');
  });

  it('reports an unrecognised layout instead of guessing', () => {
    const doc = page('results-goblins-mh3.html');
    for (const el of doc.querySelectorAll('.card-grid')) el.className = 'new-shiny-grid';
    expect(readGrid(doc, searchUrl()).status).toBe('unrecognised');

    const doc2 = page('results-goblins-mh3.html');
    for (const el of doc2.querySelectorAll('.card-grid-item')) el.removeAttribute('data-card-id');
    expect(readGrid(doc2, searchUrl()).status).toBe('unrecognised');
  });
});

/** A fake Scryfall API backed by a list of printings. */
function fakeScryfall(printings: ScryfallCard[]) {
  const calls: string[] = [];
  const fetchImpl = async (url: string, init?: RequestInit) => {
    calls.push(url);
    const u = new URL(url);
    if (u.pathname === '/cards/collection') {
      const ids = (JSON.parse(String(init!.body)) as { identifiers: { id: string }[] }).identifiers.map((i) => i.id);
      expect(ids.length).toBeLessThanOrEqual(75);
      return Response.json({ data: printings.filter((p) => ids.includes(p.id)), not_found: [] });
    }
    if (u.pathname === '/cards/search') {
      const q = u.searchParams.get('q')!;
      const wanted = [...q.matchAll(/oracleid:([\w-]+)/g)].map((m) => m[1]);
      const data = printings.filter((p) => wanted.includes(p.oracle_id!) && p.games?.includes('paper'));
      return data.length ? Response.json({ data }) : new Response('{}', { status: 404 });
    }
    return new Response('{}', { status: 404 });
  };
  const api = new ScryfallApi(fetchImpl, async () => {}, () => 0);
  return { api, calls };
}

function memoryCache(): CardCache & { map: Map<string, any> } {
  const map = new Map();
  return {
    map,
    async get(ids) {
      return new Map(ids.filter((id) => map.has(id)).map((id) => [id, map.get(id)]));
    },
    async set(entries) {
      for (const [k, v] of entries) map.set(k, v);
    },
  };
}

const bolt = 'oracle-bolt';
const printings: ScryfallCard[] = [
  { id: 'p-bolt-paper', oracle_id: bolt, name: 'Lightning Bolt', layout: 'normal', games: ['paper', 'mtgo'] },
  { id: 'p-bolt-mtgo', oracle_id: bolt, name: 'Lightning Bolt', layout: 'normal', games: ['mtgo'] },
  { id: 'p-alchemy', oracle_id: 'oracle-a', name: 'A-Ledger Shredder', layout: 'normal', games: ['arena'] },
  // Alternate-name printing: Scryfall's `name` is the Card name; the Godzilla title is `flavor_name`.
  { id: 'p-godzilla', oracle_id: 'oracle-yidaro', name: 'Yidaro, Wandering Monster', layout: 'normal', games: ['paper'] },
  { id: 'p-delver', oracle_id: 'oracle-delver', name: 'Delver of Secrets // Insectile Aberration', layout: 'transform', games: ['paper'] },
  { id: 'p-reversible', name: 'Some Card // Some Card', layout: 'reversible_card', games: ['paper'], card_faces: [{ oracle_id: 'oracle-rev' }] },
];

describe('card resolver', () => {
  it('resolves Printings to Cards with English listing names', async () => {
    const { api } = fakeScryfall(printings);
    const r = await new CardResolver(api, memoryCache()).resolve(['p-godzilla', 'p-delver', 'p-reversible']);
    expect(r.get('p-godzilla')).toEqual({ oracleId: 'oracle-yidaro', name: 'Yidaro, Wandering Monster', paper: true });
    expect(r.get('p-delver')!.name).toBe('Delver of Secrets');
    expect(r.get('p-reversible')!.oracleId).toBe('oracle-rev');
  });

  it('judges Digital-Only by the Card, not the Printing shown', async () => {
    const { api } = fakeScryfall(printings);
    const r = await new CardResolver(api, memoryCache()).resolve(['p-bolt-mtgo', 'p-alchemy']);
    expect(r.get('p-bolt-mtgo')!.paper).toBe(true);
    expect(r.get('p-alchemy')!.paper).toBe(false);
  });

  it('batches lookups at 75 per request', async () => {
    const many: ScryfallCard[] = Array.from({ length: 160 }, (_, i) => ({
      id: `p${i}`, oracle_id: `o${i}`, name: `C${i}`, layout: 'normal', games: ['paper'],
    }));
    const { api, calls } = fakeScryfall(many);
    const r = await new CardResolver(api, memoryCache()).resolve(many.map((m) => m.id));
    expect(r.size).toBe(160);
    expect(calls.filter((c) => c.includes('/cards/collection'))).toHaveLength(3);
  });

  it('uses the cache, and refreshes entries older than a week', async () => {
    const { api, calls } = fakeScryfall(printings);
    const cache = memoryCache();
    let now = 1_000;
    const resolver = new CardResolver(api, cache, () => now);
    await resolver.resolve(['p-bolt-paper']);
    await resolver.resolve(['p-bolt-paper']);
    expect(calls).toHaveLength(1);
    now += CACHE_MAX_AGE_MS + 1;
    await resolver.resolve(['p-bolt-paper']);
    expect(calls).toHaveLength(2);
  });
});
