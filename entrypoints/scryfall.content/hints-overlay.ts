import { syntaxHints, type Catalogs, type SyntaxHint } from '../../lib/hints/engine';

/** Scryfall's search boxes: the header box on every page and the homepage box. */
export const SEARCH_BOX_SELECTOR = '#header-search-field, input.homepage-form-field';

/**
 * Show Syntax Hints under Scryfall's search boxes. Listeners sit on the document,
 * not on the boxes, because Scryfall's page framework can replace the box element
 * after load. The overlay lives in <body>, never inside Scryfall's markup.
 * Tab or → accepts, ↑/↓ move, Esc dismisses; Enter is never intercepted.
 */
export function installSyntaxHints(catalogs: () => Catalogs) {
  const box = document.createElement('div');
  box.className = 'ssa-hints';
  box.hidden = true;
  document.body.appendChild(box);

  let input: HTMLInputElement | null = null;
  let hints: SyntaxHint[] = [];
  let selected = 0;

  const searchBox = (target: EventTarget | null): HTMLInputElement | null =>
    target instanceof HTMLInputElement && target.matches(SEARCH_BOX_SELECTOR) ? target : null;

  const close = () => {
    box.hidden = true;
    hints = [];
  };

  const position = () => {
    if (!input) return;
    const r = input.getBoundingClientRect();
    box.style.left = `${r.left + window.scrollX}px`;
    box.style.top = `${r.bottom + window.scrollY + 2}px`;
    box.style.minWidth = `${Math.min(Math.max(r.width, 280), 420)}px`;
  };

  const render = () => {
    box.replaceChildren(
      ...hints.map((h, i) => {
        const row = document.createElement('div');
        row.className = 'ssa-hint' + (i === selected ? ' ssa-hint-selected' : '');
        const label = document.createElement('code');
        label.textContent = h.label;
        const detail = document.createElement('span');
        detail.textContent = h.detail;
        row.append(label, detail);
        row.addEventListener('mousedown', (e) => {
          e.preventDefault();
          accept(h);
        });
        return row;
      }),
    );
    const foot = document.createElement('div');
    foot.className = 'ssa-hint-foot';
    foot.textContent = 'Tab to accept · ↑↓ to choose · Esc to close · Enter searches as typed';
    box.append(foot);
  };

  const update = () => {
    if (!input) return close();
    const cursor = input.selectionStart ?? input.value.length;
    if (input.selectionEnd !== input.selectionStart) return close();
    hints = syntaxHints(input.value, cursor, catalogs());
    selected = 0;
    if (hints.length === 0) return close();
    position();
    render();
    box.hidden = false;
  };

  const accept = (h: SyntaxHint) => {
    if (!input) return;
    const v = input.value;
    input.value = v.slice(0, h.from) + h.insert + v.slice(h.to);
    const caret = h.from + h.insert.length;
    input.setSelectionRange(caret, caret);
    input.dispatchEvent(new Event('input', { bubbles: true }));
    input.focus();
  };

  const track = (e: Event) => {
    const target = searchBox(e.target);
    if (!target) return;
    // The browser's own history dropdown would sit on top of the hints.
    if (target.autocomplete !== 'off') target.autocomplete = 'off';
    input = target;
    update();
  };

  document.addEventListener('input', track, true);
  document.addEventListener('click', track, true);
  document.addEventListener('focusin', track, true);
  document.addEventListener(
    'focusout',
    (e) => {
      // Close shortly after leaving (a click on a hint lands first), unless focus
      // has come back to a search box by then.
      if (searchBox(e.target)) setTimeout(() => !searchBox(document.activeElement) && close(), 100);
    },
    true,
  );
  window.addEventListener('resize', () => !box.hidden && position());
  window.addEventListener('scroll', () => !box.hidden && position(), true);

  document.addEventListener(
    'keydown',
    (e) => {
      const target = searchBox(e.target);
      if (!target || target !== input || box.hidden || hints.length === 0) return;
      const atEnd = target.selectionStart === target.value.length;
      switch (e.key) {
        case 'Tab':
          if (e.shiftKey) return;
          break;
        case 'ArrowRight':
          if (!atEnd) return;
          break;
        case 'ArrowDown':
          selected = (selected + 1) % hints.length;
          render();
          e.preventDefault();
          return;
        case 'ArrowUp':
          selected = (selected - 1 + hints.length) % hints.length;
          render();
          e.preventDefault();
          return;
        case 'Escape':
          close();
          e.preventDefault();
          e.stopPropagation();
          return;
        case 'Enter':
          close();
          return; // Enter always searches exactly what was typed.
        default:
          return;
      }
      e.preventDefault();
      e.stopPropagation();
      accept(hints[selected]!);
    },
    true,
  );

  /** Re-run hints for the focused box, e.g. once catalogs finish loading. */
  return { refresh: () => document.activeElement === input && update() };
}
