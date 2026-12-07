import { describe, expect, it } from 'vitest';
import { MemoryArea } from '../lib/storage/area';
import { pruneExpired } from '../lib/storage/prune';
import { CACHE_MAX_AGE_MS } from '../lib/scryfall/card-resolver';
import { IMAGE_CACHE_MAX_AGE_MS } from '../lib/scryfall/card-images';

describe('pruning caches', () => {
  it('removes expired Card and image entries and keeps everything else', async () => {
    const now = 10 * IMAGE_CACHE_MAX_AGE_MS;
    const local = new MemoryArea();
    local.data.set('card:old', { at: now - CACHE_MAX_AGE_MS - 1 });
    local.data.set('card:new', { at: now - 1000 });
    local.data.set('img:old', { at: now - IMAGE_CACHE_MAX_AGE_MS });
    local.data.set('img:new', { at: now - CACHE_MAX_AGE_MS });
    local.data.set('img:broken', 'nonsense');
    local.data.set('archived:x', { v: 1, list: { id: 'x', name: 'X', entries: [] } });
    local.data.set('settings', { openIn: 'popup' });
    expect(await pruneExpired(local, now, 2)).toBe(3);
    expect([...local.data.keys()].sort()).toEqual(['archived:x', 'card:new', 'img:new', 'settings']);
  });
});
