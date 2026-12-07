#!/bin/sh
# Checks the repository is ready to release, and summarises what the release ships.
# Usage: preflight.sh [patch|minor|major]
# Exit status: 0 ready, 1 something blocks the release, 2 bad usage.
set -u

level=${1:-patch}
case $level in patch | minor | major) ;; *)
  echo "Unknown level '$level': use patch, minor or major."
  exit 2
  ;;
esac

cd "$(git rev-parse --show-toplevel)" || exit 2

blocked=0
ok() { printf '  ok    %s\n' "$1"; }
note() { printf '  note  %s\n' "$1"; }
stop() {
  printf '  STOP  %s\n' "$1"
  blocked=1
}

current=$(node -p "require('./package.json').version")
next=$(node -e '
  const [a, b, c] = process.argv[1].split(".").map(Number);
  const level = process.argv[2];
  console.log(level === "major" ? `${a + 1}.0.0` : level === "minor" ? `${a}.${b + 1}.0` : `${a}.${b}.${c + 1}`);
' "$current" "$level")

echo "Release: v$current -> v$next ($level)"
echo
echo "Checks"

branch=$(git branch --show-current)
if [ "$branch" = main ]; then ok "on main"; else stop "on '$branch', not main"; fi

if [ -z "$(git status --porcelain)" ]; then
  ok "working tree clean"
else
  stop "uncommitted changes: commit or stash them (npm version needs a clean tree)"
fi

if ! git remote get-url origin >/dev/null 2>&1; then
  stop "no 'origin' remote: push the repository to GitHub first"
elif ! git fetch --quiet --tags origin main 2>/dev/null; then
  stop "could not fetch main from origin"
else
  behind=$(git rev-list --count HEAD..origin/main)
  ahead=$(git rev-list --count origin/main..HEAD)
  if [ "$behind" -gt 0 ]; then
    stop "main is $behind commit(s) behind origin/main: pull first"
  else
    ok "up to date with origin/main ($ahead unpushed commit(s) go out with the tag)"
  fi
fi

if git rev-parse -q --verify "refs/tags/v$next" >/dev/null; then
  stop "tag v$next already exists"
else
  ok "tag v$next is free"
fi

if ! command -v gh >/dev/null; then
  note "gh is not installed: can't tell whether the Chrome Web Store is set up"
elif ! vars=$(gh variable list --json name --jq '.[].name' 2>/dev/null); then
  note "couldn't read the repository's variables (run gh auth status): can't tell whether the Chrome Web Store is set up"
elif printf '%s\n' "$vars" | grep -qx CHROME_EXTENSION_ID; then
  ok "Chrome Web Store set up: CI will submit v$next for review"
else
  note "Chrome Web Store NOT set up: CI will make a GitHub Release only (README > Releasing)"
fi

last=$(git describe --tags --abbrev=0 --match 'v*' 2>/dev/null || true)
echo
if [ -n "$last" ]; then
  echo "Commits since $last"
  log=$(git log --oneline --no-decorate "$last..HEAD")
else
  echo "Commits (first release)"
  log=$(git log --oneline --no-decorate)
fi
if [ -n "$log" ]; then printf '%s\n' "$log" | sed 's/^/  /'; else note "nothing new since $last"; fi

echo
echo "Chrome Web Store dashboard follow-ups (the API uploads the ZIP, not the listing)"
if [ -z "$last" ]; then
  note "first release: check the dashboard matches docs/store-listing.md"
else
  found=0
  if git diff "$last" HEAD -- wxt.config.ts entrypoints | grep -Eq '^[+-][^+-].*(permissions|matches:)'; then
    note "permissions or content script matches changed: update the Privacy practices tab from docs/store-listing.md. New permissions mean a longer review, and Chrome disables the extension until each user accepts them."
    found=1
  fi
  if ! git diff --quiet "$last" HEAD -- lib/ui/support-links.ts; then
    note "lib/ui/support-links.ts changed: the listing's AFFILIATE LINK paragraph must match the build"
    found=1
  fi
  if ! git diff --quiet "$last" HEAD -- docs/store-listing.md; then
    note "docs/store-listing.md changed: paste the changes into the dashboard"
    found=1
  fi
  if ! git diff --quiet "$last" HEAD -- public/icon/128.png; then
    note "the 128px icon changed: upload it to the Store listing tab too"
    found=1
  fi
  [ "$found" -eq 0 ] && ok "none"
fi

echo
if [ "$blocked" -ne 0 ]; then
  echo "Blocked: fix the STOP items, then run this again."
  exit 1
fi
echo "Ready to release v$next."
