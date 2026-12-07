import { describe, expect, it } from 'vitest';
import { MemoryArea } from '../lib/storage/area';
import { pruneExpired } from '../lib/storage/prune';
import { CACHE_MAX_AGE_MS } from '../lib/scryfall/card-resolver';
import { IMAGE_CACHE_MAX_AGE_MS } from '../lib/scryfall/card-images';
import { TYPE_CACHE_MAX_AGE_MS } from '../lib/scryfall/card-types';

describe('pruning caches', () => {
  it('removes expired Card, image and type entries and keeps everything else', async () => {
    const now = 10 * IMAGE_CACHE_MAX_AGE_MS;
    const local = new MemoryArea();
    local.data.set('card:old', { at: now - CACHE_MAX_AGE_MS - 1 });
    local.data.set('card:new', { at: now - 1000 });
    local.data.set('img:old', { at: now - IMAGE_CACHE_MAX_AGE_MS });
    local.data.set('img:new', { at: now - CACHE_MAX_AGE_MS });
    local.data.set('img:broken', 'nonsense');
    local.data.set('type:old', { typeLine: 'Instant', at: now - TYPE_CACHE_MAX_AGE_MS });
    local.data.set('type:new', { typeLine: 'Instant', at: now - 1000 });
    local.data.set('listSort', 'type');
    local.data.set('archived:x', { v: 1, list: { id: 'x', name: 'X', entries: [] } });
    local.data.set('settings', { openIn: 'popup' });
    expect(await pruneExpired(local, now, 2)).toBe(4);
    expect([...local.data.keys()].sort()).toEqual(['archived:x', 'card:new', 'img:new', 'listSort', 'settings', 'type:new']);
  });
});
