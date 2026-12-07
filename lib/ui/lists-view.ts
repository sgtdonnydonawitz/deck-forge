import { browser } from 'wxt/browser';
import {
  createCardImages,
  createCardTypes,
  createStore,
  getListSort,
  getOpenIn,
  onListsChanged,
  setListSort,
  setOpenIn,
  storageErrorText,
  type OpenIn,
  type StoreApi,
} from '../extension/runtime';
import { SYNC_WARNING_THRESHOLD, type Failure } from '../domain/store';
import type { Entry, ShoppingList, ShoppingState } from '../domain/types';
import { arrangeEntries, UNKNOWN_TYPE, type ListSort } from '../domain/sorting';
import { exportLists } from '../domain/export';
import { BackupError, createBackup, parseBackup } from '../domain/backup';
import { cleanName, suggestFreeName } from '../domain/names';
import { massEntryLink, tipJarLink } from './support-links';

type Surface = 'popup' | 'sidepanel';

/** UI-only state that survives re-renders. */
interface ViewState {
  notice: { text: string; kind: 'info' | 'error' } | null;
  exportIds: Set<string> | null;
  confirmDelete: string | null;
  renaming: string | null;
  creating: boolean;
  createSuggestion: string | null;
  restoreClash: { id: string; suggestion: string } | null;
  backupClashes: ShoppingList[];
  openIn: OpenIn;
  sort: ListSort;
  /** Type lines of Cards, for sorting by type; null where the lookup failed. */
  types: Map<string, string | null>;
  /** This view's window, for opening or closing the side panel there. */
  windowId: number | undefined;
  /** True when shown in an ordinary tab (Backup opened from the popup). */
  inTab: boolean;
}

/**
 * The lists view, identical in the popup and the side panel. It holds no rules of
 * its own: every change goes through the ShoppingStore.
 */
export async function mountListsView(root: HTMLElement, surface: Surface) {
  const store = createStore();
  const view: ViewState = {
    notice: null,
    exportIds: null,
    confirmDelete: null,
    renaming: null,
    creating: false,
    createSuggestion: null,
    restoreClash: null,
    backupClashes: [],
    openIn: await getOpenIn(),
    sort: await getListSort(),
    types: new Map(),
    // Looked up now: the side panel may only be opened straight from a click.
    windowId: (await browser.windows.getCurrent()).id,
    inTab: (await browser.tabs.getCurrent()) !== undefined,
  };

  // Refreshes can overlap (a click and a change from another tab); only the
  // latest one may draw, so an older reading never replaces a newer one.
  let latest = 0;
  const refresh = async () => {
    const mine = ++latest;
    const s = await store.state();
    const missing = unknownTypes(s, view);
    // Type lines saved on this computer are read before drawing, so the list doesn't jump into place.
    if (missing.length) {
      for (const [id, t] of await cardTypes.cached(missing).catch(() => new Map<string, string>())) view.types.set(id, t);
    }
    if (mine !== latest) return;
    const kept = snapshot(root);
    render(root, surface, s, view, store, refresh);
    restore(root, kept);
    // The rest come from Scryfall; the list is drawn again when they arrive.
    const still = missing.filter((id) => !view.types.has(id));
    if (still.length) void lookUpTypes(still);
  };
  // One lookup at a time: the refresh after it picks up any Cards added meanwhile.
  let lookingUp = false;
  const lookUpTypes = async (ids: string[]) => {
    if (lookingUp) return;
    lookingUp = true;
    try {
      const found = await cardTypes.get(ids);
      for (const id of ids) view.types.set(id, found.get(id) ?? '');
    } catch {
      for (const id of ids) view.types.set(id, null);
    } finally {
      lookingUp = false;
    }
    await refresh();
  };
  onListsChanged(() => void refresh());

  // Only one of popup and side panel is in use: when the setting moves to the
  // other one (from either view), this one closes.
  browser.storage.onChanged.addListener((changes, area) => {
    const openIn = (changes.settings?.newValue as { openIn?: OpenIn } | undefined)?.openIn;
    if (area !== 'local' || !openIn) return;
    view.openIn = openIn;
    if (view.inTab || openIn === surface) return void refresh();
    if (surface === 'popup') window.close();
    else void closeSidePanel(view.windowId);
  });
  await refresh();
}

/** Cards on the Active list whose type line is needed, to sort by type, but not known yet. */
function unknownTypes(s: ShoppingState, view: ViewState): string[] {
  if (view.sort !== 'type') return [];
  const list = s.live.find((l) => l.id === s.activeId);
  return (list?.entries ?? []).map((e) => e.oracleId).filter((id) => !view.types.has(id));
}

/** Close the side panel this page is showing in. */
async function closeSidePanel(windowId: number | undefined) {
  // sidePanel.close() arrived in Chrome 141; before that, the page closes itself.
  if (windowId !== undefined && typeof browser.sidePanel.close === 'function') {
    try {
      await browser.sidePanel.close({ windowId });
      return;
    } catch {
      // fall through
    }
  }
  window.close();
}

// ---------------------------------------------------------------- keeping UI state across renders

/** What the user has open or is typing, which a re-render would otherwise lose. */
interface Kept {
  open: Map<string, boolean>;
  /** Typed text, with the value the field started from. */
  values: Map<string, { value: string; initial: string }>;
  focus: { key: string; start: number | null; end: number | null } | null;
}

function snapshot(root: HTMLElement): Kept {
  const open = new Map<string, boolean>();
  for (const d of root.querySelectorAll<HTMLDetailsElement>('details[data-key]')) open.set(d.dataset.key!, d.open);
  const values = new Map<string, { value: string; initial: string }>();
  const active = document.activeElement;
  let focus: Kept['focus'] = null;
  for (const input of root.querySelectorAll<HTMLInputElement>('input[data-key]')) {
    const focused = input === active;
    // Form fields keep what was typed; quantity boxes only while being edited.
    if (input.type === 'text' || focused) {
      values.set(input.dataset.key!, { value: input.value, initial: input.defaultValue });
    }
    if (focused) {
      let start: number | null = null;
      let end: number | null = null;
      try {
        start = input.selectionStart;
        end = input.selectionEnd;
      } catch {
        // number inputs have no selection
      }
      focus = { key: input.dataset.key!, start, end };
    }
  }
  // A menu keeps focus too; its value comes from the view, so it isn't kept.
  if (active instanceof HTMLSelectElement && active.dataset.key && root.contains(active)) {
    focus = { key: active.dataset.key, start: null, end: null };
  }
  return { open, values, focus };
}

function restore(root: HTMLElement, kept: Kept) {
  for (const d of root.querySelectorAll<HTMLDetailsElement>('details[data-key]')) {
    const was = kept.open.get(d.dataset.key!);
    // Sections opened on purpose (to show a clash form) stay open.
    if (was !== undefined && d.dataset.force === undefined) d.open = was;
  }
  for (const input of root.querySelectorAll<HTMLInputElement>('input[data-key]')) {
    const key = input.dataset.key!;
    const was = kept.values.get(key);
    // A field that now starts from something new (a suggested free name, a
    // quantity just saved or changed elsewhere) shows that instead of the old text.
    if (was !== undefined && was.initial === input.defaultValue) {
      input.value = was.value;
      input.dataset.restored = '';
    }
    if (kept.focus?.key === key) {
      input.dataset.restored = '';
      input.focus();
      try {
        if (kept.focus.start !== null) input.setSelectionRange(kept.focus.start, kept.focus.end);
      } catch {
        // number inputs have no selection
      }
    }
  }
  for (const select of root.querySelectorAll<HTMLSelectElement>('select[data-key]')) {
    if (kept.focus?.key === select.dataset.key) select.focus();
  }
}

function render(
  root: HTMLElement,
  surface: Surface,
  s: ShoppingState,
  view: ViewState,
  store: StoreApi,
  refresh: () => Promise<void>,
) {
  const fail = (r: Failure, what: string) => {
    view.notice = { kind: 'error', text: failureText(r, what) };
  };
  /** Run a change; if it fails, say why. */
  const act = async (op: () => Promise<{ ok: boolean }>, what = 'save that change') => {
    const r = await op();
    if (!r.ok) fail(r as Failure, what);
    await refresh();
  };
  const active = s.live.find((l) => l.id === s.activeId) ?? null;
  const parts: Node[] = [];
  // The hovered row is about to be replaced, so its preview would never close.
  preview?.remove();
  preview = null;
  previewFor = null;

  // --- header
  const header = h('header', 'bar');
  const title = h('h1', 'brand');
  const logo = h('img', '');
  logo.src = '/icon/32.png';
  logo.alt = '';
  logo.width = logo.height = 20;
  title.append(logo, 'Shopping Lists');
  header.append(title);
  if (surface === 'popup') {
    const toPanel = button('Open in side panel', 'link', () => {
      if (view.windowId === undefined) return;
      // Called straight from the click, before any await, as Chrome requires.
      browser.sidePanel.open({ windowId: view.windowId }).then(
        () => window.close(),
        (err: unknown) => {
          view.notice = { kind: 'error', text: `Couldn’t open the side panel (${err instanceof Error ? err.message : err}).` };
          void refresh();
        },
      );
    });
    header.append(toPanel);
  }
  parts.push(header);

  // --- banners
  if (s.readOnly) {
    parts.push(banner('These lists were saved by a newer version of the extension on another computer. Update the extension to edit them.', 'warn'));
  }
  if (s.syncUsage !== null && s.syncUsage >= SYNC_WARNING_THRESHOLD) {
    parts.push(
      banner(
        `Sync storage is ${Math.round(s.syncUsage * 100)}% full. Archive or delete lists you no longer need, or save a Backup.`,
        'warn',
      ),
    );
  }
  if (view.notice) {
    const b = banner(view.notice.text, view.notice.kind === 'error' ? 'error' : 'info');
    b.classList.add('notice');
    b.append(button('Dismiss', 'link', async () => ((view.notice = null), refresh())));
    parts.push(b);
  }

  // --- list switcher
  const switcher = h('section', 'switcher');
  const newList =
    s.readOnly || view.creating
      ? null
      : button('New list', s.live.length ? 'secondary' : 'primary', async () => ((view.creating = true), refresh()));
  if (s.live.length) {
    const field = h('div', 'field');
    const label = h('label', 'muted small', 'Adding to');
    const select = document.createElement('select');
    select.id = label.htmlFor = 'active-list';
    select.disabled = s.readOnly;
    for (const l of s.live) {
      const opt = new Option(`${l.name} (${count(l)})`, l.id, false, l.id === s.activeId);
      select.append(opt);
    }
    select.addEventListener('change', () => act(() => store.setActive(select.value), 'switch lists'));
    const pick = h('div', 'pick');
    pick.append(select);
    if (newList) pick.append(newList);
    field.append(label, pick);
    switcher.append(field);
  } else {
    switcher.append(h('p', 'muted', 'No lists yet. Click + on any card in Scryfall’s results, or create a list.'));
    if (newList) switcher.append(newList);
  }
  if (!s.readOnly) {
    if (view.creating) {
      const form = inlineForm('create', view.createSuggestion ?? '', 'Create', async (name) => {
        const r = await store.createList(name);
        if (r.ok) {
          view.creating = false;
          view.createSuggestion = null;
          const made = await store.setActive(r.value.id);
          if (!made.ok) fail(made, 'switch to the new list');
        } else if (r.reason === 'name-taken') {
          view.createSuggestion = r.suggestion;
          fail(r, 'create the list');
        } else fail(r, 'create the list');
        await refresh();
      }, async () => ((view.creating = false), (view.createSuggestion = null), refresh()));
      form.querySelector('input')!.placeholder = 'List name, e.g. golgari deck';
      switcher.append(form);
    }
  }
  parts.push(switcher);

  // --- Active list
  if (active) parts.push(renderActive(active, s, view, store, act, fail, refresh));

  // --- Export
  if (s.live.length) parts.push(renderExport(s, view, refresh));

  // --- archived
  if (s.archived.length) parts.push(renderArchived(s, view, store, fail, refresh));

  // --- Backup and settings
  parts.push(surface === 'popup' ? renderBackupLink() : renderBackup(s, view, store, refresh));
  const settings = section('settings');
  settings.append(summary('Settings'));
  const p = h('p', 'muted', 'The toolbar icon opens:');
  settings.append(p);
  for (const [value, text] of [
    ['sidepanel', 'Side panel (stays open while you search)'],
    ['popup', 'Popup'],
  ] as const) {
    const lab = h('label', 'radio');
    const radio = document.createElement('input');
    radio.type = 'radio';
    radio.name = 'openIn';
    radio.checked = view.openIn === value;
    radio.addEventListener('change', () => {
      view.openIn = value;
      // Choosing the side panel from the popup opens it here and now: Chrome only
      // allows that straight from the click, before anything is awaited.
      if (surface === 'popup' && !view.inTab && value === 'sidepanel' && view.windowId !== undefined) {
        browser.sidePanel.open({ windowId: view.windowId }).catch(() => undefined);
      }
      // Saving the setting closes the view that is no longer chosen (see mountListsView).
      void setOpenIn(value);
    });
    lab.append(radio, text);
    settings.append(lab);
  }
  parts.push(settings);

  // --- tip jar
  const tip = tipJarLink();
  if (tip) {
    const footer = h('footer', 'support muted small', 'Find this useful? ');
    const a = h('a', 'tip', 'Leave a tip');
    a.href = tip;
    a.target = '_blank';
    footer.append(a);
    parts.push(footer);
  }

  root.replaceChildren(...parts);
}

function renderActive(
  list: ShoppingList,
  s: ShoppingState,
  view: ViewState,
  store: StoreApi,
  act: (op: () => Promise<{ ok: boolean }>, what?: string) => Promise<void>,
  fail: (r: Failure, what: string) => void,
  refresh: () => Promise<void>,
) {
  const sec = h('section', 'section active');
  const title = h('div', 'row');
  if (view.renaming === list.id) {
    title.append(
      inlineForm(`rename:${list.id}`, list.name, 'Rename', async (name) => {
        const r = await store.renameList(list.id, name);
        if (r.ok) view.renaming = null;
        else fail(r, 'rename the list');
        await refresh();
      }, async () => ((view.renaming = null), refresh())),
    );
  } else {
    title.append(h('h2', '', list.name));
    if (!s.readOnly && view.confirmDelete !== list.id) {
      const tools = h('div', 'tools');
      tools.append(
        button('Rename', 'link', async () => ((view.renaming = list.id), refresh())),
        button('Archive', 'link', async () => {
          const r = await store.archiveList(list.id);
          if (r.ok) {
            view.notice = {
              kind: 'info',
              text: `“${list.name}” is archived. Archived lists live only on this computer, so save a Backup to keep them safe.`,
            };
          } else fail(r, 'archive the list');
          await refresh();
        }),
        deleteButton(list, view, refresh),
      );
      title.append(tools);
    }
  }
  sec.append(title);
  if (!s.readOnly && view.confirmDelete === list.id) sec.append(deleteConfirm(list, view, store, fail, refresh));

  if (list.entries.length === 0) {
    sec.append(h('p', 'muted', 'Empty. Hover a card in Scryfall’s results and click +.'));
    return sec;
  }
  if (list.entries.length > 1) sec.append(sortMenu(view, refresh));
  const table = h('table', 'entries');
  // Cards not known yet are being looked up (see lookUpTypes); null ones failed.
  const lookingUp = list.entries.some((e) => !view.types.has(e.oracleId));
  for (const group of arrangeEntries(list.entries, view.sort, (id) => view.types.get(id) ?? undefined)) {
    if (group.heading) {
      const tr = h('tr', 'group');
      const th = h('th', '', group.heading === UNKNOWN_TYPE && lookingUp ? 'Looking up types…' : group.heading);
      th.colSpan = 3;
      th.scope = 'colgroup';
      th.append(h('span', 'count', String(count(group))));
      if (group.heading === UNKNOWN_TYPE && !lookingUp) {
        th.append(button('Try again', 'link', async () => (forgetFailedTypes(view), refresh())));
      }
      tr.append(th);
      table.append(tr);
    }
    for (const e of group.entries) table.append(entryRow(list, e, s, store, act));
  }
  sec.append(table, h('p', 'list-foot muted small', cardCount(count(list))));
  return sec;
}

const SORTS: [ListSort, string][] = [
  ['type', 'Type'],
  ['name', 'Name'],
  ['added', 'Order added'],
];

function sortMenu(view: ViewState, refresh: () => Promise<void>) {
  const bar = h('div', 'sort-bar');
  const label = h('label', 'muted small', 'Sort by');
  const select = document.createElement('select');
  select.id = label.htmlFor = 'sort';
  select.dataset.key = 'sort';
  for (const [value, text] of SORTS) select.append(new Option(text, value, false, value === view.sort));
  select.addEventListener('change', () => {
    view.sort = select.value as ListSort;
    forgetFailedTypes(view);
    void setListSort(view.sort);
    void refresh();
  });
  bar.append(label, select);
  return bar;
}

/** So Cards whose type lookup failed are looked up again. */
function forgetFailedTypes(view: ViewState) {
  for (const [id, t] of view.types) if (t === null) view.types.delete(id);
}

function entryRow(
  list: ShoppingList,
  e: Entry,
  s: ShoppingState,
  store: StoreApi,
  act: (op: () => Promise<{ ok: boolean }>, what?: string) => Promise<void>,
) {
  const tr = h('tr', '');
  const qty = document.createElement('input');
  qty.type = 'number';
  qty.min = '0';
  qty.defaultValue = String(e.quantity);
  qty.disabled = s.readOnly;
  qty.className = 'qty';
  qty.dataset.key = `qty:${list.id}:${e.oracleId}`;
  qty.addEventListener('change', () => {
    const n = Number(qty.value);
    // An emptied box, a fraction or anything else odd is a half-finished edit: put the quantity back.
    // Removing takes an explicit 0 or the × button.
    if (qty.value.trim() === '' || !Number.isInteger(n) || n < 0) {
      qty.value = String(e.quantity);
      return;
    }
    void act(() => store.setQuantity(list.id, e.oracleId, n), 'change the quantity');
  });
  const name = h('td', 'name');
  const link = document.createElement('a');
  link.href = `https://scryfall.com/search?q=${encodeURIComponent(`oracleid:${e.oracleId}`)}`;
  link.target = '_blank';
  link.textContent = e.name;
  name.append(link);
  attachPreview(link, e.oracleId, e.name);
  const qtyCell = h('td', 'q');
  qtyCell.append(qty);
  const rm = h('td', 'rm');
  if (!s.readOnly) {
    const x = button('×', 'icon', () => act(() => store.removeEntry(list.id, e.oracleId), 'remove the card'));
    x.title = `Remove ${e.name}`;
    rm.append(x);
  }
  tr.append(qtyCell, name, rm);
  return tr;
}

function renderExport(s: ShoppingState, view: ViewState, refresh: () => Promise<void>) {
  const sec = section('export');
  sec.append(summary('Export'));
  const ids = view.exportIds ?? new Set(s.activeId ? [s.activeId] : []);
  const checks = h('div', 'checks');
  for (const l of s.live) {
    const lab = h('label', 'check');
    const box = document.createElement('input');
    box.type = 'checkbox';
    box.checked = ids.has(l.id);
    box.addEventListener('change', () => {
      const next = new Set(ids);
      if (box.checked) next.add(l.id);
      else next.delete(l.id);
      view.exportIds = next;
      void refresh();
    });
    lab.append(box, h('span', '', l.name), h('span', 'count', String(count(l))));
    checks.append(lab);
  }
  sec.append(checks);
  const chosen = s.live.filter((l) => ids.has(l.id));
  const text = exportLists(chosen);
  const area = document.createElement('textarea');
  area.className = 'export-text';
  area.readOnly = true;
  area.rows = Math.min(12, Math.max(3, text.split('\n').length));
  area.value = text;
  sec.append(area);
  const row = h('div', 'row');
  const copy = button('Copy', 'primary copy', async () => {
    try {
      await navigator.clipboard.writeText(text);
      // Said on the button itself: a banner at the top may be scrolled out of sight.
      copy.textContent = 'Copied ✓';
      setTimeout(() => (copy.textContent = 'Copy'), 2_000);
    } catch {
      view.notice = { kind: 'error', text: 'Couldn’t copy automatically. The list is selected: press Ctrl+C (⌘C on a Mac).' };
      await refresh();
      // Selected after redrawing, which replaces the text box.
      const fresh = document.querySelector<HTMLTextAreaElement>('textarea.export-text');
      fresh?.focus();
      fresh?.select();
    }
  });
  row.append(copy);
  const massEntry = massEntryLink();
  const tcg = document.createElement('a');
  tcg.href = massEntry.href;
  tcg.target = '_blank';
  tcg.textContent = 'Open TCGplayer Mass Entry ↗';
  tcg.className = 'ext';
  row.append(tcg);
  sec.append(row);
  // The Chrome Web Store requires affiliate links to be disclosed where they appear.
  if (massEntry.affiliate) {
    sec.append(h('p', 'muted small', 'Affiliate link: if you buy through it, this extension earns a small commission at no extra cost to you.'));
  }
  return sec;
}

function renderArchived(
  s: ShoppingState,
  view: ViewState,
  store: StoreApi,
  fail: (r: Failure, what: string) => void,
  refresh: () => Promise<void>,
) {
  const sec = section('archived');
  if (view.restoreClash !== null || s.archived.some((l) => l.id === view.confirmDelete)) force(sec);
  sec.append(summary('Archived', s.archived.length, 'on this computer only'));
  for (const l of s.archived) {
    const item = section(`archived:${l.id}`, 'archived');
    const when = l.archivedAt ? new Date(l.archivedAt).toLocaleDateString() : '';
    const head = h('summary', '');
    head.append(h('span', '', l.name), h('span', 'meta muted small', [cardCount(count(l)), when].filter(Boolean).join(' · ')));
    item.append(head);
    item.append(h('pre', '', exportLists([l]) || '(empty)'));
    if (!s.readOnly) {
      const row = h('div', 'actions');
      if (view.restoreClash?.id === l.id) {
        row.append(
          h('span', 'small', 'A Live list already has this name. Restore as:'),
          inlineForm(`restore:${l.id}`, view.restoreClash.suggestion, 'Restore', async (name) => {
            const r = await store.restoreList(l.id, name);
            if (r.ok) view.restoreClash = null;
            else if (r.reason === 'name-taken') view.restoreClash = { id: l.id, suggestion: r.suggestion };
            else fail(r, 'restore the list');
            await refresh();
          }, async () => ((view.restoreClash = null), refresh())),
        );
        force(item);
        item.append(row);
      } else if (view.confirmDelete === l.id) {
        item.append(deleteConfirm(l, view, store, fail, refresh));
        force(item);
      } else {
        row.append(
          button('Restore', 'secondary', async () => {
            const r = await store.restoreList(l.id);
            if (!r.ok && r.reason === 'name-taken') view.restoreClash = { id: l.id, suggestion: r.suggestion };
            else if (!r.ok) fail(r, 'restore the list');
            await refresh();
          }),
          deleteButton(l, view, refresh),
        );
        item.append(row);
      }
    }
    sec.append(item);
  }
  return sec;
}

/**
 * The popup closes as soon as a file dialog opens, so Backup is done in a tab
 * (the same view as the side panel) instead.
 */
function renderBackupLink() {
  const sec = section('backup');
  sec.append(summary('Backup'));
  sec.append(h('p', 'muted small', 'A Backup file holds every list, including archived lists on this computer.'));
  const row = h('div', 'actions');
  row.append(
    button('Open Backup in a tab', 'secondary', async () => {
      await browser.tabs.create({ url: browser.runtime.getURL('/sidepanel.html#backup') });
      window.close();
    }),
  );
  sec.append(row);
  return sec;
}

function renderBackup(s: ShoppingState, view: ViewState, store: StoreApi, refresh: () => Promise<void>) {
  const sec = section('backup');
  if (view.backupClashes.length > 0) force(sec);
  else if (location.hash === '#backup') sec.open = true; // opened from the popup
  sec.append(summary('Backup'));
  sec.append(h('p', 'muted small', 'A Backup file holds every list, including archived lists on this computer.'));
  const row = h('div', 'actions');
  row.append(
    button('Save Backup', 'secondary', async () => {
      const blob = new Blob([createBackup(s.live, s.archived)], { type: 'application/json' });
      const a = document.createElement('a');
      a.href = URL.createObjectURL(blob);
      a.download = `deck-forge-backup-${new Date().toISOString().slice(0, 10)}.json`;
      a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 5_000);
    }),
  );
  if (!s.readOnly) {
    const file = document.createElement('input');
    file.type = 'file';
    file.accept = 'application/json,.json';
    file.hidden = true;
    file.addEventListener('change', async () => {
      const f = file.files?.[0];
      if (!f) return;
      try {
        const lists = parseBackup(await f.text());
        const r = await store.importLists(lists);
        if (!r.ok) {
          view.notice = { kind: 'error', text: failureText(r, 'restore the Backup') };
        } else {
          view.backupClashes = [];
          const { added, skipped, failed, clashes } = r.value;
          const lists = (n: number) => `${n} list${n === 1 ? '' : 's'}`;
          view.backupClashes = clashes;
          view.notice = {
            kind: failed ? 'error' : 'info',
            text:
              `Restored ${lists(added)}.` +
              (skipped ? ` ${lists(skipped)} you already have ${skipped === 1 ? 'was' : 'were'} skipped.` : '') +
              (failed ? ` ${lists(failed)} couldn’t be saved as archived; try restoring again.` : '') +
              (clashes.length ? ` ${clashes.length} need${clashes.length === 1 ? 's' : ''} a new name (below).` : ''),
          };
        }
      } catch (err) {
        view.notice = { kind: 'error', text: err instanceof BackupError ? err.message : 'Could not read that file.' };
      }
      file.value = ''; // so choosing the same file again still restores it
      await refresh();
    });
    row.append(file, button('Restore Backup', 'secondary', async () => file.click()));
  }
  sec.append(row);

  for (const clash of view.backupClashes) {
    const item = h('div', 'clash');
    item.append(h('span', 'small', `“${clash.name}” from the Backup clashes with a Live list. Add it as:`));
    item.append(
      inlineForm(`backup:${clash.id}`, suggestFreeName(clash.name, s.live.map((l) => l.name)), 'Add', async (name) => {
        const r = await store.importLists([{ ...clash, name }]);
        if (r.ok) {
          view.backupClashes = view.backupClashes.filter((c) => c !== clash).concat(r.value.clashes);
          if (r.value.clashes.length) {
            view.notice = { kind: 'error', text: `A Live list is already called “${cleanName(name)}”. Try another name.` };
          } else if (r.value.skipped) {
            view.notice = { kind: 'info', text: `You already have “${cleanName(name)}” with the same cards, so nothing was added.` };
          } else if (r.value.failed) {
            view.notice = { kind: 'error', text: 'The list couldn’t be saved. Try again.' };
          }
        } else view.notice = { kind: 'error', text: failureText(r, 'add the list') };
        await refresh();
      }, async () => ((view.backupClashes = view.backupClashes.filter((c) => c !== clash)), refresh())),
    );
    sec.append(item);
  }
  return sec;
}

/** Asks to confirm, in place of the list's other actions (see deleteConfirm). */
function deleteButton(list: ShoppingList, view: ViewState, refresh: () => Promise<void>) {
  return button('Delete', 'link danger-text', async () => ((view.confirmDelete = list.id), refresh()));
}

function deleteConfirm(
  list: ShoppingList,
  view: ViewState,
  store: StoreApi,
  fail: (r: Failure, what: string) => void,
  refresh: () => Promise<void>,
) {
  const wrap = h('div', 'confirm');
  wrap.append(
    h('span', 'msg', `Delete “${list.name}” permanently? This can’t be undone.`),
    button('Delete', 'danger', async () => {
      const r = await store.deleteList(list.id);
      if (!r.ok) fail(r, 'delete the list');
      view.confirmDelete = null;
      await refresh();
    }),
    button('Cancel', 'secondary', async () => ((view.confirmDelete = null), refresh())),
  );
  return wrap;
}

function failureText(r: Failure, what: string): string {
  switch (r.reason) {
    case 'name-taken':
      return `Couldn’t ${what}: a Live list already has that name. Try “${r.suggestion}”.`;
    case 'empty-name':
      return `Couldn’t ${what}: the name is empty.`;
    case 'read-only':
      return `Couldn’t ${what}: update the extension to edit these lists.`;
    case 'archived':
      return `Couldn’t ${what}: archived lists are read-only. Restore it first.`;
    case 'digital-only':
      return 'That card only exists digitally, so it can’t go on a Shopping List.';
    case 'not-found':
      return `Couldn’t ${what}: it is no longer there (perhaps changed on another computer).`;
    case 'storage-error':
      return `Couldn’t ${what}. ${storageErrorText(r.message)}`;
  }
}

// ---------------------------------------------------------------- card preview

const images = createCardImages();
const cardTypes = createCardTypes();
let preview: HTMLElement | null = null;
let previewFor: HTMLElement | null = null;
/** Latest pointer position over a card name. */
const pointer = { x: 0, y: 0 };

/** Show the card's image next to the cursor while hovering its name. */
function attachPreview(anchor: HTMLElement, oracleId: string, name: string) {
  let timer: ReturnType<typeof setTimeout> | undefined;
  anchor.addEventListener('mouseenter', (ev) => {
    pointer.x = ev.clientX;
    pointer.y = ev.clientY;
    previewFor = anchor;
    timer = setTimeout(async () => {
      const urls = await images.get(oracleId).catch(() => []);
      if (previewFor !== anchor || urls.length === 0) return;
      showPreview(urls, name);
    }, 150);
  });
  anchor.addEventListener('mousemove', (ev) => {
    pointer.x = ev.clientX;
    pointer.y = ev.clientY;
    if (preview && previewFor === anchor) placePreview();
  });
  anchor.addEventListener('mouseleave', () => {
    clearTimeout(timer);
    if (previewFor === anchor) previewFor = null;
    preview?.remove();
    preview = null;
  });
}

function showPreview(urls: string[], name: string) {
  preview?.remove();
  preview = h('div', 'card-preview');
  // Two faces side by side need narrower images to fit the panel.
  const width = Math.min(urls.length > 1 ? 170 : 250, (window.innerWidth - 24) / urls.length);
  for (const url of urls) {
    const img = document.createElement('img');
    img.src = url;
    img.alt = name;
    img.width = width;
    // Its size is known once loaded; place it at the pointer's position now.
    img.addEventListener('load', () => placePreview());
    preview.append(img);
  }
  document.body.append(preview);
  placePreview();
}

/** Keep the preview fully inside the window, below or above the cursor. */
function placePreview() {
  if (!preview) return;
  const { x, y } = pointer;
  const r = preview.getBoundingClientRect();
  const left = Math.max(8, Math.min(x - r.width / 2, window.innerWidth - r.width - 8));
  const below = y + 16;
  const top = below + r.height <= window.innerHeight - 8 ? below : Math.max(8, y - r.height - 16);
  preview.style.left = `${left}px`;
  preview.style.top = `${top}px`;
}

// ---------------------------------------------------------------- helpers

const count = (l: { entries: Entry[] }) => l.entries.reduce((n, e) => n + e.quantity, 0);
const cardCount = (n: number) => `${n} card${n === 1 ? '' : 's'}`;

function h<K extends keyof HTMLElementTagNameMap>(tag: K, cls: string, text?: string) {
  const node = document.createElement(tag);
  if (cls) node.className = cls;
  if (text !== undefined) node.textContent = text;
  return node;
}

function banner(text: string, kind: 'warn' | 'error' | 'info') {
  return h('div', `banner ${kind}`, text);
}

function button(text: string, cls: string, onClick: () => unknown) {
  const b = h('button', `btn ${cls}`, text);
  b.type = 'button';
  b.addEventListener('click', () => void onClick());
  return b;
}

/** A collapsible section whose open state survives re-renders. */
function section(key: string, cls = 'section') {
  const d = h('details', cls);
  d.dataset.key = key;
  return d;
}

/** A section's heading, with an optional count and a quieter note. */
function summary(text: string, n?: number, note?: string) {
  const s = h('summary', '', text);
  if (n !== undefined) s.append(h('span', 'count', String(n)));
  if (note) s.append(h('span', 'note muted small', note));
  return s;
}

/** Open a section whatever the user last did with it, to show something they must answer. */
function force(d: HTMLDetailsElement) {
  d.open = true;
  d.dataset.force = '';
}

function inlineForm(
  key: string,
  value: string,
  label: string,
  onSubmit: (v: string) => Promise<void>,
  onCancel: () => Promise<void>,
) {
  const form = h('form', 'inline');
  const input = document.createElement('input');
  input.type = 'text';
  input.defaultValue = value;
  input.dataset.key = `form:${key}`;
  form.append(input, button(label, 'primary', () => form.requestSubmit()), button('Cancel', 'link', onCancel));
  form.addEventListener('submit', (e) => {
    e.preventDefault();
    void onSubmit(input.value);
  });
  // Focus a newly shown form; a form redrawn while in use keeps its text and cursor.
  setTimeout(() => {
    if (input.dataset.restored !== undefined || !input.isConnected) return;
    input.focus();
    input.select();
  });
  return form;
}
