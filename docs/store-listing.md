# Chrome Web Store listing

The text and answers to enter in the Chrome Web Store developer dashboard. Keep them in step with the extension: the listing must describe the affiliate link whenever the build includes one ([ADR 0003](adr/0003-free-funded-by-affiliate-link-and-tips.md)).

## Store listing tab

**Name:** Deck Forge (from the manifest)

**Summary:** Syntax hints and Shopping Lists for Scryfall searches. (From the manifest; the store's limit is 132 characters.)

**Category:** Shopping

**Description:**

> Adds two things to Scryfall, the Magic: The Gathering card search:
>
> SYNTAX HINTS
> Suggestions as you type a search, such as ci<=, f:pauper or s:mh3 (Modern Horizons 3), each with a one-line explanation. Press Tab to accept one; Enter still searches.
>
> SHOPPING LISTS
> Hover over any card in Scryfall's results and click + to add it to the list you're shopping for. Keep separate lists for each deck, cube or store trip, and manage them from the side panel. Export them as plain text for TCGplayer Mass Entry, or read them from your phone at your local game store. Live lists sync between your computers through Chrome, and Backup saves every list to a file.
>
> FREE, WITH NO ACCOUNT AND NO TRACKING
> Every feature is free. The extension has no analytics and sends nothing to its developer.
>
> AFFILIATE LINK
> The "Open TCGplayer Mass Entry" link next to Export is a TCGplayer affiliate link. If you buy through it, the developer earns a small commission at no extra cost to you. It opens only when you click it, and the extension never adds affiliate codes to any other page or link.
>
> Not affiliated with, endorsed by, or sponsored by Scryfall. Card data and images come from the Scryfall API.
>
> Deck Forge is unofficial Fan Content permitted under the Fan Content Policy. Not approved/endorsed by Wizards. Portions of the materials used are property of Wizards of the Coast. ©Wizards of the Coast LLC.

Leave out the AFFILIATE LINK paragraph if `massEntryAffiliateUrl` in [lib/ui/support-links.ts](../lib/ui/support-links.ts) is empty in the build you upload. Add it back in the same update that sets the URL.

**Graphics:**

- [x] Icon, 128×128: `public/icon/128.png`. Its artwork is 96×96 with 16px of transparent padding on each side, as the store asks.
- [ ] At least one screenshot, 1280×800 or 640×400. Suggested: the side panel beside Scryfall results with a card's + button showing, and the Syntax Hints dropdown.
- [ ] Small promo tile, 440×280. Start from the full-size icon, [docs/brand/icon-1024.png](brand/icon-1024.png).

## Privacy practices tab

**Single purpose:**

> Helps users search Scryfall and keep lists of the Magic: The Gathering cards they plan to buy, by suggesting search syntax as they type and adding cards from Scryfall's results to shopping lists they can export to a store.

**Permission justifications:**

| Permission | Justification |
|---|---|
| `storage` | Saves the user's shopping lists and settings. Live lists use synced storage so they follow the user between computers. |
| `unlimitedStorage` | Archived lists and cached card names and images are kept in local storage on the computer. Removing the usual local storage limit means archiving a list or caching a card can't fail because local storage is full. |
| `sidePanel` | Shows the shopping lists in a side panel that stays open while the user searches Scryfall. |
| Host permission `https://api.scryfall.com/*` | Looks up card names, whether a card exists in paper, card images, and Scryfall's public lists of sets and keywords for the Syntax Hints. |
| Content script on `https://scryfall.com/*` | Adds the Syntax Hints to Scryfall's search box and the add-to-list buttons to Scryfall's search results. It runs on no other site. |

**Remote code:** No, I am not using remote code.

**Data usage:** tick none of the categories. The extension sends Scryfall card identifiers to Scryfall's own API to look up names and images, and nothing to the developer or anyone else. The user's searches are read only to offer suggestions, inside the browser. Certify all three statements: data is not sold to third parties, is not used for purposes unrelated to the single purpose, and is not used for creditworthiness or lending.

**Privacy policy URL:** a public copy of [PRIVACY.md](../PRIVACY.md). The repository is private, so publish the policy somewhere anyone can read it, such as a public GitHub Gist (`gh gist create --public PRIVACY.md`), and keep that copy in step with this file.

## Account tab

- Developer account: one-time US$5 registration fee, with 2-Step Verification on the Google account.
- Trader status: non-trader, for a free hobby project. That keeps a postal address off the listing.
- The contact email is shown to users, so use one meant to be public.
