/** One line on a Shopping List: a Card and how many copies to buy. */
export interface Entry {
  /** Scryfall oracle ID: identifies the Card, never a Printing (ADR 0001). */
  oracleId: string;
  /** English Card name, in the form used for Export. */
  name: string;
  quantity: number;
}

export interface ShoppingList {
  id: string;
  name: string;
  entries: Entry[];
  /** Set only on Archived Shopping Lists. ISO timestamp. */
  archivedAt?: string;
}

/** What the extension needs to know about a Card to put it on a list. */
export interface CardIdentity {
  oracleId: string;
  /** English Card name as it should appear on lists and in Export. */
  name: string;
  /** True if any Printing of the Card exists in paper. */
  paper: boolean;
}

export interface ShoppingState {
  /** Live Shopping Lists, in display order. */
  live: ShoppingList[];
  /** Archived Shopping Lists on this computer, newest first. */
  archived: ShoppingList[];
  activeId: string | null;
  /** True when the stored data was written by a newer version of the extension. */
  readOnly: boolean;
  /** Fraction (0..1) of sync storage in use, if known. */
  syncUsage: number | null;
}
