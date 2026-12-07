/**
 * The only module that knows Scryfall's results-page markup. If Scryfall changes
 * its layout, this is the one place to fix; tests run it against saved pages.
 */

export interface GridCard {
  /** Scryfall ID of the Printing shown on this tile. */
  printingId: string;
  /** The tile element, for the overlay to attach to. */
  tile: HTMLElement;
}

export type GridReading =
  | { status: 'grid'; cards: GridCard[] }
  /** A page with no card grid by design (other pages, other views, no results). */
  | { status: 'no-grid' }
  /** A results page in grid view whose grid we could not recognise. */
  | { status: 'unrecognised' };

const PRINTING_ID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;

export function readGrid(doc: Document, url: URL): GridReading {
  if (url.pathname !== '/search') return { status: 'no-grid' };
  // The view comes from the URL, or else from the page's "display as" menu, which
  // reflects the user's saved preference (checklist, text, full...).
  const view = url.searchParams.get('as') || doc.querySelector<HTMLSelectElement>('select#as')?.value;
  if (view && view !== 'grid') return { status: 'no-grid' };

  const grid = doc.querySelector('.card-grid');
  if (!grid) {
    if (doc.querySelector('.search-empty')) return { status: 'no-grid' };
    return doc.querySelector('.search-info') ? { status: 'unrecognised' } : { status: 'no-grid' };
  }

  const tiles = [...grid.querySelectorAll<HTMLElement>('.card-grid-item')];
  const cards: GridCard[] = [];
  for (const tile of tiles) {
    const id = tile.dataset.cardId;
    // Scryfall pads the grid with empty spacer items; those carry no card.
    if (!id && !tile.querySelector('a.card-grid-item-card')) continue;
    if (!id || !PRINTING_ID.test(id)) return { status: 'unrecognised' };
    cards.push({ printingId: id, tile });
  }
  if (tiles.length > 0 && cards.length === 0) return { status: 'unrecognised' };
  return { status: 'grid', cards };
}
