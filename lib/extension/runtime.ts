import { browser } from 'wxt/browser';
import { browserArea } from '../storage/area';
import { LIST_STILL_SYNCING, ListRepository } from '../storage/repository';
import { MUTATIONS, ShoppingStore, type Failure, type Mutation } from '../domain/store';
import { ScryfallApi } from '../scryfall/api';
import { CardResolver, storageCardCache } from '../scryfall/card-resolver';
import { CardImages, storageImageCache } from '../scryfall/card-images';
import { CardTypes, storageTypeCache } from '../scryfall/card-types';
import { LIST_SORTS, type ListSort } from '../domain/sorting';
import { pruneExpired } from '../storage/prune';

/** The store backed by the real chrome.storage areas. Only the background uses it directly. */
export function createLocalStore(): ShoppingStore {
  return new ShoppingStore(new ListRepository(browserArea(browser.storage.sync), browserArea(browser.storage.local)));
}

/** What pages and tabs can do with Shopping Lists. */
export type StoreApi = Pick<ShoppingStore, 'state' | 'removeEntry' | Mutation>;

/** Messages carrying store changes to the background. */
export type StoreMessage = { type: 'store'; op: Mutation; args: unknown[] };

/**
 * The store for pages and tabs: it reads storage directly, but sends every change
 * to the background, whose single store runs them one at a time. Changes from two
 * tabs, or a tab and the side panel, therefore can't overwrite each other.
 * A change that cannot be saved resolves to a 'storage-error' Failure.
 */
export function createStore(): StoreApi {
  const reader = createLocalStore();
  const send = async (op: Mutation, args: unknown[]) => {
    try {
      const reply = await browser.runtime.sendMessage({ type: 'store', op, args } satisfies StoreMessage);
      if (reply && typeof reply === 'object' && 'ok' in reply) return reply;
      return storageError('no reply from the extension');
    } catch (err) {
      return storageError(err);
    }
  };
  const api = { state: () => reader.state() } as Record<string, unknown>;
  for (const op of MUTATIONS) api[op] = (...args: unknown[]) => send(op, args);
  api.removeEntry = (listId: string, oracleId: string) => send('setQuantity', [listId, oracleId, 0]);
  return api as unknown as StoreApi;
}

/** Run a store change sent by a page or tab. Returns the reply to send back. */
export async function runStoreMessage(store: ShoppingStore, message: StoreMessage): Promise<unknown> {
  if (!(MUTATIONS as readonly string[]).includes(message.op) || !Array.isArray(message.args)) {
    return storageError('unknown change');
  }
  try {
    const op = store[message.op] as (...args: unknown[]) => Promise<unknown>;
    return await op.apply(store, message.args);
  } catch (err) {
    return storageError(err);
  }
}

export function storageError(err: unknown): Failure {
  return { ok: false, reason: 'storage-error', message: err instanceof Error ? err.message : String(err) };
}

/** Plain-English explanation of a storage-error message. */
export function storageErrorText(message: string): string {
  if (/MAX_WRITE_OPERATIONS_PER_HOUR/i.test(message)) {
    return 'Chrome limits how often synced lists can change, and this hour’s limit is used up. Try again later (at most an hour).';
  }
  if (/MAX_WRITE_OPERATIONS/i.test(message)) {
    return 'Chrome limits how often synced lists can change. Wait a minute, then try again.';
  }
  if (message.includes(LIST_STILL_SYNCING)) {
    return 'This list is still arriving from another computer. Try again in a moment.';
  }
  if (/QUOTA_BYTES_PER_ITEM/i.test(message)) {
    return 'That is too long to sync. Try a shorter list name.';
  }
  if (/QUOTA_BYTES/i.test(message)) {
    return 'Sync storage is full. Archive or delete lists you no longer need.';
  }
  if (/context invalidated|receiving end does not exist|no reply/i.test(message)) {
    return 'The extension was updated or restarted. Refresh this page, then try again.';
  }
  return `Chrome couldn’t save the change (${message}).`;
}

export const scryfallApi = new ScryfallApi();

export function createResolver(): CardResolver {
  return new CardResolver(scryfallApi, storageCardCache(browser.storage.local));
}

export function createCardImages(): CardImages {
  return new CardImages(scryfallApi, storageImageCache(browser.storage.local));
}

export function createCardTypes(): CardTypes {
  return new CardTypes(scryfallApi, storageTypeCache(browser.storage.local));
}

/** Call `listener` whenever any Shopping List data changes (on this or another computer). */
export function onListsChanged(listener: () => void): void {
  browser.storage.onChanged.addListener((changes, area) => {
    if (area === 'sync' || Object.keys(changes).some((k) => k.startsWith('archived:'))) listener();
  });
}

export type OpenIn = 'popup' | 'sidepanel';
const SETTINGS_KEY = 'settings';

export async function getOpenIn(): Promise<OpenIn> {
  const s = (await browser.storage.local.get(SETTINGS_KEY))[SETTINGS_KEY] as { openIn?: OpenIn } | undefined;
  return s?.openIn ?? 'sidepanel';
}

export async function setOpenIn(openIn: OpenIn): Promise<void> {
  await browser.storage.local.set({ [SETTINGS_KEY]: { openIn } });
}

/** Kept apart from the settings, whose changes can close the view (see mountListsView). */
const SORT_KEY = 'listSort';

/** How the lists view orders Entries, on this computer: by type until the user picks another. */
export async function getListSort(): Promise<ListSort> {
  const v = (await browser.storage.local.get(SORT_KEY))[SORT_KEY];
  return LIST_SORTS.includes(v as ListSort) ? (v as ListSort) : 'type';
}

export async function setListSort(sort: ListSort): Promise<void> {
  await browser.storage.local.set({ [SORT_KEY]: sort });
}

/** Messages from the Scryfall page script to the background. */
export type PageMessage = { type: 'grid-status'; status: 'ok' | 'unrecognised' };

/** Remove expired Card and image cache entries from local storage. */
export async function pruneCaches(now = Date.now()): Promise<void> {
  await pruneExpired(browserArea(browser.storage.local), now);
}
