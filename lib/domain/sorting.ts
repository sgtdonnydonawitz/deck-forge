import type { Entry } from './types';

/** How the Entries of a Shopping List are ordered when shown. Export is never reordered. */
export type ListSort = 'added' | 'name' | 'type';
export const LIST_SORTS: readonly ListSort[] = ['type', 'name', 'added'];

/** The groups of a list sorted by type, in the order they are shown. */
export const TYPE_GROUPS = [
  'Creatures',
  'Planeswalkers',
  'Battles',
  'Instants',
  'Sorceries',
  'Artifacts',
  'Enchantments',
  'Lands',
  'Tokens',
  'Other',
] as const;
export type TypeGroup = (typeof TYPE_GROUPS)[number];

/** Where Cards go whose type line isn't known (not looked up yet, or the lookup failed). */
export const UNKNOWN_TYPE = 'Type unknown' as const;

/**
 * The word in a type line that decides a Card's group, most decisive first. A
 * land that is also a creature or an artifact is played as a land; an artifact
 * or enchantment creature is played as a creature.
 */
const PRECEDENCE: [word: string, group: TypeGroup][] = [
  ['token', 'Tokens'],
  ['land', 'Lands'],
  ['creature', 'Creatures'],
  ['planeswalker', 'Planeswalkers'],
  ['battle', 'Battles'],
  ['instant', 'Instants'],
  ['sorcery', 'Sorceries'],
  ['artifact', 'Artifacts'],
  ['enchantment', 'Enchantments'],
];

/**
 * The group of a Card with this type line, as Scryfall writes it (e.g.
 * "Legendary Creature — Elf Druid"). Cards with two faces go by the front one.
 */
export function typeGroup(typeLine: string): TypeGroup {
  const front = typeLine.split('//')[0] ?? '';
  // Subtypes, after the dash, never name a card type.
  const words = (front.split('—')[0] ?? '').toLowerCase().split(/\s+/);
  return PRECEDENCE.find(([word]) => words.includes(word))?.[1] ?? 'Other';
}

export interface EntryGroup {
  /** Null when the list isn't grouped. */
  heading: TypeGroup | typeof UNKNOWN_TYPE | null;
  entries: Entry[];
}

const byName = (a: Entry, b: Entry) => a.name.localeCompare(b.name, 'en', { sensitivity: 'base' });

/**
 * The Entries in the chosen order. By type they are grouped (see typeGroup),
 * each group by name, with Cards whose type line isn't known last.
 */
export function arrangeEntries(
  entries: Entry[],
  sort: ListSort,
  typeLineOf: (oracleId: string) => string | undefined,
): EntryGroup[] {
  if (sort === 'added') return [{ heading: null, entries }];
  const sorted = [...entries].sort(byName);
  if (sort === 'name') return [{ heading: null, entries: sorted }];

  const groups = new Map<EntryGroup['heading'], Entry[]>();
  for (const e of sorted) {
    const line = typeLineOf(e.oracleId);
    const heading = line === undefined ? UNKNOWN_TYPE : typeGroup(line);
    groups.set(heading, [...(groups.get(heading) ?? []), e]);
  }
  return [...TYPE_GROUPS, UNKNOWN_TYPE]
    .filter((heading) => groups.has(heading))
    .map((heading) => ({ heading, entries: groups.get(heading)! }));
}
