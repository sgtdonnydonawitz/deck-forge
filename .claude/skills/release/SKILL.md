---
name: release
description: Releases a new version of this Chrome extension. Checks the repo, bumps the version with npm version, pushes the tag, and watches CI attach the build to a GitHub Release and submit it to the Chrome Web Store for review. Use when the user wants to release, publish or ship a patch, update or new version, or push it to Google, the Chrome Web Store or GitHub Releases.
argument-hint: "[patch|minor|major]"
---

# Release

A `v*` tag is the whole release. CI ([ci.yml](../../../.github/workflows/ci.yml)) tests it, attaches the Release ZIP to a GitHub Release, and submits the store ZIP to the Chrome Web Store. Google publishes it once it passes review. This skill makes that tag safely.

Level: `$ARGUMENTS`, or `patch` if empty. `/release` ships fixes, `/release minor` new features, `/release major` breaking changes. If the commits look like a different level than the one asked for, say so before step 3.

Only CI uploads to the store. Don't upload through the dashboard or with a local `wxt submit`; the tested CI build is the release. The one exception is a new store item's first upload (README › Releasing).

## Workflow

1. **Preflight.** Run `sh .claude/skills/release/preflight.sh <level>` and show the user its output. If it exits 1, stop and help fix the STOP items. Never work around them.

2. **Verify locally**, so a broken build never takes a version number:

   ```sh
   npm ci && npm run compile && npm test && npm run zip:store
   ```

   If anything fails, stop and report it.

3. **Confirm with the user.** A pushed tag can't be taken back: the store refuses any version number it has seen, even after a cancelled review. Show:
   - v<current> → v<next>, and the commits
   - whether the Chrome Web Store is set up. If it isn't, say plainly that this release will not reach Google.
   - every dashboard follow-up from preflight

   Then ask "Push v<next> to GitHub and submit it to the Chrome Web Store?" and wait for a yes.

4. **Tag and push.**

   ```sh
   npm version <level> -m "Release v%s"
   git push --atomic origin main v<next>
   ```

   `npm version` bumps `package.json` and `package-lock.json`, commits, and tags `v<next>`. Never make the tag by hand: CI fails any tag that doesn't match `package.json`.

5. **Watch CI.** A tag push's run lists the tag as its branch. If it isn't listed yet, list again.

   ```sh
   gh run list --workflow ci.yml --branch v<next> --limit 1 --json databaseId,url,status
   gh run watch <databaseId> --exit-status
   ```

   The run takes a few minutes, so give `gh run watch` a long timeout.

6. **Report**, job by job:
   - `test-and-build`
   - `release`: give the GitHub Release URL from `gh release view v<next> --json url`
   - `chrome-web-store`: "skipped" means the store isn't set up. On success, the version is submitted and waiting for Google's review, which the user can follow in the Developer Dashboard.

   Then repeat any dashboard follow-ups still to do by hand.

## When something fails

| Symptom | What to do |
|---|---|
| `git push` rejected | Nothing reached GitHub. Undo locally with `git tag -d v<next>` and `git reset --keep HEAD~1`, fix the cause, and start again. |
| `test-and-build` fails | Nothing was released. Fix it on main and release the next patch. Don't move or reuse the tag. |
| "Tag … does not match version" | Someone made the tag by hand. With the user's OK, delete it (`git push origin :refs/tags/<tag>` and `git tag -d <tag>`), then release with this skill. |
| `chrome-web-store`: 401, 403 or a signing error | Either the service account isn't added in the dashboard's Account section, or the `CHROME_SERVICE_ACCOUNT_PRIVATE_KEY` secret lost its line breaks (README › Releasing, step 5). Fix it, then `gh run rerun <id> --failed`. |
| `chrome-web-store`: version already exists or isn't greater | The store already has this version. Release the next patch. |
| `chrome-web-store`: an earlier version is still in review | Open the item in the Developer Dashboard. Wait for that review to finish, or cancel it there, then `gh run rerun <id> --failed`. |
