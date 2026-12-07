<img src="public/icon/128.png" alt="" width="96" align="right">

# Deck Forge

A Chrome extension that adds two things to [Scryfall](https://scryfall.com):

- **Syntax Hints**: suggestions as you type a search, such as `ci<=`, `f:pauper` or `s:mh3` (Modern Horizons 3), each with a one-line explanation. Press **Tab** to accept a suggestion. **Enter** still searches.
- **Shopping Lists**: hover over any card in Scryfall's results and click **+** to add it to the list you're shopping for. Manage your lists from the toolbar icon, then **Export** them as plain text for TCGplayer Mass Entry, or read them from your phone at a store.

> Not affiliated with, endorsed by, or sponsored by Scryfall or Wizards of the Coast. Card data comes from the [Scryfall API](https://scryfall.com/docs/api).
>
> Deck Forge is unofficial Fan Content permitted under the Fan Content Policy. Not approved/endorsed by Wizards. Portions of the materials used are property of Wizards of the Coast. ©Wizards of the Coast LLC.

## Install

It works in Chrome 130 or later, and in Edge, Brave, Arc and other Chromium browsers.

1. Download the latest `deck-forge-*-chrome.zip` from this repository's **Releases** page.
2. Unzip it somewhere you'll keep it. Chrome loads the extension from that folder, so don't delete it.
3. Open `chrome://extensions` and turn on **Developer mode** (top right).
4. Click **Load unpacked** and choose the unzipped folder.
5. Pin the extension's icon to your toolbar.

To update, download the new ZIP, replace the folder's contents, and click the reload ↻ button on the extension's card in `chrome://extensions`.

Your Live lists sync between computers signed in to the same Chrome profile. Archived lists stay on the computer where you archived them, so use **Backup** to keep them safe.

## Using it

- **Add cards:** search on Scryfall, hover over a card in the grid, and click **+**. **▾** adds it to a different list. Cards already on your list show **✓ ×N**.
- **Lists:** click the toolbar icon to open the side panel (or a popup, chosen in Settings). From there you can create, rename, switch, archive and delete lists, and change quantities.
- **Export:** tick one or more lists, click **Copy**, and paste into [TCGplayer Mass Entry](https://www.tcgplayer.com/massentry).
- **Backup:** save every list to a file, and restore it on any computer.

## Support

Every feature is free, with no account and no tracking ([privacy policy](PRIVACY.md)). Two optional links help fund the project:

- **Open TCGplayer Mass Entry** may be a TCGplayer affiliate link, and is labelled as one wherever it is. If you buy through it, the project earns a small commission at no extra cost to you. It opens only when you click it.
- **Leave a tip**, at the bottom of the lists, if you'd like to say thanks.

## Development

Requires Node 22 or later.

```sh
npm install
npm run dev        # opens Chrome with the extension loaded and reloading on change
npm test           # unit tests
npm run compile    # type-check
npm run build      # production build in dist/chrome-mv3
npm run zip        # the Release ZIP
npm run zip:store  # the Release ZIP and the Chrome Web Store ZIP
```

To load your own build, use **Load unpacked** on `dist/chrome-mv3`.

The manifest contains a fixed public key, so every unpacked install has the same extension ID and sync works between computers. The matching private key is not in this repository, and nothing needs it.

The Chrome Web Store ZIP is the same build without that key, because the store gives each item its own key and refuses a new item whose manifest sets one.

The affiliate and tip jar links are set in [lib/ui/support-links.ts](lib/ui/support-links.ts). While a value is empty, Mass Entry is linked directly and the tip link is hidden. The Chrome Web Store listing text and privacy answers are in [docs/store-listing.md](docs/store-listing.md), and its affiliate paragraph must match the build.

Design notes: [CONTEXT.md](CONTEXT.md) (domain glossary), [docs/adr](docs/adr) (decisions), [docs/prd](docs/prd) (milestone 1 requirements).

## Releasing

Each release is a version tag. CI tests it, attaches the Release ZIP to a GitHub Release and, once the Chrome Web Store is set up, uploads the store ZIP and submits it for review. Google publishes the update when it passes review.

```sh
npm version patch      # or minor / major: bumps package.json, commits, and tags v0.1.1
git push --follow-tags
```

Always release with `npm version`. The store refuses a version it already has, and CI fails a tag that doesn't match `package.json`.

In Claude Code, `/release` (or `/release minor`, `/release major`) does this for you. It checks the repository, tests the build, asks before pushing, then watches CI. See [.claude/skills/release](.claude/skills/release/SKILL.md).

### One-time Chrome Web Store setup

Until `CHROME_EXTENSION_ID` is set, CI skips the store and only makes the GitHub Release.

1. Register as a [Chrome Web Store developer](https://chrome.google.com/webstore/devconsole) (one-time fee) and turn on 2-Step Verification for that Google account.
2. Run `npm run zip:store` and upload `dist/*-chrome-store.zip` as a new item in the Developer Dashboard. Fill in the **Store listing** and **Privacy** tabs from [docs/store-listing.md](docs/store-listing.md) and submit it. The API can't create items, so this first upload is by hand.
3. In the [Google Cloud Console](https://console.cloud.google.com), create a project, enable the **Chrome Web Store API**, create a service account (it needs no roles), and create a JSON key for it.
4. In the Developer Dashboard's **Account** section, add the service account's email. A publisher can have only one service account.
5. Give CI the IDs and the key, then delete the JSON key file:

   ```sh
   gh variable set CHROME_EXTENSION_ID --body <item ID, from the item's Package tab>
   gh variable set CHROME_PUBLISHER_ID --body <from Publisher › Settings>
   gh variable set CHROME_SERVICE_ACCOUNT_CLIENT_EMAIL --body <service account email>
   jq -r .private_key key.json | gh secret set CHROME_SERVICE_ACCOUNT_PRIVATE_KEY
   ```

   The key is safe in a public repository: GitHub never passes secrets to workflows run for pull requests from forks.

## License

Copyright © 2026 sgtdonnydonawitz. All rights reserved: the source is public to read, not to reuse. See [LICENSE](LICENSE).
