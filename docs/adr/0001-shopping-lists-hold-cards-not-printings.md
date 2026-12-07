# Shopping Lists hold Cards, not Printings

A Shopping List Entry records a Card (the game object) and a quantity, never a specific Printing (set, collector number, art, finish). The user's purpose is to buy playable copies of a card, and any Printing satisfies that; storing only the Card keeps Entries small enough to fit comfortably in Chrome's synced storage and keeps Export as simple `quantity name` lines that stores' bulk-entry tools accept.

## Considered Options

- **Card with an optional pinned Printing** — rejected; the user never cares which Printing they get, so it adds a choice on every add and a second shape of Entry for no benefit.
- **Always a Printing** (the default for most MTG collection tools) — rejected; it ties the list to whichever version happened to be clicked, inviting overpaying, and bloats storage.

## Consequences

- Shopping Lists cannot show prices meaningfully, since Scryfall prices are per Printing; prices are deliberately left to the store.
- Adding a Card that is already on a list merges into the existing Entry (quantity +1) regardless of which Printing's image was clicked.
- Supporting a pinned Printing later would mean migrating stored Entries and changing the Export format.
