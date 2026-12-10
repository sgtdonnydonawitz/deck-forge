# Chrome Web Store listing

The text and answers to enter in the Chrome Web Store developer dashboard. Keep them in step with the extension: the listing must describe the affiliate link whenever the build includes one ([ADR 0003](adr/0003-free-funded-by-affiliate-link-and-tips.md)).

## Store listing tab

**Name:** Deck Forge (from the manifest)

**Summary:** Syntax hints and Shopping Lists for Scryfall searches. (From the manifest; the store's limit is 132 characters.)

**Category:** Shopping

**Description:**

> Search Scryfall faster, and keep track of every card you mean to buy. Deck Forge adds search help and shopping lists to Scryfall, the Magic: The Gathering card search.
>
> SEARCH WITHOUT MEMORISING THE SYNTAX
> Scryfall's search is powerful, but it's hard to remember that Modern Horizons 3 is s:mh3, or which keyword finds a commander's colors. As you type in Scryfall's search box, Deck Forge suggests keywords, operators and values, each with a one-line explanation, so you learn the syntax as you go.
> • Formats, card types, creature types, keyword abilities and sets. Find a set by its name or its code.
> • New sets and types appear automatically, straight from Scryfall.
> • Press Tab to accept a suggestion. Enter still searches exactly as it always has.
>
> OR JUST TYPE WHAT YOU WANT
> Write your search in plain English and Deck Forge offers to turn it into Scryfall syntax:
> green elves with flying 3 mana or less → c:g t:elf kw:flying mv<=3
> golgari ramp for commander → ci<=golgari otag:ramp f:commander
> red burn under $2 → c:r otag:burn usd<2
> It never guesses: words it doesn't understand stay in your search as you typed them. And if you've already searched in plain English and Scryfall only matched card names, Deck Forge offers the converted search above the results.
>
> KEEP A SHOPPING LIST AS YOU SEARCH
> Found a card you need? Hover over it in Scryfall's results and click + to put it on your list. No more copying card names into notes.
> • Keep a separate list for each deck, cube or trip to the store.
> • Cards already on your list show how many you need, and which other lists they're on, so you don't buy the same card twice.
> • Any printing of a card counts as the same card, listed under its English name, so your list matches what stores expect.
> • Digital-only cards are marked, so nothing you can't buy ends up on a list.
> • Manage your lists from a side panel that stays open while you search. Change quantities, sort by card type, name or order added, and archive a list once you've bought it.
>
> READY WHEN YOU SHOP
> • Export one or more lists as plain text and paste them straight into TCGplayer Mass Entry. Quantities of the same card are added together.
> • Or keep the list on your phone and take it to your local game store.
> • Your lists sync between your computers through Chrome, and Backup saves every list to a file you can restore anywhere.
>
> FREE, PRIVATE AND OUT OF YOUR WAY
> • Every feature is free. No account, no ads, no analytics. The extension sends nothing to its developer.
> • It runs only on scryfall.com and never changes how Scryfall's search works.
> • If you'd like to say thanks, there's an optional tip link at the bottom of your lists.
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
- [x] Screenshots, 1280×800, 24-bit PNG with no alpha, in [docs/brand/store](brand/store), uploaded in this order:
  1. `screenshot-1-shopping-lists.png`: the side panel beside Scryfall results, with a card's + and ▾ menu open.
  2. `screenshot-2-syntax-hints.png`: the Syntax Hints dropdown explaining `ci` operators.
  3. `screenshot-3-plain-english.png`: a plain-English search offered as Scryfall syntax.
  4. `screenshot-4-export.png`: the side panel's Export, ready for TCGplayer Mass Entry.

  They were captured from the real extension on scryfall.com, with demo lists. Retake them if the side panel or the hints change noticeably.
- [x] Small promo tile, 440×280: [docs/brand/store/promo-tile-440x280.png](brand/store/promo-tile-440x280.png), made from the full-size icon.

## Privacy practices tab

**Single purpose:**

> Helps users find the Magic: The Gathering cards they want on Scryfall and keep track of the ones they plan to buy. As the user types a search on scryfall.com, it suggests Scryfall search syntax, including turning a plain-English description into syntax. In Scryfall's search results, it lets the user add cards to shopping lists, which they can export as plain text to a card store such as TCGplayer. It runs only on scryfall.com.

**Permission justifications**, in the dashboard's order. Its one host permission field covers both the API host permission and the content script's match pattern.

`storage`:

> Saves the user's shopping lists and settings on their own computer. Live lists are kept in synced storage, so they follow the user between computers signed in to the same browser profile. Local storage holds archived lists, the user's settings (whether lists open in the side panel or a popup, and how lists are sorted), and a cache of card details already looked up from Scryfall, so the same card isn't requested twice. Session storage keeps the toolbar icon's tooltip, which names the list cards are being added to, up to date. Nothing is sent to the developer.

`sidePanel`:

> Shows the user's shopping lists in the browser's side panel, so they stay open beside Scryfall while the user searches and adds cards. Clicking the toolbar icon opens the panel. Users who prefer a popup can choose one in the extension's settings, and the permission is also used to switch between the two.

`unlimitedStorage`:

> Archived shopping lists, and cached card names, types and image addresses from Scryfall, are kept in local storage on the user's computer. A user with many lists, or who browses many search results, could reach the default local storage limit, and archiving a list would then fail and lose the user's work. Removing the limit prevents that. Cached card details expire and are removed automatically, so storage doesn't grow without bound.

Host permission:

> The extension uses two Scryfall addresses and no other sites.
>
> https://scryfall.com/* (content script): adds search suggestions to Scryfall's search box as the user types, and add-to-list buttons to the cards in Scryfall's search results. It reads only the search being typed and the cards shown on the page, inside the browser. It must run when a Scryfall page loads, because the suggestions appear while the user types; activeTab would need a click first.
>
> https://api.scryfall.com/* (host permission): Scryfall's public card API. For the cards in the results, the extension looks up each card's English name, whether it exists in paper, its type (to sort lists by type) and its image. It also downloads Scryfall's public lists of sets, card types and keywords for the search suggestions. Requests contain only Scryfall card IDs, and go only to Scryfall.

**Remote code:** No, I am not using remote code.

**Data usage:** tick **Website content** and **User activity**, and nothing else. Google's [user data FAQ](https://developer.chrome.com/docs/webstore/program-policies/user-data-faq) requires disclosing data an extension handles "even when data is processed or stored locally", and counts "capturing data from a web page" as handling. The extension reads the cards in Scryfall's results (and sends their IDs to Scryfall's API), and reads what the user types in Scryfall's search box, watching clicks and focus to find it. It handles no personal, health, financial, authentication, communication or location data, and records no web history. Certify all three statements: data is not sold to third parties, is not used for purposes unrelated to the single purpose, and is not used for creditworthiness or lending. [PRIVACY.md](../PRIVACY.md) must say the same: the FAQ counts any mismatch between these answers, the privacy policy and the extension's behaviour as a violation.

**Privacy policy URL:** https://github.com/sgtdonnydonawitz/deck-forge/blob/main/PRIVACY.md

## Account tab

- Developer account: one-time US$5 registration fee, with 2-Step Verification on the Google account.
- Trader status: non-trader, for a free hobby project. That keeps a postal address off the listing.
- The contact email is shown to users, so use one meant to be public.
