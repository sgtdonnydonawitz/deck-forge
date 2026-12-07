import './style.css';
import { readGrid } from '../../lib/scryfall/grid-reader';
import {
  createResolver,
  createStore,
  onListsChanged,
  scryfallApi,
  storageErrorText,
  type PageMessage,
} from '../../lib/extension/runtime';
import { otherListsWith, type Failure } from '../../lib/domain/store';
import type { CardIdentity, ShoppingState } from '../../lib/domain/types';
import { installSyntaxHints } from './hints-overlay';
import { loadCatalogs } from '../../lib/hints/catalogs';
import { EMPTY_CATALOGS, type Catalogs } from '../../lib/hints/engine';
import { convertQuery } from '../../lib/hints/phrases';

export default defineContentScript({
  matches: ['https://scryfall.com/*'],
  main() {
    // Never break scryfall.com: every feature fails silently on its own.
    void safely(() => startGrid());
    void safely(() => startHints());
    void safely(() => startSyntaxSuggestion());
  },
});

async function safely(fn: () => Promise<void> | void) {
  try {
    await fn();
  } catch (err) {
    console.warn('[Deck Forge]', err);
  }
}

type GridStatus = PageMessage extends { status: infer S } ? S : never;
let reported: GridStatus | null = null;

/** Tell the background whether add buttons work here, only when that changes. */
function report(status: GridStatus) {
  if (status === reported) return;
  reported = status;
  browser.runtime.sendMessage({ type: 'grid-status', status } satisfies PageMessage).catch(() => {});
}

/** Elements the extension adds to the page. */
const OWN = '.ssa-controls, .ssa-menu, .ssa-hints, .ssa-suggest';
function isOwn(node: Node): boolean {
  const el = node instanceof Element ? node : node.parentElement;
  return !!el?.closest(OWN);
}
/** True when a DOM change was made by the extension itself. */
function ownChange(r: MutationRecord): boolean {
  if (isOwn(r.target)) return true;
  const nodes = [...r.addedNodes, ...r.removedNodes];
  return nodes.length > 0 && nodes.every((n) => n instanceof Element && n.matches(OWN));
}

// ---------------------------------------------------------------- grid buttons

const store = createStore();
const resolver = createResolver();
/** Resolved Card for each Printing on the page. */
const cards = new Map<string, CardIdentity>();
/** Printings Scryfall returned no Card for. */
const unresolvable = new Set<string>();
let state: ShoppingState | null = null;

async function startGrid() {
  const url = new URL(location.href);
  const first = readGrid(document, url);
  // Pages without a grid are fine: this clears a warning left from an earlier page.
  if (first.status === 'no-grid') return report('ok');
  if (first.status === 'unrecognised') return report('unrecognised');

  // Watch first, so a failed first pass (offline, Scryfall busy) is retried later.
  onListsChanged(() => void safely(async () => {
    state = await store.state();
    renderAll();
  }));

  // Scryfall may add tiles after load; pick them up.
  let pending = false;
  new MutationObserver((records) => {
    if (pending || records.every(ownChange)) return;
    pending = true;
    setTimeout(() => {
      pending = false;
      void safely(decorate);
    }, 300);
  }).observe(document.body, { childList: true, subtree: true });

  // First pass, retried a few times if Scryfall or the network is briefly unavailable.
  for (const delay of [0, 3_000, 10_000, 30_000]) {
    if (delay) await new Promise((r) => setTimeout(r, delay));
    try {
      await decorate();
      return;
    } catch (err) {
      console.warn('[Deck Forge] will retry:', err);
    }
  }
}

async function decorate() {
  // Controls are drawn from the lists, so read them first.
  state ??= await store.state();
  const reading = readGrid(document, new URL(location.href));
  if (reading.status === 'unrecognised') return report('unrecognised');
  if (reading.status !== 'grid') return;
  report('ok');
  const fresh = reading.cards.filter((c) => !c.tile.querySelector('.ssa-controls') && !unresolvable.has(c.printingId));
  if (fresh.length === 0) return;
  const unresolved = fresh.map((c) => c.printingId).filter((id) => !cards.has(id));
  if (unresolved.length) {
    const found = await resolver.resolve(unresolved);
    for (const id of unresolved) {
      const card = found.get(id);
      if (card) cards.set(id, card);
      // Asked once per page: Scryfall didn't know this Printing, so don't keep asking.
      else unresolvable.add(id);
    }
  }
  for (const { tile, printingId } of fresh) {
    // Tiles without a Card get no controls (an unexpected failure is retried on the next pass).
    if (tile.querySelector('.ssa-controls') || !cards.has(printingId)) continue;
    const controls = document.createElement('div');
    controls.className = 'ssa-controls';
    controls.dataset.printingId = printingId;
    tile.classList.add('ssa-tile');
    tile.appendChild(controls);
    render(controls);
  }
}

function renderAll() {
  for (const el of document.querySelectorAll<HTMLElement>('.ssa-controls')) render(el);
}

function render(controls: HTMLElement) {
  const card = cards.get(controls.dataset.printingId!);
  controls.replaceChildren();
  if (!card || !state) return;

  if (!card.paper) {
    const notice = el('span', 'ssa-digital', 'Digital only');
    notice.append(el('span', 'ssa-tip', 'Not a physical card: it only exists in digital games, so it can’t be bought.'));
    controls.append(notice);
    return;
  }

  const active = state.live.find((l) => l.id === state!.activeId);
  const qty = active?.entries.find((e) => e.oracleId === card.oracleId)?.quantity ?? 0;
  const others = otherListsWith(state, card.oracleId);

  if (qty > 0) {
    const minus = el('button', 'ssa-minus', '−');
    minus.title = qty > 1 ? `Remove one ${card.name} (leaves ${qty - 1})` : `Remove ${card.name} from “${active!.name}”`;
    minus.disabled = state.readOnly;
    minus.addEventListener('click', (e) => {
      stop(e);
      void safely(async () => {
        // The list this button shows, even if the Active list changed meanwhile.
        const r = await store.removeOne(card.oracleId, active!.id);
        // Already gone (e.g. a quick double click): the redraw shows that by itself.
        if (r.ok || r.reason !== 'not-found') explain(controls, r);
      });
    });
    controls.append(minus, el('span', 'ssa-marker', `✓ ×${qty}`));
  }
  if (others.length) {
    const also = el('span', 'ssa-also', '•');
    also.append(el('span', 'ssa-tip', `Also on: ${others.map((o) => `${o.name} ×${o.quantity}`).join(', ')}`));
    controls.append(also);
  }

  const add = el('button', 'ssa-add', '+');
  add.title = state.readOnly
    ? 'Update the extension to edit your lists'
    : `Add ${card.name} to ${active ? `“${active.name}”` : 'a new Shopping List'}`;
  add.disabled = state.readOnly;
  add.addEventListener('click', (e) => {
    stop(e);
    // The list named in the tooltip; with no lists yet, the store creates one.
    void safely(async () => explain(controls, await store.addCard(card, active?.id)));
  });
  controls.append(add);

  const more = el('button', 'ssa-more', '▾');
  more.title = 'Add to a different list';
  more.disabled = state.readOnly;
  more.addEventListener('click', (e) => {
    stop(e);
    toggleMenu(controls, card);
  });
  controls.append(more);
}

function toggleMenu(controls: HTMLElement, card: CardIdentity) {
  const existing = controls.querySelector('.ssa-menu');
  document.querySelectorAll('.ssa-menu').forEach((m) => m.remove());
  if (existing || !state) return;
  const menu = el('div', 'ssa-menu');
  const targets = state.live.filter((l) => l.id !== state!.activeId);
  if (targets.length === 0) menu.append(el('div', 'ssa-menu-empty', 'No other lists. Create one from the toolbar icon.'));
  for (const list of targets) {
    const item = el('button', 'ssa-menu-item', `Add to ${list.name}`);
    item.addEventListener('click', (e) => {
      stop(e);
      menu.remove();
      void safely(async () => explain(controls, await store.addCard(card, list.id)));
    });
    menu.append(item);
  }
  controls.append(menu);
  setTimeout(() => document.addEventListener('click', () => menu.remove(), { once: true }));
}

/** Show why a change failed, on the card, for a few seconds. */
function explain(controls: HTMLElement, result: { ok: true } | Failure) {
  if (result.ok) return;
  const text =
    result.reason === 'storage-error'
      ? storageErrorText(result.message)
      : result.reason === 'read-only'
        ? 'Update the extension to edit your lists.'
        : result.reason === 'not-found' || result.reason === 'archived'
          ? 'That list is no longer Live. Pick another list from the toolbar icon.'
          : 'Couldn’t change the list.';
  controls.querySelector('.ssa-error')?.remove();
  const note = el('div', 'ssa-error', text);
  controls.append(note);
  setTimeout(() => note.remove(), 5_000);
}

/** Clicks must not follow the tile's link to the card page. */
function stop(e: Event) {
  e.preventDefault();
  e.stopPropagation();
}

function el<K extends keyof HTMLElementTagNameMap>(tag: K, cls: string, text?: string) {
  const node = document.createElement(tag);
  node.className = cls;
  if (text) node.textContent = text;
  if (node instanceof HTMLButtonElement) node.type = 'button';
  return node;
}

// ---------------------------------------------------------------- syntax hints

let catalogsPromise: Promise<Catalogs> | null = null;
const getCatalogs = () => (catalogsPromise ??= loadCatalogs(scryfallApi, browser.storage.local));

async function startHints() {
  let catalogs: Catalogs = EMPTY_CATALOGS;
  const hints = installSyntaxHints(() => catalogs);
  catalogs = await getCatalogs();
  // Words like "artifacts" only translate once the type lists have arrived.
  hints.refresh();
}

/**
 * Safety net: when a plain-English search went to Scryfall as a card-name search,
 * offer the same request converted to syntax, as a link under the result count.
 */
async function startSyntaxSuggestion() {
  const url = new URL(location.href);
  const q = url.searchParams.get('q');
  if (url.pathname !== '/search' || !q) return;
  const info = document.querySelector('.search-info');
  if (!info) return;
  const c = convertQuery(q, await getCatalogs());
  if (!c || c.query === q.trim().replace(/\s+/g, ' ')) return;

  const linkTo = (query: string) => {
    const target = new URL(url);
    target.searchParams.set('q', query);
    target.searchParams.delete('page');
    const link = document.createElement('a');
    link.href = target.toString();
    link.textContent = query;
    return link;
  };
  const bar = el('div', 'ssa-suggest');
  bar.append('Scryfall searched card names for your words. Try it as a search instead: ', linkTo(c.textQuery ?? c.query));
  if (c.textQuery) {
    bar.append(el('span', 'ssa-suggest-note', ` (finds “${c.kept.join(' ')}” in rules text) · or names only: `), linkTo(c.query));
  }
  info.append(bar);
}
