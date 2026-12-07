#!/bin/sh
# Makes the Chrome Web Store ZIP from the build in dist/chrome-mv3: the same
# files as the Release ZIP, without the manifest's "key". The store gives each
# item its own key and refuses a new item whose manifest sets one.
# Run it after `npm run build` or `npm run zip`; `npm run zip:store` does both.
set -eu

build=dist/chrome-mv3
version=$(jq -r .version "$build/manifest.json")
out="$PWD/dist/$(jq -r .name package.json)-$version-chrome-store.zip"

tmp=$(mktemp -d)
trap 'rm -rf "$tmp"' EXIT
cp -R "$build/." "$tmp"
jq 'del(.key)' "$build/manifest.json" > "$tmp/manifest.json"

rm -f "$out"
(cd "$tmp" && zip -qrXD "$out" .)
echo "Store ZIP: $out"
