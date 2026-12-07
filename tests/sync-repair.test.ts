import { describe, expect, it } from 'vitest';
import { MemoryArea } from '../lib/storage/area';
import { ListRepository, SYNC_GRACE_MS, SYNC_ITEM_BYTES } from '../lib/storage/repository';
import { ShoppingStore } from '../lib/domain/store';
import { MAX_NAME_LENGTH, cleanName, suggestFreeName } from '../lib/domain/names';

function setup() {
  const sync = new MemoryArea(SYNC_ITEM_BYTES);
  const local = new MemoryArea();
  let now = 1_000_000_000_000;
  const store = new ShoppingStore(new ListRepository(sync, local, () => now));
  return { sync, store, advance: (ms: number) => (now += ms), now: () => now };
}
const card = (n: number) => ({ oracleId: `o${n}`, name: `Card ${n}`, paper: true });

describe('lists arriving by sync', () => {
  it('treats chunks from different saves as still arriving', async () => {
    const { sync, store, now } = setup();
    const r = await store.createList('Deck');
    if (!r.ok) throw new Error();
    const id = r.value.id;
    // Another computer's newer save: its meta arrived, its chunk not yet.
    sync.data.set(`list:${id}`, { name: 'Deck', chunks: 1, rev: 'new', at: now() });
    await expect(store.addCard(card(1), id)).rejects.toThrow(/STILL_SYNCING/);
    sync.data.set(`list:${id}:0`, { rev: 'new', at: now(), e: [['o2', 'Card 2', 1]] });
    expect((await store.addCard(card(1), id)).ok).toBe(true);
  });

  it('repairs a list whose missing part never arrives, after a grace period', async () => {
    const { sync, store, now, advance } = setup();
    const r = await store.createList('Deck');
    if (!r.ok) throw new Error();
    const id = r.value.id;
    sync.data.set(`list:${id}`, { name: 'Deck', chunks: 2, rev: 'x', at: now() });
    sync.data.set(`list:${id}:0`, { rev: 'x', at: now(), e: [['o2', 'Card 2', 1]] });
    await expect(store.addCard(card(1), id)).rejects.toThrow(/STILL_SYNCING/);
    advance(SYNC_GRACE_MS);
    expect((await store.addCard(card(1), id)).ok).toBe(true);
    expect((await store.state()).live[0]!.entries.map((e) => e.oracleId)).toEqual(['o2', 'o1']);
  });

  it('will not archive a list still arriving, so no cards are lost', async () => {
    const { sync, store, now } = setup();
    const r = await store.createList('Deck');
    if (!r.ok) throw new Error();
    sync.data.set(`list:${r.value.id}`, { name: 'Deck', chunks: 2, rev: 'x', at: now() });
    await expect(store.archiveList(r.value.id)).rejects.toThrow(/STILL_SYNCING/);
    expect((await store.state()).archived).toEqual([]);
  });

  it('waits for a newer save arriving before its meta, even if the old meta is long past', async () => {
    const { sync, store, now, advance } = setup();
    const r = await store.createList('Deck');
    if (!r.ok) throw new Error();
    const id = r.value.id;
    advance(SYNC_GRACE_MS * 3); // the list was last saved long ago
    sync.data.set(`list:${id}:0`, { rev: 'newer', at: now(), e: [['o5', 'Card 5', 1]] });
    await expect(store.addCard(card(1), id)).rejects.toThrow(/STILL_SYNCING/);
  });

  it('can always delete a list, even one still arriving', async () => {
    const { sync, store, now } = setup();
    const r = await store.createList('Deck');
    if (!r.ok) throw new Error();
    sync.data.set(`list:${r.value.id}`, { name: 'Deck', chunks: 2, rev: 'x', at: now() });
    expect((await store.deleteList(r.value.id)).ok).toBe(true);
    expect((await store.state()).live).toEqual([]);
  });

  it('cleans up stray chunks only once they are too old to be part of a save in progress', async () => {
    const { sync, store, now, advance } = setup();
    await store.createList('Deck');
    sync.data.set('list:other:0', { rev: 'y', at: now(), e: [] });
    await store.createList('Two');
    expect(sync.data.has('list:other:0')).toBe(true);
    advance(SYNC_GRACE_MS);
    await store.createList('Three');
    expect(sync.data.has('list:other:0')).toBe(false);
  });

  it('keeps one Entry per Card even if a mixed read repeats one', async () => {
    const { sync, store, now } = setup();
    const r = await store.createList('Deck');
    if (!r.ok) throw new Error();
    const id = r.value.id;
    sync.data.set(`list:${id}`, { name: 'Deck', chunks: 2, rev: 'z', at: now() });
    sync.data.set(`list:${id}:0`, { rev: 'z', at: now(), e: [['o1', 'Card 1', 1]] });
    sync.data.set(`list:${id}:1`, { rev: 'z', at: now(), e: [['o1', 'Card 1', 1]] });
    expect((await store.state()).live[0]!.entries).toHaveLength(1);
  });
});

describe('long names', () => {
  it('suggests a free name that survives the length limit', () => {
    const long = 'x'.repeat(MAX_NAME_LENGTH);
    const suggestion = suggestFreeName(long, [long]);
    expect(suggestion.length).toBeLessThanOrEqual(MAX_NAME_LENGTH);
    expect(cleanName(suggestion)).toBe(suggestion);
    expect(suggestion.endsWith(' (2)')).toBe(true);
  });
});
