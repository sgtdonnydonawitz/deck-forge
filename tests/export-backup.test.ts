import { describe, expect, it } from 'vitest';
import { exportLists, listingName } from '../lib/domain/export';
import { BackupError, createBackup, parseBackup } from '../lib/domain/backup';
import type { ShoppingList } from '../lib/domain/types';

const golgari: ShoppingList = {
  id: 'g',
  name: 'Golgari',
  entries: [
    { oracleId: 'ts', name: 'Thoughtseize', quantity: 2 },
    { oracleId: 'fp', name: 'Fatal Push', quantity: 2 },
  ],
};
const cube: ShoppingList = {
  id: 'c',
  name: 'Cube',
  entries: [
    { oracleId: 'ts', name: 'Thoughtseize', quantity: 1 },
    { oracleId: 'fi', name: 'Fire // Ice', quantity: 1 },
  ],
};

describe('Export', () => {
  it('writes one line per Card as quantity then name', () => {
    expect(exportLists([golgari])).toBe('2 Thoughtseize\n2 Fatal Push');
  });

  it('sums quantities for the same Card across several lists', () => {
    expect(exportLists([golgari, cube])).toBe('3 Thoughtseize\n2 Fatal Push\n1 Fire // Ice');
  });

  it('is empty for empty lists', () => {
    expect(exportLists([{ id: 'e', name: 'E', entries: [] }])).toBe('');
  });
});

describe('listing names', () => {
  it('uses the front face for double-faced, adventure and flip cards', () => {
    expect(listingName('Delver of Secrets // Insectile Aberration', 'transform')).toBe('Delver of Secrets');
    expect(listingName('Boggart Trawler // Boggart Bog', 'modal_dfc')).toBe('Boggart Trawler');
    expect(listingName('Bonecrusher Giant // Stomp', 'adventure')).toBe('Bonecrusher Giant');
    expect(listingName('Bushi Tenderfoot // Kenzo the Hardhearted', 'flip')).toBe('Bushi Tenderfoot');
  });

  it('keeps the full name for split cards', () => {
    expect(listingName('Fire // Ice', 'split')).toBe('Fire // Ice');
    expect(listingName('Cut // Ribbons', 'aftermath')).toBe('Cut // Ribbons');
  });

  it('leaves names with special characters untouched', () => {
    expect(listingName('Lórien Revealed', 'normal')).toBe('Lórien Revealed');
  });
});

describe('Backup', () => {
  it('round-trips Live and Archived lists', () => {
    const archived = { ...cube, archivedAt: '2026-03-01T00:00:00.000Z' };
    const text = createBackup([golgari], [archived], new Date('2026-12-07T00:00:00Z'));
    expect(parseBackup(text)).toEqual([golgari, archived]);
  });

  it('rejects files that are not Backups', () => {
    expect(() => parseBackup('not json')).toThrow(BackupError);
    expect(() => parseBackup('{"lists":[]}')).toThrow(BackupError);
  });

  it('cleans damaged values instead of storing them', () => {
    const text = JSON.stringify({
      kind: 'scryfall-shopping-backup',
      version: 1,
      lists: [
        {
          id: 'a',
          name: '  ',
          archivedAt: 1700000000,
          entries: [
            null,
            { oracleId: 'o1', name: 'Half', quantity: 0.5 },
            { oracleId: 'o2', name: 'Text', quantity: '3' },
            { oracleId: 'o3', name: 'Fine', quantity: 2.7 },
          ],
        },
      ],
    });
    expect(parseBackup(text)).toEqual([
      { id: 'a', name: 'Restored List', entries: [{ oracleId: 'o3', name: 'Fine', quantity: 2 }] },
    ]);
  });

  it('merges a Card listed twice in one list', () => {
    const text = JSON.stringify({
      kind: 'scryfall-shopping-backup',
      version: 1,
      lists: [{ id: 'a', name: 'A', entries: [
        { oracleId: 'x', name: 'X', quantity: 2 },
        { oracleId: 'x', name: 'X', quantity: 3 },
      ] }],
    });
    expect(parseBackup(text)[0]!.entries).toEqual([{ oracleId: 'x', name: 'X', quantity: 5 }]);
  });

  it('rejects Backups from a newer version', () => {
    const text = JSON.stringify({ kind: 'scryfall-shopping-backup', version: 999, lists: [] });
    expect(() => parseBackup(text)).toThrow(/newer version/);
  });
});
