import type { ShoppingList } from './types';
import { FORMAT_VERSION } from '../storage/repository';
import { cleanName } from './names';

/** Name given to a list whose name is missing from a Backup. */
const UNNAMED = 'Restored List';

// From the extension's first name. Never rename it: earlier Backups would no longer restore.
const BACKUP_KIND = 'scryfall-shopping-backup';

interface BackupFile {
  kind: typeof BACKUP_KIND;
  version: number;
  createdAt: string;
  lists: ShoppingList[];
}

/** Serialise every Live and Archived list into a Backup file's text. */
export function createBackup(live: ShoppingList[], archived: ShoppingList[], now = new Date()): string {
  const file: BackupFile = {
    kind: BACKUP_KIND,
    version: FORMAT_VERSION,
    createdAt: now.toISOString(),
    lists: [...live, ...archived],
  };
  return JSON.stringify(file, null, 2);
}

export class BackupError extends Error {}

/** Parse a Backup file, upgrading older versions. Throws BackupError if unusable. */
export function parseBackup(text: string): ShoppingList[] {
  let data: unknown;
  try {
    data = JSON.parse(text);
  } catch {
    throw new BackupError('This file is not a Backup (it is not valid JSON).');
  }
  const file = data as Partial<BackupFile>;
  if (file?.kind !== BACKUP_KIND || !Array.isArray(file.lists)) {
    throw new BackupError('This file is not a Deck Forge Backup.');
  }
  if (typeof file.version !== 'number' || file.version > FORMAT_VERSION) {
    throw new BackupError('This Backup was made by a newer version of the extension. Update the extension first.');
  }
  // Future: upgrade older Backup versions here, one step per version.
  return file.lists.map((l) => {
    if (typeof l?.id !== 'string' || typeof l.name !== 'string' || !Array.isArray(l.entries)) {
      throw new BackupError('This Backup is damaged: a list is missing its name or entries.');
    }
    const entries = l.entries.flatMap((e) => {
      if (!e || typeof e !== 'object') return [];
      const quantity = typeof e.quantity === 'number' && Number.isFinite(e.quantity) ? Math.floor(e.quantity) : 0;
      return typeof e.oracleId === 'string' && e.oracleId && typeof e.name === 'string' && quantity >= 1
        ? [{ oracleId: e.oracleId, name: e.name, quantity }]
        : [];
    });
    // One Entry per Card: duplicates (e.g. a hand-merged file) add their quantities.
    const merged = new Map<string, { oracleId: string; name: string; quantity: number }>();
    for (const e of entries) {
      const had = merged.get(e.oracleId);
      if (had) had.quantity += e.quantity;
      else merged.set(e.oracleId, { ...e });
    }
    const archivedAt = typeof l.archivedAt === 'string' && !Number.isNaN(Date.parse(l.archivedAt)) ? l.archivedAt : undefined;
    return {
      id: l.id || 'restored',
      name: cleanName(l.name) || UNNAMED,
      entries: [...merged.values()],
      ...(archivedAt ? { archivedAt } : {}),
    };
  });
}
