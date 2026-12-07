/** Minimal Scryfall API client with the rate limit Scryfall asks for (~10 req/s). */

export const API_BASE = 'https://api.scryfall.com';
const MIN_INTERVAL_MS = 100;
/** How long to back off after Scryfall says "too many requests", if it doesn't say. */
const RATE_LIMITED_WAIT_MS = 2_000;

export type FetchLike = (url: string, init?: RequestInit) => Promise<Response>;

export class ScryfallApi {
  private queue: Promise<unknown> = Promise.resolve();
  private last = 0;

  constructor(
    private readonly fetchImpl: FetchLike = (u, i) => fetch(u, i),
    private readonly wait: (ms: number) => Promise<void> = (ms) => new Promise((r) => setTimeout(r, ms)),
    private readonly now: () => number = () => Date.now(),
  ) {}

  /**
   * Requests are serialised and spaced at least 100 ms apart. Returns null on 404.
   * Several tabs each have their own client, so a "too many requests" reply is
   * retried once after backing off.
   */
  request<T>(path: string, init?: RequestInit): Promise<T | null> {
    const send = async () => {
      const gap = this.last + MIN_INTERVAL_MS - this.now();
      if (gap > 0) await this.wait(gap);
      this.last = this.now();
      return this.fetchImpl(API_BASE + path, {
        ...init,
        headers: { Accept: 'application/json', ...(init?.body ? { 'Content-Type': 'application/json' } : {}) },
      });
    };
    const run = async () => {
      let res = await send();
      if (res.status === 429) {
        const after = Number(res.headers.get('Retry-After'));
        await this.wait(after > 0 ? Math.min(after * 1000, 10_000) : RATE_LIMITED_WAIT_MS);
        res = await send();
      }
      if (res.status === 404) return null;
      if (!res.ok) throw new Error(`Scryfall API ${res.status} for ${path}`);
      return (await res.json()) as T;
    };
    const p = this.queue.then(run, run);
    this.queue = p.catch(() => undefined);
    return p;
  }
}
