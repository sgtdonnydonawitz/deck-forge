# Deck Forge

A browser extension layered on Scryfall that helps the user compose card searches and set aside cards they intend to buy later.

## Language

### Searching

**Query**:
A search written in Scryfall's search syntax (e.g. `t:creature ci<=bg usd<2`). The user always ends up with a real Query; assistance helps write it, never hides it.
_Avoid_: Search string, filter, prompt

**Syntax Hint**:
An inline suggestion offered while the user types a Query, completing a keyword or value and explaining it in one line.
_Avoid_: Autocomplete entry, tooltip, cheat sheet

**Drafted Query**:
A Query proposed from the user's plain-English description of what they want, checked against Scryfall before it is offered. It is built only from phrases the extension recognizes; any words it did not understand are shown to the user rather than guessed at. The user reviews and edits it like any other Query.
_Avoid_: AI search, natural-language search, smart search

**Function Tag**:
A community-maintained Scryfall label for what a Card does in play (removal, ramp, card draw, board wipe), searchable as part of a Query. The vocabulary for concepts in a Drafted Query.
_Avoid_: Role, category, otag (in conversation)

### Shopping

**Shopping List**:
A named set of cards the user intends to buy. Its sole purpose is purchasing physical cards, so it holds only Cards that exist in paper (tokens and basic lands included); Digital-Only Cards can never be added. A user may have many, each typically tied to one buying goal (a deck, a cube, a store trip). Its name is unique among the user's Live Shopping Lists, ignoring capitalization; Archived Shopping Lists may share names with each other or with a Live one.
_Avoid_: Collection, wishlist, want list, deck

**Live Shopping List**:
Any Shopping List that is not archived: one the user is still buying for. Live lists follow the user across computers.
_Avoid_: Open list, current list, unarchived list

**Active Shopping List**:
The one Live Shopping List the user is currently shopping for. Adding a Card from search results puts it here by default, and search results show which Cards are already on it. Search results also note, less prominently, any other Live Shopping Lists a Card is on; this is informational only and never merges Entries. Exactly one Live Shopping List is active at a time.
_Avoid_: Current list, default list, selected list

**Archived Shopping List**:
A Shopping List the user has finished buying from. It is kept read-only for reference and can be restored to a Live Shopping List; if its name clashes with a Live one, the user is asked to rename one of them. It lives only on the computer where it was archived and no longer follows the user to other computers. Individual Entries carry no bought/unbought state; a partial purchase is handled by editing or removing Entries. Archiving is always a manual act by the user.
_Avoid_: Completed list, closed list, purchased list

**Deleted Shopping List**:
A Shopping List removed permanently because it was never a real buying goal (a mistake, an abandoned idea). Unlike archiving, nothing is kept. Any Shopping List, archived or not, can be deleted.
_Avoid_: Discarded list, trashed list

**Entry**:
One line on a Shopping List: a Card and how many copies of it to buy. Entries on different Shopping Lists are independent needs, even for the same Card. Entries carry no price; pricing is left to the store.
_Avoid_: Item, line item, slot

**Card**:
A Magic card as a game object, identified by its name and rules text, independent of which set or version it was printed in. Shopping Lists hold Cards. A Card is always referred to by its English Card name, never by an alternate printed name (e.g. a crossover or promo title) or a translated name.
_Avoid_: Printing, version, edition (when meaning the abstract card)

**Export**:
A plain-text rendering of one or more Shopping Lists, one line per Card as quantity then Card name, suitable for pasting into a store's bulk-entry tool (TCGplayer Mass Entry is the one that must work). When several lists are exported together, quantities for the same Card are summed. Exporting never archives a list. The extension's only bridge to where purchasing happens.

**Backup**:
A complete, restorable copy of all the user's Shopping Lists (Live and archived, with every Entry) saved as a file. It exists to protect the user's data, not to buy from. Restoring a Backup adds its lists alongside the user's current ones; a Live list whose name clashes with an existing Live one is brought to the user's attention to be renamed, never silently merged or overwritten.
_Avoid_: Export (which is for stores and is lossy), save file, sync

**Digital-Only Card**:
A Card that has never been printed on paper (e.g. Alchemy cards) and so cannot be bought. Judged by the Card, not by the Printing shown: a Card with any paper Printing is not digital-only, even when a digital Printing of it is what appears in the results. Shown in search results with a notice that it is not a physical card, instead of an option to add it.
_Avoid_: Fake card, online card, Arena card

**Printing**:
One specific physical release of a Card (set, collector number, art, finish). Not tracked on Shopping Lists; any Printing of a listed Card satisfies it.
