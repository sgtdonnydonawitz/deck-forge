# The extension is free, funded by an affiliate link and tips

The extension stays free, and every feature works without payment. It is funded in two optional ways. The **Open TCGplayer Mass Entry** link next to Export can be a TCGplayer affiliate link. A **Leave a tip** link at the bottom of the lists view can go to a tip jar.

We considered and rejected two alternatives:

- **Charging a price.** Scryfall's API terms forbid requiring payment for access to Scryfall data, and every feature is built on it. Wizards of the Coast's Fan Content Policy also says "You can't require payments … to access your Fan Content." The Chrome Web Store also stopped processing payments in 2021, so charging would need an outside payment service and licence checks.
- **Banner ads.** The Chrome Web Store says "AdSense may not be used to serve ads in Products," and Manifest V3 forbids loading scripts from the web, which is how almost every ad network works. Ads injected into scryfall.com would clutter the site the extension depends on.

Wizards' policy permits funding fan content through "sponsorships, ad revenue, and donations." The affiliate link sits at the extension's only bridge to purchasing (see Export in CONTEXT.md), so it earns from purchases the user was already making.

## Consequences

- No feature may ever be locked behind payment, an account or a tip.
- The affiliate link may only be followed when the user clicks it. The extension never adds affiliate codes to scryfall.com pages, to TCGplayer links on them, or to anything in the background. This is required by the Chrome Web Store's affiliate rules.
- The affiliate program must be disclosed in the store listing, before installation and in the extension's interface. The lists view shows its disclosure whenever an affiliate URL is set ([lib/ui/support-links.ts](../../lib/ui/support-links.ts)), and [docs/store-listing.md](../store-listing.md) carries the listing's.
- **Review risk:** the Chrome Web Store allows affiliate links only with "a direct and transparent user benefit related to the extension's core functionality", and lists "inserting affiliate links when no discount, cashback, or donation is provided" as a violation. Our link is the user's own click to the store they export to, which we believe is a direct benefit, but a reviewer may disagree. If one does, empty `massEntryAffiliateUrl` and the link goes straight to TCGplayer again with no other change.
- Both links are empty until accounts exist. While empty, the Mass Entry link goes straight to TCGplayer and the tip link is hidden.
