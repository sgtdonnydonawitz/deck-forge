import type { ShoppingList } from './types';

/**
 * Export: plain text, one line per Card as `quantity name`, for pasting into
 * TCGplayer Mass Entry or reading at a store. Quantities for the same Card across
 * several lists are summed. Lines keep the order Cards were first listed.
 */
export function exportLists(lists: ShoppingList[]): string {
  const totals = new Map<string, { name: string; quantity: number }>();
  for (const list of lists) {
    for (const e of list.entries) {
      const t = totals.get(e.oracleId);
      if (t) t.quantity += e.quantity;
      else totals.set(e.oracleId, { name: e.name, quantity: e.quantity });
    }
  }
  return [...totals.values()].map((t) => `${t.quantity} ${t.name}`).join('\n');
}

/** Layouts whose Export name is the full `A // B` name; all others use the front face. */
const FULL_NAME_LAYOUTS = new Set(['split', 'aftermath']);

/**
 * The name a Card is listed and exported under: front-face name for double-faced,
 * adventure, flip and similar cards; the full name for split cards.
 */
export function listingName(scryfallName: string, layout: string): string {
  if (FULL_NAME_LAYOUTS.has(layout)) return scryfallName;
  return scryfallName.split(' // ')[0]!;
}
