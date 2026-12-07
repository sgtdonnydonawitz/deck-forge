import {
  createLocalStore,
  getOpenIn,
  onListsChanged,
  pruneCaches,
  runStoreMessage,
  type OpenIn,
  type PageMessage,
  type StoreMessage,
} from '../lib/extension/runtime';

const TITLE = 'Deck Forge';
const BROKEN_TITLE = `${TITLE}: Scryfall's layout changed, so add buttons are unavailable on this page. Your lists still work.`;
/** Tabs given their own tooltip. */
const TAB_TITLES_KEY = 'tabs-with-own-title';

export default defineBackground(() => {
  // The one store that runs every change to Shopping Lists (see createStore()).
  const store = createLocalStore();

  /** Make the toolbar icon open the popup or the side panel, per the user's setting. */
  async function applyOpenIn(openIn?: OpenIn) {
    const mode = openIn ?? (await getOpenIn());
    await browser.action.setPopup({ popup: mode === 'popup' ? 'popup.html' : '' });
    await browser.sidePanel.setPanelBehavior({ openPanelOnActionClick: mode === 'sidepanel' });
  }

  /** Tooltip shows the Active Shopping List's name. */
  async function titleText() {
    const s = await store.state();
    const active = s.live.find((l) => l.id === s.activeId);
    return active ? `${TITLE}: adding to "${active.name}"` : TITLE;
  }

  // A tab-specific tooltip overrides the general one until the tab closes, so
  // tabs that ever had one are remembered (with whether they show the warning)
  // and kept up to date. Session storage outlives the service worker.
  type TabTitles = Record<string, { broken: boolean }>;
  async function readTabTitles(): Promise<TabTitles> {
    return ((await browser.storage.session.get(TAB_TITLES_KEY))[TAB_TITLES_KEY] as TabTitles | undefined) ?? {};
  }
  async function writeTabTitles(tabs: TabTitles) {
    await browser.storage.session.set({ [TAB_TITLES_KEY]: tabs });
  }
  // Tooltip updates run one at a time so they can't undo each other.
  let titleQueue: Promise<unknown> = Promise.resolve();
  const serially = (fn: () => Promise<void>) => {
    const run = titleQueue.then(fn);
    titleQueue = run.catch(() => undefined);
    return run;
  };

  const updateTitles = () =>
    serially(async () => {
      const title = await titleText();
      await browser.action.setTitle({ title });
      const tabs = await readTabTitles();
      for (const [id, { broken }] of Object.entries(tabs)) {
        if (broken) continue;
        await browser.action.setTitle({ tabId: Number(id), title }).catch(() => delete tabs[id]);
      }
      await writeTabTitles(tabs);
    });

  const setGridStatus = (tabId: number, broken: boolean) =>
    serially(async () => {
      const tabs = await readTabTitles();
      // Nothing to undo on a tab that never had its own tooltip.
      if (!broken && !tabs[tabId]?.broken) return;
      tabs[tabId] = { broken };
      await writeTabTitles(tabs);
      await browser.action.setBadgeBackgroundColor({ tabId, color: '#b45309' });
      await browser.action.setBadgeText({ tabId, text: broken ? '!' : '' });
      await browser.action.setTitle({ tabId, title: broken ? BROKEN_TITLE : await titleText() });
    });

  const forgetTab = (tabId: number) =>
    serially(async () => {
      const tabs = await readTabTitles();
      if (!(tabId in tabs)) return;
      delete tabs[tabId];
      await writeTabTitles(tabs);
    });

  const quietly = (p: Promise<unknown>) => void p.catch((err) => console.warn(`[${TITLE}]`, err));

  browser.runtime.onInstalled.addListener(() => quietly(applyOpenIn().then(updateTitles).then(() => pruneCaches())));
  browser.runtime.onStartup.addListener(() => quietly(applyOpenIn().then(updateTitles).then(() => pruneCaches())));
  onListsChanged(() => quietly(updateTitles()));
  quietly(applyOpenIn().then(updateTitles));
  browser.storage.onChanged.addListener((changes, area) => {
    if (area === 'local' && changes.settings) {
      quietly(applyOpenIn((changes.settings.newValue as { openIn?: OpenIn } | undefined)?.openIn));
    }
  });
  browser.tabs.onRemoved.addListener((tabId) => quietly(forgetTab(tabId)));

  browser.runtime.onMessage.addListener((message: PageMessage | StoreMessage, sender, sendResponse) => {
    if (sender.id !== browser.runtime.id) return;
    if (message?.type === 'store') {
      void runStoreMessage(store, message).then(sendResponse);
      return true; // the reply is sent asynchronously
    }
    if (message?.type === 'grid-status' && sender.tab?.id !== undefined) {
      quietly(setGridStatus(sender.tab.id, message.status === 'unrecognised'));
    }
  });
});
