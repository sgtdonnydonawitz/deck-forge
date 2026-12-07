import type { CardIdentity, ShoppingList, ShoppingState } from './types';
import { carefulTitleCase, cleanName, nameKey, suggestFreeName } from './names';
import { FORMAT_VERSION, LIST_STILL_SYNCING, ListRepository, type StoredState } from '../storage/repository';

export type Failure =
  | { ok: false; reason: 'read-only' }
  | { ok: false; reason: 'not-found' }
  | { ok: false; reason: 'empty-name' }
  | { ok: false; reason: 'archived' }
  | { ok: false; reason: 'digital-only' }
  /** Saving failed, e.g. Chrome's sync write limit was hit, or the extension was updated. */
  | { ok: false; reason: 'storage-error'; message: string }
  | { ok: false; reason: 'name-taken'; suggestion: string };
export type Result<T = void> = ({ ok: true } & (T extends void ? {} : { value: T })) | Failure;

const ok = (): Result => ({ ok: true });
const okValue = <T>(value: T): Result<T> => ({ ok: true, value }) as Result<T>;

export const DEFAULT_LIST_NAME = 'Shopping List';
/** Fraction of sync storage above which the user is warned. */
export const SYNC_WARNING_THRESHOLD = 0.9;

export const MUTATIONS = [
  'createList',
  'renameList',
  'setActive',
  'addCard',
  'removeOne',
  'setQuantity',
  'archiveList',
  'restoreList',
  'deleteList',
  'importLists',
] as const;
export type Mutation = (typeof MUTATIONS)[number];

export function newId(): string {
  return crypto.randomUUID().replace(/-/g, '').slice(0, 12);
}

/** Live Shopping Lists (other than `exceptId`) whose names clash with `name`. */
function clashes(live: ShoppingList[], name: string, exceptId?: string): boolean {
  const key = nameKey(name);
  return live.some((l) => l.id !== exceptId && nameKey(l.name) === key);
}

/**
 * The Shopping List store: every rule from CONTEXT.md lives here. Each change
 * reads current storage, applies the change and writes it back in one sync
 * operation. Changes on one store run one at a time; in the extension a single
 * store in the background runs every change (see runtime.ts), so pages and tabs
 * can't overwrite each other's changes.
 */
export class ShoppingStore {
  private queue: Promise<unknown> = Promise.resolve();

  constructor(private readonly repo: ListRepository) {
    // Changes run one at a time, so rapid clicks can't overwrite each other.
    const self = this as unknown as Record<string, (...args: unknown[]) => Promise<unknown>>;
    for (const name of MUTATIONS) {
      const op = self[name]!.bind(this);
      self[name] = (...args) => {
        const run = this.queue.then(() => op(...args));
        this.queue = run.catch(() => undefined);
        return run;
      };
    }
  }

  async state(): Promise<ShoppingState> {
    const [stored, syncUsage] = await Promise.all([this.repo.read(), this.repo.syncUsage()]);
    return {
      live: stored.live,
      archived: stored.archived,
      activeId: stored.activeId ?? stored.live[0]?.id ?? null,
      readOnly: stored.version > FORMAT_VERSION,
      syncUsage,
    };
  }

  /** Current storage, ready to change; null if a newer version wrote it. */
  private async writable(): Promise<(StoredState & { activeId: string | null }) | null> {
    const s = await this.repo.read();
    if (s.version > FORMAT_VERSION) return null;
    // Future format upgrades go here, one step per version.
    return { ...s, activeId: s.activeId ?? s.live[0]?.id ?? null };
  }

  /** Create a Live list. Careful Title Case is applied; it becomes Active if none is. */
  async createList(rawName: string): Promise<Result<ShoppingList>> {
    const s = await this.writable();
    if (!s) return { ok: false, reason: 'read-only' };
    const name = carefulTitleCase(rawName);
    if (!name) return { ok: false, reason: 'empty-name' };
    if (clashes(s.live, name)) {
      return { ok: false, reason: 'name-taken', suggestion: suggestFreeName(name, s.live.map((l) => l.name)) };
    }
    const list: ShoppingList = { id: newId(), name, entries: [] };
    await this.repo.commit(s, {
      save: [list],
      order: [...s.live.map((l) => l.id), list.id],
      activeId: s.activeId ?? list.id,
    });
    return okValue(list);
  }

  /** Rename a Live list. The name is kept exactly as typed (no auto-correction). */
  async renameList(id: string, rawName: string): Promise<Result> {
    const s = await this.writable();
    if (!s) return { ok: false, reason: 'read-only' };
    const list = s.live.find((l) => l.id === id);
    if (!list) return s.archived.some((l) => l.id === id) ? { ok: false, reason: 'archived' } : { ok: false, reason: 'not-found' };
    const name = cleanName(rawName);
    if (!name) return { ok: false, reason: 'empty-name' };
    if (clashes(s.live, name, id)) {
      return { ok: false, reason: 'name-taken', suggestion: suggestFreeName(name, s.live.map((l) => l.name)) };
    }
    await this.repo.commit(s, { save: [{ ...list, name }] });
    return ok();
  }

  async setActive(id: string): Promise<Result> {
    const s = await this.writable();
    if (!s) return { ok: false, reason: 'read-only' };
    if (!s.live.some((l) => l.id === id)) return { ok: false, reason: 'not-found' };
    await this.repo.commit(s, { order: s.live.map((l) => l.id), activeId: id });
    return ok();
  }

  /**
   * Add one copy of a Card: to `listId` if given, else the Active list. Adding a
   * Card already on the list raises its quantity. With no Live lists, one is created.
   */
  async addCard(card: CardIdentity, listId?: string): Promise<Result<ShoppingList>> {
    if (!card.paper) return { ok: false, reason: 'digital-only' };
    const s = await this.writable();
    if (!s) return { ok: false, reason: 'read-only' };
    let target = s.live.find((l) => l.id === (listId ?? s.activeId));
    if (listId && !target) {
      return s.archived.some((l) => l.id === listId) ? { ok: false, reason: 'archived' } : { ok: false, reason: 'not-found' };
    }
    let order = s.live.map((l) => l.id);
    let activeId = s.activeId;
    if (!target) {
      target = { id: newId(), name: DEFAULT_LIST_NAME, entries: [] };
      order = [...order, target.id];
      activeId = target.id;
    }
    const existing = target.entries.find((e) => e.oracleId === card.oracleId);
    const entries = existing
      ? target.entries.map((e) => (e === existing ? { ...e, quantity: e.quantity + 1 } : e))
      : [...target.entries, { oracleId: card.oracleId, name: card.name, quantity: 1 }];
    const updated = { ...target, entries };
    await this.repo.commit(s, { save: [updated], order, activeId });
    return okValue(updated);
  }

  /**
   * Remove one copy of a Card from `listId` (default: the Active list). The Entry
   * is removed when its quantity reaches zero.
   */
  async removeOne(oracleId: string, listId?: string): Promise<Result> {
    const s = await this.writable();
    if (!s) return { ok: false, reason: 'read-only' };
    const id = listId ?? s.activeId;
    const list = s.live.find((l) => l.id === id);
    if (!list) return id && s.archived.some((l) => l.id === id) ? { ok: false, reason: 'archived' } : { ok: false, reason: 'not-found' };
    const entry = list.entries.find((e) => e.oracleId === oracleId);
    if (!entry) return { ok: false, reason: 'not-found' };
    const entries =
      entry.quantity > 1
        ? list.entries.map((e) => (e === entry ? { ...e, quantity: e.quantity - 1 } : e))
        : list.entries.filter((e) => e !== entry);
    await this.repo.commit(s, { save: [{ ...list, entries }] });
    return ok();
  }

  /** Set an Entry's quantity; zero or less removes it. */
  async setQuantity(listId: string, oracleId: string, quantity: number): Promise<Result> {
    const s = await this.writable();
    if (!s) return { ok: false, reason: 'read-only' };
    const list = s.live.find((l) => l.id === listId);
    if (!list) return s.archived.some((l) => l.id === listId) ? { ok: false, reason: 'archived' } : { ok: false, reason: 'not-found' };
    if (!list.entries.some((e) => e.oracleId === oracleId)) return { ok: false, reason: 'not-found' };
    const q = Number.isFinite(quantity) ? Math.floor(quantity) : 0;
    const entries =
      q > 0
        ? list.entries.map((e) => (e.oracleId === oracleId ? { ...e, quantity: q } : e))
        : list.entries.filter((e) => e.oracleId !== oracleId);
    await this.repo.commit(s, { save: [{ ...list, entries }] });
    return ok();
  }

  removeEntry(listId: string, oracleId: string): Promise<Result> {
    return this.setQuantity(listId, oracleId, 0);
  }

  /** Archive a Live list: it moves to this computer's local storage (ADR 0002). */
  async archiveList(id: string): Promise<Result> {
    const s = await this.writable();
    if (!s) return { ok: false, reason: 'read-only' };
    const list = s.live.find((l) => l.id === id);
    if (!list) return { ok: false, reason: 'not-found' };
    // Archiving a half-arrived list would keep only the half that is here.
    if (s.incomplete.has(id)) throw new Error(LIST_STILL_SYNCING);
    await this.repo.writeArchived([{ ...list, archivedAt: new Date().toISOString() }]);
    const order = s.live.filter((l) => l.id !== id).map((l) => l.id);
    try {
      await this.repo.commit(s, { drop: [id], order, activeId: s.activeId === id ? (order[0] ?? null) : s.activeId });
    } catch (err) {
      // The list is still Live, so it must not also appear as Archived.
      await this.repo.removeArchived(id).catch(() => undefined);
      throw err;
    }
    return ok();
  }

  /** Restore an Archived list to Live, optionally under a new name to resolve a clash. */
  async restoreList(id: string, rawName?: string): Promise<Result> {
    const s = await this.writable();
    if (!s) return { ok: false, reason: 'read-only' };
    const list = s.archived.find((l) => l.id === id);
    if (!list) return { ok: false, reason: 'not-found' };
    const name = cleanName(rawName ?? list.name);
    if (!name) return { ok: false, reason: 'empty-name' };
    if (clashes(s.live, name)) {
      return { ok: false, reason: 'name-taken', suggestion: suggestFreeName(name, s.live.map((l) => l.name)) };
    }
    const { archivedAt: _, ...rest } = list;
    // A restored list gets a new id: sync storage never reuses the id of a removed list.
    const liveId = newId();
    await this.repo.commit(s, {
      save: [{ ...rest, id: liveId, name }],
      order: [...s.live.map((l) => l.id), liveId],
      activeId: s.activeId ?? liveId,
    });
    // The restore has happened; a leftover archived copy is only a nuisance.
    await this.repo.removeArchived(id).catch((err) => console.warn('[Deck Forge]', err));
    return ok();
  }

  /** Permanently delete a Live or Archived list. */
  async deleteList(id: string): Promise<Result> {
    const s = await this.writable();
    if (!s) return { ok: false, reason: 'read-only' };
    if (s.archived.some((l) => l.id === id)) {
      await this.repo.removeArchived(id);
      return ok();
    }
    if (!s.live.some((l) => l.id === id)) return { ok: false, reason: 'not-found' };
    const order = s.live.filter((l) => l.id !== id).map((l) => l.id);
    await this.repo.commit(s, { drop: [id], order, activeId: s.activeId === id ? (order[0] ?? null) : s.activeId });
    return ok();
  }

  /**
   * Add lists from a Backup alongside the current ones. Archived lists are always
   * added; a Live list whose name clashes with a current Live list is not added
   * and is returned so the user can rename it. A list that is already here (same
   * name and entries, e.g. the same Backup restored twice) is skipped. A blank name
   * is refused.
   */
  async importLists(
    lists: ShoppingList[],
  ): Promise<Result<{ added: number; skipped: number; failed: number; clashes: ShoppingList[] }>> {
    const s = await this.writable();
    if (!s) return { ok: false, reason: 'read-only' };
    const named = lists.map((l) => ({ ...l, name: cleanName(l.name) }));
    if (named.some((l) => !l.name)) return { ok: false, reason: 'empty-name' };
    const existing = new Set([...s.live, ...s.archived].map(sameness));
    const live = [...s.live];
    const save: ShoppingList[] = [];
    const archive: ShoppingList[] = [];
    const pending: ShoppingList[] = [];
    let skipped = 0;
    for (const incoming of named) {
      if (existing.has(sameness(incoming))) {
        skipped++;
        continue;
      }
      // Always a new id: sync storage never reuses the id of a removed list, and
      // ids from a file become storage keys.
      const list = { ...incoming, id: newId() };
      if (list.archivedAt) {
        archive.push(list);
      } else if (clashes(live, list.name)) {
        pending.push(list);
      } else {
        save.push(list);
        live.push(list);
      }
    }
    // Live lists first: if sync refuses them, nothing was added and a retry is clean.
    if (save.length) {
      const order = live.map((l) => l.id);
      await this.repo.commit(s, { save, order, activeId: s.activeId ?? order[0] ?? null });
    }
    // The Live lists are in; report archived lists that couldn't be saved rather than failing.
    let failed = 0;
    await this.repo.writeArchived(archive).catch((err) => {
      console.warn('[Deck Forge]', err);
      failed = archive.length;
    });
    return okValue({ added: save.length + archive.length - failed, skipped, failed, clashes: pending });
  }
}

/** Lists that are both Live (or both Archived), with the same name (any case) and Entries, are the same list. */
function sameness(l: ShoppingList): string {
  const entries = l.entries.map((e) => `${e.oracleId}×${e.quantity}`).sort();
  return JSON.stringify([l.archivedAt ? 'archived' : 'live', nameKey(l.name), entries]);
}

/** Live lists (other than the Active one) holding a Card, with their quantities. */
export function otherListsWith(state: ShoppingState, oracleId: string): { name: string; quantity: number }[] {
  return state.live
    .filter((l) => l.id !== state.activeId)
    .flatMap((l) => {
      const e = l.entries.find((x) => x.oracleId === oracleId);
      return e ? [{ name: l.name, quantity: e.quantity }] : [];
    });
}
