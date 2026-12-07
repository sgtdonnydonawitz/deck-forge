import { describe, expect, it } from 'vitest';
import { MemoryArea } from '../lib/storage/area';
import { FORMAT_VERSION, ListRepository, SYNC_ITEM_BYTES } from '../lib/storage/repository';
import { DEFAULT_LIST_NAME, ShoppingStore, otherListsWith } from '../lib/domain/store';
import type { CardIdentity } from '../lib/domain/types';

function setup() {
  const sync = new MemoryArea(SYNC_ITEM_BYTES);
  const local = new MemoryArea();
  const store = new ShoppingStore(new ListRepository(sync, local));
  return { sync, local, store };
}

const card = (n: number, name = `Card ${n}`): CardIdentity => ({ oracleId: `oracle-${n}`, name, paper: true });
const thoughtseize = card(1, 'Thoughtseize');

async function create(store: ShoppingStore, name: string) {
  const r = await store.createList(name);
  if (!r.ok) throw new Error(r.reason);
  return r.value;
}

describe('adding Cards', () => {
  it('creates a list on the first add and makes it Active', async () => {
    const { store } = setup();
    expect((await store.addCard(thoughtseize)).ok).toBe(true);
    const s = await store.state();
    expect(s.live).toHaveLength(1);
    expect(s.live[0]!.name).toBe(DEFAULT_LIST_NAME);
    expect(s.activeId).toBe(s.live[0]!.id);
    expect(s.live[0]!.entries).toEqual([{ oracleId: 'oracle-1', name: 'Thoughtseize', quantity: 1 }]);
  });

  it('adding the same Card again raises its quantity instead of adding an Entry', async () => {
    const { store } = setup();
    await store.addCard(thoughtseize);
    await store.addCard({ ...thoughtseize }); // e.g. a different Printing of the same Card
    const s = await store.state();
    expect(s.live[0]!.entries).toEqual([{ oracleId: 'oracle-1', name: 'Thoughtseize', quantity: 2 }]);
  });

  it('adds to the Active list by default and to another Live list when asked', async () => {
    const { store } = setup();
    const golgari = await create(store, 'golgari deck');
    const cube = await create(store, 'cube');
    await store.addCard(thoughtseize);
    await store.addCard(thoughtseize, cube.id);
    const s = await store.state();
    expect(s.activeId).toBe(golgari.id);
    expect(s.live.find((l) => l.id === golgari.id)!.entries[0]!.quantity).toBe(1);
    expect(s.live.find((l) => l.id === cube.id)!.entries[0]!.quantity).toBe(1);
    expect(otherListsWith(s, 'oracle-1')).toEqual([{ name: 'Cube', quantity: 1 }]);
  });

  it('refuses Digital-Only Cards', async () => {
    const { store } = setup();
    const r = await store.addCard({ oracleId: 'x', name: 'A-Ledger Shredder', paper: false });
    expect(r).toEqual({ ok: false, reason: 'digital-only' });
    expect((await store.state()).live).toHaveLength(0);
  });
});

describe('editing Entries', () => {
  it('sets a quantity, and zero removes the Entry', async () => {
    const { store } = setup();
    await store.addCard(thoughtseize);
    const id = (await store.state()).live[0]!.id;
    await store.setQuantity(id, 'oracle-1', 4);
    expect((await store.state()).live[0]!.entries[0]!.quantity).toBe(4);
    await store.removeEntry(id, 'oracle-1');
    expect((await store.state()).live[0]!.entries).toEqual([]);
  });
});

describe('list names', () => {
  it('applies Careful Title Case when a list is created', async () => {
    const { store } = setup();
    expect((await create(store, 'golgari deck')).name).toBe('Golgari Deck');
    expect((await create(store, 'MH3 upgrades')).name).toBe('MH3 Upgrades');
    expect((await create(store, 'cEDH staples')).name).toBe('cEDH Staples');
    expect((await create(store, 'LGS trip')).name).toBe('LGS Trip');
  });

  it('keeps a rename exactly as typed', async () => {
    const { store } = setup();
    const l = await create(store, 'lgs trip');
    expect(l.name).toBe('Lgs Trip');
    await store.renameList(l.id, 'lgs trip');
    expect((await store.state()).live[0]!.name).toBe('lgs trip');
  });

  it('rejects a name already used by a Live list, ignoring case, and suggests another', async () => {
    const { store } = setup();
    await create(store, 'Cube Upgrades');
    const r = await store.createList('cube upgrades');
    expect(r).toEqual({ ok: false, reason: 'name-taken', suggestion: 'Cube Upgrades (2)' });
  });

  it('allows a Live list to share a name with an Archived list', async () => {
    const { store } = setup();
    const old = await create(store, 'Cube Upgrades');
    await store.archiveList(old.id);
    expect((await store.createList('Cube Upgrades')).ok).toBe(true);
  });
});

describe('Active list', () => {
  it('moves to another Live list when the Active list is archived or deleted', async () => {
    const { store } = setup();
    const a = await create(store, 'A');
    const b = await create(store, 'B');
    await store.archiveList(a.id);
    expect((await store.state()).activeId).toBe(b.id);
    await store.deleteList(b.id);
    expect((await store.state()).activeId).toBeNull();
  });
});

describe('archiving', () => {
  it('moves the list from sync to local storage and back on restore', async () => {
    const { store, sync, local } = setup();
    await store.addCard(thoughtseize);
    const id = (await store.state()).live[0]!.id;
    await store.archiveList(id);
    // Only a small removal marker is left in sync storage ...
    expect([...sync.data.keys()].filter((k) => k.startsWith('list:'))).toEqual([`list:${id}`]);
    expect(local.data.has(`archived:${id}`)).toBe(true);
    let s = await store.state();
    expect(s.live).toHaveLength(0);
    expect(s.archived[0]!.entries[0]!.name).toBe('Thoughtseize');

    // ... and the next change cleans it up.
    await store.createList('Other');
    expect([...sync.data.keys()].filter((k) => k.startsWith(`list:${id}`))).toEqual([]);

    expect((await store.restoreList(id)).ok).toBe(true);
    s = await store.state();
    expect(s.archived).toHaveLength(0);
    expect(s.live.find((l) => l.name === DEFAULT_LIST_NAME)!.entries[0]!.quantity).toBe(1);
    expect(local.data.has(`archived:${id}`)).toBe(false);
  });

  it('makes Archived lists read-only', async () => {
    const { store } = setup();
    await store.addCard(thoughtseize);
    const id = (await store.state()).live[0]!.id;
    await store.archiveList(id);
    expect(await store.addCard(thoughtseize, id)).toEqual({ ok: false, reason: 'archived' });
    expect(await store.setQuantity(id, 'oracle-1', 3)).toEqual({ ok: false, reason: 'archived' });
  });

  it('asks for a new name when a restored list clashes with a Live list', async () => {
    const { store } = setup();
    const old = await create(store, 'Cube');
    await store.archiveList(old.id);
    await create(store, 'Cube');
    expect(await store.restoreList(old.id)).toEqual({ ok: false, reason: 'name-taken', suggestion: 'Cube (2)' });
    expect((await store.restoreList(old.id, 'Cube (March)')).ok).toBe(true);
    expect((await store.state()).live.map((l) => l.name)).toEqual(['Cube', 'Cube (March)']);
  });

  it('deletes Archived lists permanently', async () => {
    const { store } = setup();
    const l = await create(store, 'Old');
    await store.archiveList(l.id);
    await store.deleteList(l.id);
    expect((await store.state()).archived).toHaveLength(0);
  });
});

describe('storage', () => {
  it('stores a large list across several sync items and reads it back', async () => {
    const { store, sync } = setup();
    const l = await create(store, 'Commander deck');
    for (let i = 0; i < 300; i++) await store.addCard(card(i, `Some Fairly Long Card Name Number ${i}`), l.id);
    const s = await store.state();
    expect(s.live[0]!.entries).toHaveLength(300);
    expect([...sync.data.keys()].filter((k) => k.startsWith(`list:${l.id}:`)).length).toBeGreaterThan(1);
    // Shrinking the list removes chunks that are no longer needed.
    for (let i = 0; i < 300; i++) await store.removeEntry(l.id, `oracle-${i}`);
    expect([...sync.data.keys()].filter((k) => k.startsWith(`list:${l.id}:`))).toEqual([`list:${l.id}:0`]);
  });

  it('saves each change with a single sync write, keeping under Chrome’s write-rate limit', async () => {
    const { store, sync } = setup();
    await store.addCard(thoughtseize); // creates the list and the index
    const before = sync.writes;
    await store.addCard(thoughtseize);
    await store.addCard(card(2));
    await store.removeOne('oracle-2');
    expect(sync.writes - before).toBe(3);
  });

  it('reads Archived lists without loading the card caches in local storage', async () => {
    const { store, local } = setup();
    const l = await create(store, 'Old');
    await store.archiveList(l.id);
    local.data.set('card:abc', { oracleId: 'x', name: 'X', paper: true, at: 0 });
    local.getAll = () => Promise.reject(new Error('must not load everything'));
    expect((await store.state()).archived.map((a) => a.name)).toEqual(['Old']);
  });

  it('survives an Archived list with a damaged archive date', async () => {
    const { store, local } = setup();
    const l = await create(store, 'Old');
    await store.archiveList(l.id);
    local.data.set('archived:bad', { v: 1, list: { id: 'bad', name: 'Bad', entries: [], archivedAt: 1700000000 } });
    expect((await store.state()).archived).toHaveLength(2);
  });

  it('keeps a list Live, and not also Archived, when archiving cannot be saved', async () => {
    const { store, sync } = setup();
    const l = await create(store, 'Deck');
    sync.set = () => Promise.reject(new Error('MAX_WRITE_OPERATIONS_PER_MINUTE'));
    sync.remove = () => Promise.reject(new Error('MAX_WRITE_OPERATIONS_PER_MINUTE'));
    await expect(store.archiveList(l.id)).rejects.toThrow();
    const s = await store.state();
    expect(s.live.map((x) => x.id)).toEqual([l.id]);
    expect(s.archived).toEqual([]);
  });

  it('never brings a deleted list back when cleaning up its keys fails', async () => {
    const { store, sync } = setup();
    const keep = await create(store, 'Keep');
    const gone = await create(store, 'Gone');
    await store.addCard(thoughtseize, gone.id);
    const remove = sync.remove.bind(sync);
    sync.remove = () => Promise.reject(new Error('MAX_WRITE_OPERATIONS_PER_MINUTE'));
    expect((await store.deleteList(gone.id)).ok).toBe(true);
    expect((await store.state()).live.map((l) => l.id)).toEqual([keep.id]);
    sync.remove = remove;
    await store.addCard(thoughtseize, keep.id);
    expect([...sync.data.keys()].filter((k) => k.startsWith(`list:${gone.id}`))).toEqual([]);
  });

  it('will not rewrite a list whose entries are still arriving from another computer', async () => {
    const { store, sync } = setup();
    const l = await create(store, 'Synced');
    const at = Date.now();
    sync.data.set(`list:${l.id}`, { name: 'Synced', chunks: 2, rev: 'r2', at });
    sync.data.set(`list:${l.id}:0`, { rev: 'r2', at, e: [['oracle-1', 'Card 1', 1]] }); // chunk 1 not here yet
    const r = store.addCard(thoughtseize, l.id);
    await expect(r).rejects.toThrow(/STILL_SYNCING/);
    sync.data.set(`list:${l.id}:1`, { rev: 'r2', at, e: [['oracle-2', 'Card 2', 1]] });
    expect((await store.addCard(thoughtseize, l.id)).ok).toBe(true);
    expect((await store.state()).live[0]!.entries).toEqual([
      { oracleId: 'oracle-1', name: 'Card 1', quantity: 2 }, // thoughtseize is oracle-1 here
      { oracleId: 'oracle-2', name: 'Card 2', quantity: 1 },
    ]);
  });

  it('recovers a list missing from the index (two computers creating lists at once)', async () => {
    const { store, sync } = setup();
    const a = await create(store, 'From A');
    const index = sync.data.get('index') as { order: string[] };
    sync.data.set('list:other1', { name: 'From B', chunks: 1 });
    sync.data.set('list:other1:0', [['oracle-9', 'Card 9', 2]]);
    sync.data.set('index', { ...index, order: [a.id] });
    const s = await store.state();
    expect(s.live.map((l) => l.name)).toEqual(['From A', 'From B']);
    expect(s.live[1]!.entries).toEqual([{ oracleId: 'oracle-9', name: 'Card 9', quantity: 2 }]);
  });

  it('reports sync usage so the user can be warned', async () => {
    const { store } = setup();
    await store.addCard(thoughtseize);
    const usage = (await store.state()).syncUsage!;
    expect(usage).toBeGreaterThan(0);
    expect(usage).toBeLessThan(0.01);
  });

  it('goes read-only when the data was written by a newer version', async () => {
    const { store, sync } = setup();
    await store.addCard(thoughtseize);
    const index = sync.data.get('index') as { v: number };
    sync.data.set('index', { ...index, v: FORMAT_VERSION + 1 });
    const s = await store.state();
    expect(s.readOnly).toBe(true);
    expect(s.live[0]!.entries).toHaveLength(1);
    expect(await store.addCard(thoughtseize)).toEqual({ ok: false, reason: 'read-only' });
  });
});

describe('importing a Backup', () => {
  it('skips lists already here, so restoring the same Backup twice adds nothing new', async () => {
    const { store } = setup();
    const lists = [
      { id: 'aaa', name: 'Live One', entries: [] },
      { id: 'bbb', name: 'Old One', entries: [], archivedAt: '2026-01-01T00:00:00.000Z' },
    ];
    expect(await store.importLists(lists)).toMatchObject({ ok: true, value: { added: 2, skipped: 0 } });
    expect(await store.importLists(lists)).toMatchObject({ ok: true, value: { added: 0, skipped: 2, clashes: [] } });
    const s = await store.state();
    expect(s.live).toHaveLength(1);
    expect(s.archived).toHaveLength(1);
  });

  it('replaces list ids that are unsafe as storage keys', async () => {
    const { store } = setup();
    await store.importLists([{ id: 'x:0', name: 'Odd', entries: [] }]);
    expect((await store.state()).live[0]!.id).toMatch(/^[a-f0-9]{12}$/);
  });

  it('refuses a blank list name', async () => {
    const { store } = setup();
    expect(await store.importLists([{ id: 'x', name: '   ', entries: [] }])).toEqual({ ok: false, reason: 'empty-name' });
    expect((await store.state()).live).toHaveLength(0);
  });

  it('adds lists alongside current ones and reports Live name clashes', async () => {
    const { store } = setup();
    await create(store, 'Golgari');
    const r = await store.importLists([
      { id: 'b1', name: 'golgari', entries: [{ oracleId: 'o', name: 'X', quantity: 1 }] },
      { id: 'b2', name: 'Cube', entries: [] },
      { id: 'b3', name: 'Golgari', entries: [], archivedAt: '2026-01-01T00:00:00Z' },
    ]);
    if (!r.ok) throw new Error(r.reason);
    expect(r.value.added).toBe(2);
    expect(r.value.clashes.map((l) => l.name)).toEqual(['golgari']);
    const s = await store.state();
    expect(s.live.map((l) => l.name)).toEqual(['Golgari', 'Cube']);
    expect(s.archived.map((l) => l.name)).toEqual(['Golgari']);
  });
});

describe('concurrent changes', () => {
  it('does not lose adds made in quick succession', async () => {
    const { store } = setup();
    await Promise.all(Array.from({ length: 5 }, () => store.addCard(thoughtseize)));
    expect((await store.state()).live[0]!.entries[0]!.quantity).toBe(5);
  });
});

describe('removing one copy', () => {
  it('lowers the quantity on the Active list and removes the Entry at zero', async () => {
    const { store } = setup();
    await store.addCard(thoughtseize);
    await store.addCard(thoughtseize);
    await store.removeOne('oracle-1');
    expect((await store.state()).live[0]!.entries[0]!.quantity).toBe(1);
    await store.removeOne('oracle-1');
    expect((await store.state()).live[0]!.entries).toEqual([]);
    expect(await store.removeOne('oracle-1')).toEqual({ ok: false, reason: 'not-found' });
  });

  it('does not lose removals made in quick succession', async () => {
    const { store } = setup();
    for (let i = 0; i < 4; i++) await store.addCard(thoughtseize);
    await Promise.all([store.removeOne('oracle-1'), store.removeOne('oracle-1'), store.removeOne('oracle-1')]);
    expect((await store.state()).live[0]!.entries[0]!.quantity).toBe(1);
  });
});
