import type { Entry, ShoppingList } from '../domain/types';
import type { KeyValueArea } from './area';

/**
 * Storage format version. Bump when the layout below changes and add an upgrade
 * step where ShoppingStore prepares a change.
 */
export const FORMAT_VERSION = 1;

/** chrome.storage.sync limits. */
export const SYNC_QUOTA_BYTES = 102_400;
export const SYNC_ITEM_BYTES = 8_192;
/** Keep chunks comfortably below the per-item limit. */
const CHUNK_TARGET_BYTES = 7_000;
/**
 * How long sync may take to deliver all of a change. A list still in pieces after
 * this is repaired from what arrived, and stray pieces older than this are removed.
 */
export const SYNC_GRACE_MS = 10 * 60 * 1000;

const INDEX_KEY = 'index';
const listMetaKey = (id: string) => `list:${id}`;
const listChunkKey = (id: string, i: number) => `list:${id}:${i}`;
/** Error message when a list is still arriving from another computer. */
export const LIST_STILL_SYNCING = 'LIST_STILL_SYNCING';
const LIST_META = /^list:([^:]+)$/;
const LIST_CHUNK = /^list:([^:]+):(\d+)$/;
const ARCHIVED_PREFIX = 'archived:';
const archivedKey = (id: string) => `${ARCHIVED_PREFIX}${id}`;

interface IndexRecord {
  v: number;
  order: string[];
  activeId: string | null;
}
interface ListMetaRecord {
  name: string;
  chunks: number;
  /** Revision of this save; every chunk of the same save carries it. */
  rev?: string;
  /** When this save happened (ms). */
  at?: number;
  /**
   * Set when the list was archived or deleted. Written in the same operation as
   * the index, so the list can never come back if removing its keys fails; the
   * keys are cleaned up by a later change. List ids are never reused.
   */
  gone?: true;
}
/** Compact Entry: [oracleId, name, quantity]. */
type EntryTuple = [string, string, number];
/** One chunk of a list's entries, stamped with its save. (Older data: a bare array.) */
interface ChunkRecord {
  rev: string;
  at: number;
  e: EntryTuple[];
}
interface ArchivedRecord {
  v: number;
  list: ShoppingList;
}

export interface StoredState {
  live: ShoppingList[];
  archived: ShoppingList[];
  /** The Active list's id, or null if the stored one is missing or not Live. */
  activeId: string | null;
  /** Version found in storage (0 when empty). */
  version: number;
  /** The index exactly as stored, to tell whether it needs writing. */
  index: { order: string[]; activeId: string | null } | null;
  /** Number of entry chunks stored for each Live list. */
  chunks: Map<string, number>;
  /** Leftover sync keys (removed lists, stray chunks), to delete on the next change. */
  garbage: string[];
  /** Live lists with parts of their latest save still arriving by sync: not safe to rewrite yet. */
  incomplete: Set<string>;
}

/** One change to Live lists, written to sync storage as a single operation. */
export interface LiveChange {
  /** Live lists to write (new or changed). */
  save?: ShoppingList[];
  /** Live lists to remove. */
  drop?: string[];
  /** New list order; defaults to the current order. */
  order?: string[];
  /** New Active list; defaults to the current one. */
  activeId?: string | null;
}

/**
 * Persists Shopping Lists. Live lists go to sync storage, one meta item plus
 * entry chunks per list; Archived lists go to local storage only (ADR 0002).
 *
 * Sync may deliver the items of one save in any order, and other computers save
 * too, so every save stamps its meta and chunks with a revision: a list counts as
 * complete only when all its chunks carry its meta's revision.
 */
export class ListRepository {
  constructor(
    private readonly sync: KeyValueArea,
    private readonly local: KeyValueArea,
    private readonly now: () => number = () => Date.now(),
  ) {}

  async read(): Promise<StoredState> {
    const [syncData, localKeys] = await Promise.all([this.sync.getAll(), this.local.keys()]);
    const now = this.now();
    const index = syncData[INDEX_KEY] as IndexRecord | undefined;
    const metaOf = (id: string) => {
      const meta = syncData[listMetaKey(id)] as ListMetaRecord | undefined;
      return meta && !meta.gone && typeof meta.name === 'string' && Number.isInteger(meta.chunks) ? meta : undefined;
    };

    // The index's order first (once each), then any list whose index entry was
    // lost, e.g. when two computers created lists at the same moment.
    const ids = new Set((index?.order ?? []).filter((id) => metaOf(id)));
    for (const key of Object.keys(syncData)) {
      const id = key.match(LIST_META)?.[1];
      if (id && metaOf(id)) ids.add(id);
    }

    // Newest save time seen in any piece of each list: a newer save may be
    // arriving chunk by chunk before its meta does.
    const newest = new Map<string, number>();
    for (const [key, value] of Object.entries(syncData)) {
      const id = key.match(LIST_CHUNK)?.[1];
      const at = id ? readChunk(value)?.at : undefined;
      if (id && at !== undefined) newest.set(id, Math.max(newest.get(id) ?? 0, at));
    }

    const live: ShoppingList[] = [];
    const chunks = new Map<string, number>();
    const incomplete = new Set<string>();
    /** Chunk keys that belong to a Live list's latest save. */
    const inUse = new Set<string>();
    for (const id of ids) {
      const meta = metaOf(id)!;
      const entries: Entry[] = [];
      const seen = new Set<string>();
      let whole = true;
      for (let i = 0; i < meta.chunks; i++) {
        const key = listChunkKey(id, i);
        const chunk = readChunk(syncData[key]);
        if (!chunk || chunk.rev !== meta.rev) whole = false;
        if (!chunk) continue;
        inUse.add(key);
        for (const t of chunk.e) {
          if (!Array.isArray(t) || typeof t[0] !== 'string' || seen.has(t[0])) continue; // one Entry per Card
          seen.add(t[0]);
          entries.push({ oracleId: t[0], name: String(t[1]), quantity: Math.max(1, Math.floor(Number(t[2])) || 1) });
        }
      }
      // Still arriving, unless it has been so long that the rest is never coming:
      // then what is here is the list, and the next save repairs it.
      const lastSave = Math.max(meta.at ?? 0, newest.get(id) ?? 0);
      if (!whole && now - lastSave < SYNC_GRACE_MS) incomplete.add(id);
      live.push({ id, name: meta.name, entries });
      chunks.set(id, meta.chunks);
    }

    const garbage: string[] = [];
    for (const [key, value] of Object.entries(syncData)) {
      const metaId = key.match(LIST_META)?.[1];
      if (metaId) {
        if ((value as ListMetaRecord | undefined)?.gone) garbage.push(key);
        continue;
      }
      const chunkMatch = key.match(LIST_CHUNK);
      if (!chunkMatch || inUse.has(key)) continue;
      const id = chunkMatch[1]!;
      const gone = (syncData[listMetaKey(id)] as ListMetaRecord | undefined)?.gone;
      // A chunk outside any Live list's latest save is stray once it is old enough
      // not to be part of a save still arriving (older data has no time: stray).
      const at = readChunk(value)?.at ?? 0;
      if (gone || now - at >= SYNC_GRACE_MS) garbage.push(key);
    }

    // Only the archived lists are read from local storage: it also holds large caches.
    const localData = await this.local.get(localKeys.filter((k) => k.startsWith(ARCHIVED_PREFIX)));
    const archived = Object.values(localData)
      .map((v) => (v as ArchivedRecord | undefined)?.list)
      .filter((l): l is ShoppingList => !!l && typeof l.id === 'string' && Array.isArray(l.entries))
      .sort((a, b) => timeOf(b.archivedAt) - timeOf(a.archivedAt));

    const activeId = index?.activeId && ids.has(index.activeId) ? index.activeId : null;
    return {
      live,
      archived,
      activeId,
      version: index?.v ?? 0,
      index: index ? { order: index.order, activeId: index.activeId } : null,
      chunks,
      garbage,
      incomplete,
    };
  }

  /**
   * Apply a change to Live lists with one write. Cleaning up leftover keys follows
   * as a second step; if that fails the change still stands, and a later change
   * tries again.
   */
  async commit(prev: StoredState, change: LiveChange): Promise<void> {
    // Rewriting a half-arrived list would save only the half that is here.
    // (Dropping one is fine: the user wants it gone either way.)
    if ((change.save ?? []).some((l) => prev.incomplete.has(l.id))) throw new Error(LIST_STILL_SYNCING);

    const at = this.now();
    const items: Record<string, unknown> = {};
    const stale = new Set(prev.garbage);
    for (const list of change.save ?? []) {
      const rev = newRev();
      const chunks = chunkEntries(list.entries);
      items[listMetaKey(list.id)] = { name: list.name, chunks: chunks.length, rev, at } satisfies ListMetaRecord;
      chunks.forEach((e, i) => {
        items[listChunkKey(list.id, i)] = { rev, at, e } satisfies ChunkRecord;
        stale.delete(listChunkKey(list.id, i));
      });
      stale.delete(listMetaKey(list.id));
      for (let i = chunks.length; i < (prev.chunks.get(list.id) ?? 0); i++) stale.add(listChunkKey(list.id, i));
    }
    for (const id of change.drop ?? []) {
      items[listMetaKey(id)] = { name: '', chunks: 0, gone: true } satisfies ListMetaRecord;
      for (let i = 0; i < (prev.chunks.get(id) ?? 0); i++) stale.add(listChunkKey(id, i));
    }
    const order = change.order ?? prev.live.map((l) => l.id);
    const activeId = change.activeId !== undefined ? change.activeId : prev.activeId;
    const indexChanged =
      prev.version !== FORMAT_VERSION ||
      prev.index?.activeId !== activeId ||
      prev.index.order.length !== order.length ||
      prev.index.order.some((id, i) => id !== order[i]);
    if (indexChanged) items[INDEX_KEY] = { v: FORMAT_VERSION, order, activeId } satisfies IndexRecord;

    if (Object.keys(items).length) await this.sync.set(items);
    if (stale.size) {
      try {
        await this.sync.remove([...stale]);
      } catch (err) {
        console.warn('[Deck Forge] cleanup postponed:', err);
      }
    }
  }

  async writeArchived(lists: ShoppingList[]): Promise<void> {
    if (lists.length === 0) return;
    await this.local.set(
      Object.fromEntries(lists.map((list) => [archivedKey(list.id), { v: FORMAT_VERSION, list } satisfies ArchivedRecord])),
    );
  }

  async removeArchived(id: string): Promise<void> {
    await this.local.remove([archivedKey(id)]);
  }

  /** Fraction of sync quota in use, or null if unknown. */
  async syncUsage(): Promise<number | null> {
    if (!this.sync.bytesInUse) return null;
    return (await this.sync.bytesInUse()) / SYNC_QUOTA_BYTES;
  }
}

/** A stored chunk in either format; null if missing or unreadable. */
function readChunk(value: unknown): { rev: string | undefined; at: number | undefined; e: EntryTuple[] } | null {
  if (Array.isArray(value)) return { rev: undefined, at: undefined, e: value as EntryTuple[] };
  const c = value as Partial<ChunkRecord> | undefined;
  return c && Array.isArray(c.e) ? { rev: c.rev, at: c.at, e: c.e } : null;
}

function newRev(): string {
  return crypto.randomUUID().slice(0, 8);
}

function timeOf(iso: string | undefined): number {
  const t = typeof iso === 'string' ? Date.parse(iso) : NaN;
  return Number.isNaN(t) ? 0 : t;
}

/** Split entries into chunks that each fit within the per-item sync limit. */
export function chunkEntries(entries: Entry[]): EntryTuple[][] {
  const chunks: EntryTuple[][] = [[]];
  let size = 2;
  for (const e of entries) {
    const tuple: EntryTuple = [e.oracleId, e.name, e.quantity];
    const bytes = JSON.stringify(tuple).length + 1;
    if (size + bytes > CHUNK_TARGET_BYTES && chunks[chunks.length - 1]!.length > 0) {
      chunks.push([]);
      size = 2;
    }
    chunks[chunks.length - 1]!.push(tuple);
    size += bytes;
  }
  return chunks;
}
