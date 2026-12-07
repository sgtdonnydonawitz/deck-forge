import { describe, expect, it } from 'vitest';
import { ScryfallApi } from '../lib/scryfall/api';
import { CardImages, IMAGE_CACHE_MAX_AGE_MS, type ImageCache } from '../lib/scryfall/card-images';

function setup(card: object | null) {
  const calls: string[] = [];
  const api = new ScryfallApi(
    async (url) => {
      calls.push(url);
      return card ? Response.json({ data: [card] }) : new Response('{}', { status: 404 });
    },
    async () => {},
    () => 0,
  );
  const map = new Map<string, any>();
  const cache: ImageCache = { get: async (k) => map.get(k), set: async (k, v) => void map.set(k, v) };
  return { api, cache, calls };
}

describe('card images', () => {
  it('returns the image of a single-faced card', async () => {
    const { api, cache } = setup({ image_uris: { normal: 'https://img/bolt.jpg' } });
    expect(await new CardImages(api, cache).get('o1')).toEqual(['https://img/bolt.jpg']);
  });

  it('returns both faces of a double-faced card', async () => {
    const { api, cache } = setup({ card_faces: [{ image_uris: { normal: 'front' } }, { image_uris: { normal: 'back' } }] });
    expect(await new CardImages(api, cache).get('o2')).toEqual(['front', 'back']);
  });

  it('caches, shares concurrent requests, and refreshes after 30 days', async () => {
    const { api, cache, calls } = setup({ image_uris: { normal: 'x' } });
    let now = 0;
    const images = new CardImages(api, cache, () => now);
    await Promise.all([images.get('o3'), images.get('o3')]);
    await images.get('o3');
    expect(calls).toHaveLength(1);
    now = IMAGE_CACHE_MAX_AGE_MS + 1;
    await images.get('o3');
    expect(calls).toHaveLength(2);
  });

  it('returns no images when Scryfall has none', async () => {
    const { api, cache } = setup(null);
    expect(await new CardImages(api, cache).get('o4')).toEqual([]);
  });
});
