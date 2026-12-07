/** The slice of a chrome.storage area the extension relies on. */
export interface KeyValueArea {
  getAll(): Promise<Record<string, unknown>>;
  get(keys: string[]): Promise<Record<string, unknown>>;
  /** Every key in the area, without loading the values. */
  keys(): Promise<string[]>;
  set(items: Record<string, unknown>): Promise<void>;
  remove(keys: string[]): Promise<void>;
  /** Bytes in use, where the area can report it. */
  bytesInUse?(): Promise<number>;
}

/** In-memory area for tests. Measures size the way Chrome does (key + JSON value). */
export class MemoryArea implements KeyValueArea {
  data = new Map<string, unknown>();
  constructor(private readonly maxItemBytes = Infinity) {}

  async getAll() {
    return Object.fromEntries([...this.data].map(([k, v]) => [k, structuredClone(v)]));
  }
  async get(keys: string[]) {
    const out: Record<string, unknown> = {};
    for (const k of keys) if (this.data.has(k)) out[k] = structuredClone(this.data.get(k));
    return out;
  }
  async keys() {
    return [...this.data.keys()];
  }
  /** Number of set/remove calls, to check writes stay within Chrome's rate limits. */
  writes = 0;
  async set(items: Record<string, unknown>) {
    this.writes++;
    for (const [k, v] of Object.entries(items)) {
      const size = k.length + JSON.stringify(v).length;
      if (size > this.maxItemBytes) throw new Error(`QUOTA_BYTES_PER_ITEM exceeded by ${k} (${size})`);
    }
    for (const [k, v] of Object.entries(items)) this.data.set(k, structuredClone(v));
  }
  async remove(keys: string[]) {
    this.writes++;
    for (const k of keys) this.data.delete(k);
  }
  async bytesInUse() {
    let total = 0;
    for (const [k, v] of this.data) total += k.length + JSON.stringify(v).length;
    return total;
  }
}

type ChromeArea = {
  get(keys: string[] | null): Promise<Record<string, unknown>>;
  getKeys?(): Promise<string[]>;
  set(items: Record<string, unknown>): Promise<void>;
  remove(keys: string[]): Promise<void>;
  getBytesInUse?(keys: null): Promise<number>;
};

/** Adapt a real chrome.storage area. */
export function browserArea(area: ChromeArea): KeyValueArea {
  return {
    getAll: () => area.get(null),
    get: (keys) => (keys.length ? area.get(keys) : Promise.resolve({})),
    keys: async () => (area.getKeys ? area.getKeys() : Object.keys(await area.get(null))),
    set: (items) => area.set(items),
    remove: (keys) => (keys.length ? area.remove(keys) : Promise.resolve()),
    bytesInUse: area.getBytesInUse ? () => area.getBytesInUse!(null) : undefined,
  };
}
