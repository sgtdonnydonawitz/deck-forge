---
title: "PRD: Milestone 1 — Shopping Lists, Export, Backup and Syntax Hints on Scryfall"
labels: [ready-for-agent]
---

## Problem Statement

I use Scryfall because its search engine is the most powerful way to find Magic cards, but two things get in the way when I'm hunting for cards to buy:

1. **The syntax is hard to remember.** I know Scryfall can do `ci<=bg`, `f:pauper`, `s:mh3`, `kw:flying`, but I constantly forget the exact keywords, operators and values (which set code is Modern Horizons 3? is it `t:wizard` or `type:wizard`?), so I either look them up or settle for weaker searches.
2. **Scryfall has nowhere to put cards I want to buy.** When I find a card I want, I copy its name into a note somewhere, lose track of which deck it was for and how many copies I need, and when I sit down at TCGplayer (or stand in my local game store) I have to rebuild the list by hand.

I also want my friends to be able to use the same tool.

## Solution

A Chrome-family browser extension that sits on top of scryfall.com and adds two things:

- **Syntax Hints** — while I type a Query in Scryfall's search box, the extension suggests keywords, operators and values (formats, types, set codes, keyword abilities), each with a one-line explanation. I accept with Tab; Enter still just searches.
- **Shopping Lists** — named lists of Cards I intend to buy. One list is the Active Shopping List; every card in Scryfall's results grid gets an add button that puts the Card on it (or adds +1 if it's already there) and a marker showing it's already on my list. I manage lists from a popup or a side panel, Export them as plain text that pastes straight into TCGplayer Mass Entry (or reads fine on my phone at a store), Archive them when I'm done buying, and Back them up to a file.

Live lists sync between my computers through my Chrome account. Friends install it from a GitHub Release ZIP.

The plain-English Drafted Query helper is milestone 2 and is not part of this PRD.

## User Stories

### Installing

1. As a user, I want to install the extension by downloading a ZIP from the project's GitHub Releases page, unzipping it and loading it unpacked, so that I can use it without the Chrome Web Store.
2. As a friend of the author, I want the README to walk me through installing it step by step, so that I can set it up without help.
3. As a user, I want the extension to have the same identity on every computer I install it on, so that my lists sync between them.
4. As a user, I want the README to state that the tool is not affiliated with Scryfall or Wizards of the Coast and that card data comes from the Scryfall API, so that it's clear what it is.

### Syntax Hints

5. As a searcher, I want keyword suggestions as I type in Scryfall's homepage search box, so that I don't have to remember Scryfall's syntax.
6. As a searcher, I want the same suggestions in the search box in Scryfall's page header, so that I get help on results pages too.
7. As a searcher, I want each suggestion to carry a one-line explanation (e.g. `ci` → "color identity: commander deck colors"), so that I learn the syntax while using it.
8. As a searcher, I want operator variants suggested for a keyword (e.g. `ci:`, `ci<=`, `ci>=`), so that I can pick the right comparison.
9. As a searcher, I want format names suggested after `f:` / `format:`, so that I don't have to guess Scryfall's spelling of formats.
10. As a searcher, I want card types and subtypes suggested after `t:` / `type:`, so that I can find creature types like Wizard or Elf quickly.
11. As a searcher, I want set codes suggested after `s:` / `set:`, matched by either code or full set name and showing both, so that I don't need to remember that Modern Horizons 3 is `mh3`.
12. As a searcher, I want keyword abilities suggested after `kw:` / `keyword:`, so that I can search by abilities accurately.
13. As a searcher, I want new sets and types to appear in suggestions without updating the extension, so that hints stay current as Magic releases new products.
14. As a searcher, I want to accept the highlighted suggestion with Tab or the → key, so that completing a keyword is one keystroke.
15. As a searcher, I want to move between suggestions with ↑ and ↓, so that I can choose a different one.
16. As a searcher, I want Esc to dismiss suggestions, so that they don't get in my way.
17. As a searcher, I want Enter to always run my search exactly as Scryfall normally does, so that the extension never changes how searching works.
18. As a searcher, I want Scryfall's search box to keep working normally even if the hint overlay fails, so that the extension never breaks Scryfall.
19. As a searcher, I want Scryfall's Advanced Search page left untouched, so that its form keeps working as designed.

### Adding Cards from the results grid

20. As a shopper, I want an add button on each card in Scryfall's results grid, so that I can put a card on my list in one click.
21. As a shopper, I want the add button to put the Card on my Active Shopping List, so that I don't choose a list on every click.
22. As a shopper, I want a ▾ next to the add button that lets me send this one Card to a different Live list, so that I can make occasional adds elsewhere without switching the Active list.
23. As a shopper, I want adding a Card that is already on the list to increase its quantity by 1, so that I never get duplicate Entries.
24. As a shopper, I want cards already on my Active list to show a marker with the quantity (e.g. "✓ ×2"), so that I can see at a glance what I've already listed.
25. As a shopper, I want a quieter note on hover showing which other Live lists a Card is on and in what quantity, so that I don't accidentally buy the same card twice for different projects.
26. As a shopper, I want the other-lists note to be informational only and never merge Entries, so that each list keeps its own needs.
27. As a shopper, I want archived lists ignored by the markers, so that cards I already bought don't look like they're still needed.
28. As a shopper, I want the Entry to always use the Card's English name, even when I clicked an alternate-name printing (e.g. *Godzilla, Doom Inevitable* goes on as *Yidaro, Wandering Monster*) or a foreign-language printing, so that my list and Export use the name stores recognise.
29. As a shopper, I want adding two different printings of the same Card to produce one Entry with quantity 2, so that my list reflects that any printing is fine.
30. As a shopper, I want tokens and basic lands to be addable like any other card, so that I can shop for everything physical a deck needs.
31. As a shopper, I want Digital-Only Cards (e.g. Alchemy cards) to show a "not a physical card" notice on hover instead of an add button, so that I never put something unbuyable on a list.
32. As a shopper, I want a Card that exists in paper to be addable even when the grid shows a digital printing of it (e.g. an MTGO-only Lightning Bolt), so that I'm not told a real card isn't real.
33. As a shopper, I want the grid to stay fast and usable while the extension looks up cards, so that browsing results doesn't slow down.
34. As a shopper, I want repeat searches to reuse what the extension already knows about cards, so that pages don't wait on Scryfall again.
35. As a shopper, if Scryfall changes its page layout so the extension can't recognise the grid, I want the extension to leave the page completely alone and show a small warning on its icon, so that Scryfall keeps working and I know why the buttons vanished.
36. As a shopper, I want my lists, Export and Backup to keep working even when the grid buttons are unavailable, so that a Scryfall redesign doesn't lock me out of my data.
37. As a shopper, if I add a Card when I have no lists yet, I want a list created automatically and made Active, so that my first add just works.

### Managing Shopping Lists

38. As a shopper, I want to create several named Shopping Lists, so that I can shop separately for different decks, cubes or store trips.
39. As a shopper, I want to choose which Live list is Active, so that grid adds go where I'm currently shopping.
40. As a shopper, I want the toolbar icon's tooltip to show the Active list's name, so that I don't add to the wrong list by mistake.
41. As a shopper, I want to rename a list, so that I can fix or update its name.
42. As a shopper, I want list names I type in all lowercase to be tidied with Careful Title Case when saved (`golgari deck` → Golgari Deck) while words I typed with capitals stay exactly as typed (`MH3`, `cEDH`, `LGS`), so that names look tidy without damaging set codes or shorthand.
43. As a shopper, I want to see the tidied name immediately and be able to edit it back, with my edit kept as typed, so that auto-correction never overrides me.
44. As a shopper, I want list names to be unique among my Live lists, ignoring capitalization, so that the list switcher and Export picker are never ambiguous.
45. As a shopper, when a name I enter is already used by a Live list, I want to be told and offered an alternative, so that I can pick a distinct name quickly.
46. As a shopper, I want archived lists to be allowed to share names with each other and with Live lists, so that I can reuse a name like "Cube upgrades" each season.
47. As a shopper, I want to change an Entry's quantity directly, so that I can say I need 4 copies.
48. As a shopper, I want to remove an Entry in one click, so that I can drop cards I've bought or no longer want.
49. As a shopper, I want to lower quantities or remove Entries after a partial purchase, so that the list always shows what I still need.
50. As a shopper, I want to open my lists in a toolbar popup, so that I can glance at them quickly.
51. As a shopper, I want to open my lists in Chrome's side panel that stays open while I search, so that I can watch the Active list update as I add cards.
52. As a shopper, I want an "Open in side panel" button in the popup, so that I can switch to the side panel when starting a long session.
53. As a shopper, I want a setting for whether the toolbar icon opens the popup or the side panel, so that it opens the one I prefer.
54. As a shopper, I want the popup and side panel to show the same lists and controls, so that I don't have to learn two interfaces.

### Archiving and deleting

55. As a shopper, I want to archive a list manually when I'm done buying from it, so that it's out of my way but still available for reference.
56. As a shopper, I want archived lists to be read-only, so that I don't change a finished list by accident.
57. As a shopper, I want to restore an archived list to Live, so that I can carry on if an order is cancelled or cards were out of stock.
58. As a shopper, when I restore an archived list whose name clashes with a Live list, I want to be asked to rename one of them, so that Live names stay unique.
59. As a shopper, I want archived lists stored only on the computer where I archived them, so that they don't use up my limited sync space.
60. As a shopper, I want a reminder when I archive that archived lists live only on this computer and should be backed up, so that I don't lose them by surprise.
61. As a shopper, I want an archived list to disappear from my other computers, so that sync reflects only what I'm still buying.
62. As a shopper, I want to delete any list, Live or archived, permanently, so that mistakes and abandoned ideas don't pile up.
63. As a shopper, I want to confirm before a list is deleted, so that I don't lose a list by accident.
64. As a shopper, I want exporting never to archive a list, so that archiving stays a deliberate act.
65. As a shopper, when I archive or delete the Active list, I want a different Live list to become Active (or none if there are no Live lists left, with the next add creating one), so that there is always a sensible target for adds.

### Export

66. As a shopper, I want to Export a list as plain text with one line per Card, quantity then name (e.g. `4 Thoughtseize`), so that I can paste it into TCGplayer Mass Entry.
67. As a shopper, I want to tick several Live lists and get one combined Export with quantities for the same Card summed, so that I can place one order covering several projects.
68. As a shopper, I want the Export picker to default to the Active list, so that the common case is one click.
69. As a shopper, I want double-faced and adventure cards exported by their front-face name (e.g. `Delver of Secrets`, `Bonecrusher Giant`) and split cards by their full name (e.g. `Fire // Ice`), so that TCGplayer matches them.
70. As a shopper, I want names with special characters (e.g. `Æther Vial`, `Lórien Revealed`) exported in a form TCGplayer Mass Entry finds, so that no card silently drops out of my cart.
71. As a shopper, I want to copy the Export text to my clipboard in one click, so that pasting into a store or my phone's notes is quick.
72. As a shopper at my local game store, I want the Export to be plain readable text, so that I can read it from my phone or print it.

### Sync and storage

73. As a user, I want my Live lists to sync between computers signed in to the same Chrome profile, so that I can shop from any of them.
74. As a user, I want a warning in the side panel when sync storage is nearly full, suggesting I archive, delete or back up lists, so that nothing is ever silently dropped.
75. As a user, I want large lists (e.g. a 100-card Commander deck) to store and sync correctly, so that list size isn't something I have to think about.
76. As a user with two computers on different extension versions, I want the older version to show my lists read-only with a message to update, rather than overwrite them, so that an outdated install can't corrupt my data.
77. As a user, I want my data upgraded automatically when I install a new version, so that updates don't lose my lists.

### Backup

78. As a user, I want to save a Backup file containing all my Live and archived lists with every Entry, so that my data is protected if Chrome or a computer fails.
79. As a user, I want to restore a Backup, so that I can recover my lists or move them to a new computer.
80. As a user, I want restoring a Backup to add its lists alongside my current ones rather than replace them, so that I never lose work done since the Backup.
81. As a user, when a restored Live list's name clashes with one of my current Live lists, I want to be told and asked to rename one, so that nothing is silently merged or overwritten.
82. As a user, I want Backups made by an older version of the extension to restore into a newer one, so that old Backups stay useful.

## Implementation Decisions

**Platform and distribution**
- Chrome-family only (Chrome, Edge, Brave, Arc), Manifest V3.
- TypeScript, built with the WXT extension framework (entry points: content scripts on scryfall.com, popup, side panel, background service worker).
- Distributed unpacked. The manifest carries a fixed public key so the extension ID is identical on every install; that key is committed, the private key never is.
- A GitHub Action runs the automated tests and, on a version tag, builds a ready-to-load ZIP attached to a GitHub Release.
- All rights reserved (planned as MIT; changed before the repository went public). README covers install steps and the non-affiliation disclaimer.
- No AI or paid APIs anywhere in milestone 1.

**Modules** (deep modules behind small interfaces; UI is a thin layer on top)

1. **Shopping List store** — the domain core. Operations: create, rename, delete, archive, restore, set Active, add Card (+1 or new Entry), set quantity, remove Entry, list Live/archived lists, look up which Live lists hold a Card. Enforces the rules in CONTEXT.md: names unique among Live lists ignoring case; Careful Title Case applied on save, only to words typed entirely in lowercase; exactly one Active list among Live lists, reassigned when the Active list is archived or deleted; archived lists read-only; an Entry is keyed by the Card's Scryfall oracle identity, never a Printing (ADR 0001). Emits change notifications so the popup, side panel and grid overlay refresh.
2. **Storage layer** (inside the store's seam) —
   - Live lists in Chrome sync storage: one item per list, plus an index item holding list order, Active list and format version. Lists over the per-item size limit are split across several items and reassembled transparently.
   - Archived lists in Chrome local storage only (ADR 0002). Archiving moves the list from sync to local; restoring moves it back.
   - An Entry stores only: Card oracle ID, English Card name, quantity.
   - A format version number. A newer extension upgrades older data once at startup; an older extension encountering a newer format goes read-only and shows an "update the extension" message, never writing.
   - Usage is checked against sync limits (about 100 KB total, 8 KB per item, 512 items); above ~90% the side panel warns.
   - Until the first friends release the format may change freely and test data may be wiped; versioning starts at the first release.
3. **Export** — a pure function: selected Live lists → text. Sums quantities per Card across lists; one line per Card as `quantity name`; front-face name for double-faced/adventure/other multi-face cards whose faces are on separate sides, full `A // B` name for split cards; special-character handling chosen to match TCGplayer Mass Entry. Exporting never changes a list.
4. **Backup** — serialise all Live and archived lists with the format version to a JSON file; restore by merging: archived lists are added as archived, Live lists are added as Live, and any Live name clash is reported back for the user to resolve by renaming. Never overwrites or merges Entries. Older-version Backups are upgraded on restore.
5. **Grid reader** — the only module that knows Scryfall's results-page markup. Given the page, returns the grid cards as (set code, collector number) with a handle to each tile for the overlay, read from each tile's card link. If it doesn't recognise the grid, it returns "unrecognised" and the extension makes no changes to the page and flags a warning on the toolbar icon.
6. **Card resolver** — given (set, collector number) pairs, returns Card identity: oracle ID, English Card name, and whether the Card is digital-only. Uses Scryfall's batched collection lookup (up to 75 cards per request) and one paper-availability search per page covering all its Cards, keeping to Scryfall's rate limit (~10 requests/second) and API etiquette. Results are cached per Card and refreshed weekly. Digital-only is decided by the Card: any paper Printing makes it addable.
7. **Syntax Hints engine** — given Query text and cursor position, returns suggestions with one-line explanations. A hand-written table of keywords and operators; value lists (formats, card types and subtypes, sets with names, keyword abilities) come from Scryfall's catalog endpoints, cached and refreshed about daily.
8. **UI** (thin; no domain rules of its own) —
   - Grid overlay: add button with ▾ for other Live lists, Active-list marker "✓ ×N", "also on" hover note, digital-only hover notice.
   - Hint overlay: positioned under the homepage and header search boxes without changing Scryfall's own markup. Tab/→ accept, ↑/↓ move, Esc dismisses, Enter untouched.
   - Lists view, shared by popup and side panel: list switcher, Active list with editable quantities and remove buttons, create/rename/archive/restore/delete, multi-list Export with copy to clipboard, Backup save/restore, archived lists section, storage warning, read-only banner, archive-to-local reminder.
   - Toolbar icon: opens popup or side panel per setting; tooltip shows Active list name; warning state when the grid is unrecognised.

**Guiding rule:** never break scryfall.com. Any failure in the grid reader, card resolver or hint overlay degrades to "the extension does nothing on the page"; lists, Export and Backup are unaffected.

## Testing Decisions

**What makes a good test here:** tests exercise each module through its public interface and assert on externally visible results (lists, Entries, Export text, suggestions, resolved Cards), never on internal structure such as how a list is split across storage items. A test should still pass after any refactor that keeps behaviour the same.

**Prior art:** none; the repository has no code yet. These tests establish the patterns. Use WXT's fake browser for Chrome storage and saved HTML for Scryfall pages.

**Automated tests** (run by the GitHub Action on every change and before building a Release ZIP):

| Module | Seam | Double | Must cover |
|---|---|---|---|
| Shopping List store + storage | Store operations → resulting lists | Fake Chrome sync and local storage | Add/+1 merge; same Card via two Printings → one Entry; Active reassignment on archive/delete; first add with no lists; uniqueness among Live only, case-insensitive; archived names may clash; restore-from-archive clash; Careful Title Case (`golgari deck`, `MH3 upgrades`, `cEDH staples`, `LGS trip`) with user edits preserved; archive moves sync → local and restore moves back; a large list round-trips through splitting; format upgrade from an older version; read-only on encountering a newer version; near-full warning threshold |
| Export | Lists → text | None (pure) | Single list; combined lists with summed quantities; double-faced and adventure front-face names; split full names; `Æther Vial` and accented names |
| Backup | Lists ↔ file; restore → merged lists + clash report | Fake storage | Full round trip including archived lists; merge alongside existing lists; Live name clash reported, nothing overwritten; restoring an older-version Backup |
| Grid reader | Saved Scryfall page → cards | Saved HTML pages | Normal results; tokens; a digital-only card; an alternate-name printing (Godzilla series); an unrecognised layout returns "unrecognised" |
| Card resolver | (set, number) → Card identity | Fake Scryfall API responses | Batching into ≤75 per request; English name for alternate-name and foreign printings; digital-only judged by Card (MTGO-only Lightning Bolt printing is addable; an Alchemy card is not); cache hit avoids network; weekly refresh |
| Syntax Hints engine | (text, cursor) → suggestions | Small fixed catalogs | Keyword and operator completion with explanations; value completion for `f:`, `t:`, `s:` (by code and by name), `kw:`; suggestions at mid-query cursor positions |

**Manual release checklist** (once, before tagging the first friends release):
1. A real shopping trip: build a list from real searches, Export it, paste into TCGplayer Mass Entry — every card is found.
2. Two computers: a list made on one appears on the other; archiving on one removes it from the other.
3. Backup round trip: back up, delete everything, restore — everything returns, including archived lists.
4. Syntax Hints: Tab accepts, Enter still searches, both the homepage and header boxes work.
5. A friend installs from the Release ZIP using only the README.

UI components (overlays, popup, side panel) are covered by the manual checklist only.

## Out of Scope

- **Drafted Query** (plain English → Query). Milestone 2, built with code rather than AI, from phrase lists, Scryfall catalogs and Function Tags.
- Any AI or paid API.
- Firefox, Safari and mobile browsers.
- Chrome Web Store publishing and automatic updates.
- Pinning or tracking specific Printings (ADR 0001).
- Prices, price totals or any price display.
- Bought/unbought state on Entries.
- Store integrations beyond plain-text Export: no "Send to TCGplayer" button, no store-specific formats, no running on store websites.
- Add buttons on Scryfall's card pages, text view or checklist view; changes to the Advanced Search page.
- Syntax mistake-checking before search (left to Scryfall's own error messages).
- Card-name completion in Syntax Hints.
- Tracking cards the user owns (a Collection).
- Syncing archived lists between computers (ADR 0002).

## Further Notes

- Domain vocabulary is defined in CONTEXT.md; this PRD uses it throughout. Architectural decisions are recorded in ADR 0001 (Shopping Lists hold Cards, not Printings) and ADR 0002 (archived lists stored locally).
- **Unverified assumption:** TCGplayer Mass Entry's exact name matching (multi-face and special-character names) could not be confirmed from its pages. Before finalising the Export rules, paste `2 Thoughtseize`, `1 Delver of Secrets`, `1 Æther Vial` into Mass Entry and adjust the Export to whatever matches.
- Scryfall API etiquette applies to every request: stay under ~10 requests/second, batch and cache aggressively, credit Scryfall as the data source.
- The grid add button must not cover card text or the artist credit on the card image.
- Development happens locally; the repository is pushed to GitHub only after local testing.
