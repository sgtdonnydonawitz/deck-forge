import { describe, expect, it } from 'vitest';
import { arrangeEntries, typeGroup } from '../lib/domain/sorting';
import type { Entry } from '../lib/domain/types';

const entry = (oracleId: string, name: string, quantity = 1): Entry => ({ oracleId, name, quantity });

describe('type groups', () => {
  it.each([
    ['Instant', 'Instants'],
    ['Legendary Creature — Elf Druid', 'Creatures'],
    ['Artifact Creature — Golem', 'Creatures'],
    ['Enchantment Creature — God', 'Creatures'],
    ['Legendary Planeswalker — Jace', 'Planeswalkers'],
    ['Battle — Siege', 'Battles'],
    ['Kindred Sorcery — Elf', 'Sorceries'],
    ['Legendary Artifact — Equipment', 'Artifacts'],
    ['Artifact — Vehicle', 'Artifacts'],
    ['Enchantment — Saga', 'Enchantments'],
    ['Basic Snow Land — Forest', 'Lands'],
    ['Artifact Land', 'Lands'],
    ['Land Creature — Forest Dryad', 'Lands'],
    ['Token Creature — Goblin', 'Tokens'],
    ['Conspiracy', 'Other'],
    ['', 'Other'],
  ] as const)('%s → %s', (line, group) => {
    expect(typeGroup(line)).toBe(group);
  });

  it('goes by the front face of a Card with two', () => {
    expect(typeGroup('Instant // Land')).toBe('Instants');
    expect(typeGroup('Creature — Giant // Sorcery — Adventure')).toBe('Creatures');
    expect(typeGroup('Legendary Creature — Human Wizard // Legendary Planeswalker — Jace')).toBe('Creatures');
  });
});

describe('arranging entries', () => {
  const entries = [
    entry('bolt', 'Lightning Bolt'),
    entry('forest', 'Forest', 8),
    entry('elves', 'Llanowar Elves', 4),
    entry('wall', 'Wall of Roots'),
    entry('mystery', 'Mystery Card'),
  ];
  const types: Record<string, string> = {
    bolt: 'Instant',
    forest: 'Basic Land — Forest',
    elves: 'Creature — Elf Druid',
    wall: 'Creature — Plant Wall',
  };
  const typeOf = (id: string) => types[id];

  it('keeps the order Cards were added in', () => {
    expect(arrangeEntries(entries, 'added', typeOf)).toEqual([{ heading: null, entries }]);
  });

  it('sorts by name, ignoring case', () => {
    const groups = arrangeEntries([entry('a', 'zombie'), entry('b', 'Aether Vial'), entry('c', 'boros Signet')], 'name', typeOf);
    expect(groups).toHaveLength(1);
    expect(groups[0]!.entries.map((e) => e.name)).toEqual(['Aether Vial', 'boros Signet', 'zombie']);
  });

  it('groups by type in a fixed order, by name within each, with unknown types last', () => {
    const groups = arrangeEntries(entries, 'type', typeOf);
    expect(groups.map((g) => [g.heading, g.entries.map((e) => e.name)])).toEqual([
      ['Creatures', ['Llanowar Elves', 'Wall of Roots']],
      ['Instants', ['Lightning Bolt']],
      ['Lands', ['Forest']],
      ['Type unknown', ['Mystery Card']],
    ]);
  });

  it('never changes the list it was given', () => {
    const before = entries.map((e) => e.name);
    arrangeEntries(entries, 'type', typeOf);
    arrangeEntries(entries, 'name', typeOf);
    expect(entries.map((e) => e.name)).toEqual(before);
  });
});
