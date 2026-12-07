import { defineConfig } from 'wxt';

// The public key pins the extension ID (fhdnklpmdjknehmbppjcgdhgebkjpkpg) so that
// every unpacked install shares one ID and chrome.storage.sync works across computers.
// The matching private key is never committed.
const EXTENSION_PUBLIC_KEY =
  'MIIBIjANBgkqhkiG9w0BAQEFAAOCAQ8AMIIBCgKCAQEAwHOAtNAoPEm7ZP5gGL1PQialK15SruY7W5FTav2x2r3VGFkNnx00RpiFttOCmr2bxqsAwS+w6U7o2UvOkrAOAwZLQB3bJDmh3xwiNE/L7tj1lYMih2ZCSGhdDAPmipaGrvPYfptpgeEbxQtD3faw6erP6mhOd9ks9awvgyfXODgz7r1bjhRtmjaFMrQGqANWj2mNuDc0VapP6f4Fx/oWLbDR1aaRJSUlrQl2gB1Elt8s/LH0Y9yli0P1R7pxbQVWa+jSZE8cvGUstbvNd8ZWxPpL7DzhWvfqQdQuNXgQiUKRbm4+QlJuyz7hYHTxT80i3jYhKcNgXtYPhaA5ZnCQKQIDAQAB';

const NAME = 'Deck Forge';

export default defineConfig({
  // A visible folder: macOS hides folders starting with a dot in file pickers.
  outDir: 'dist',
  manifest: {
    name: NAME,
    description: 'Syntax hints and Shopping Lists for Scryfall searches.',
    key: EXTENSION_PUBLIC_KEY,
    // 130: storage getKeys(), so lists load without reading the card caches.
    minimum_chrome_version: '130',
    permissions: ['storage', 'sidePanel', 'unlimitedStorage'],
    host_permissions: ['https://api.scryfall.com/*'],
    action: { default_title: NAME },
  },
});
