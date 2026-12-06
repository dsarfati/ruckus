# Ruckus Arcade lab

A React/TypeScript shell lists games and loads a pinned Phaser scene in a sandboxed iframe on a separate origin. The API picks the daily edition and keeps ranked attempts and scores in memory. The CDN serves the player, a shared Phaser build, and independently versioned scenes.

Play opens its own view and fills the app viewport. The shell owns **Back to arcade**, browser Back, Escape, and returning to results. Games can call `bridge.requestExit()` to ask the shell to leave using the same path. The API still counts an exit after a ranked reservation as a spent attempt.

## Start the lab

Use Node 22.12 or later.

```sh
npm ci
npm run dev
```

Open the printed **Shell** URL in Codex’s built-in browser. `npm run dev` starts the three services and applies React and CSS edits to the open shell via Vite Fast Refresh. Browser navigation and game delivery still use the same origins across restarts. Changes to server modules restart the services. A server restart clears lab selections, attempts, and scores. Use `npm start` to serve an existing build without watchers.

```sh
npm run ports
npm run check
npm run smoke
```

`check` runs the automated tests and builds the shell. Run `smoke` in a second terminal while the lab is up. It exercises the live HTTP services and adds one disposable guest score to the current in-memory leaderboard.

## Worktrees and ports

The launcher hashes the checkout’s canonical path and assigns three consecutive loopback ports from a pool of 10,000 slots. The same path gets the same endpoints across restarts. Different worktrees usually get different slots. An occupied port stops startup with an error so the URL never silently changes. Override a conflicting slot with `RUCKUS_BASE_PORT=4173 npm run dev` or set `RUCKUS_SHELL_PORT`, `RUCKUS_API_PORT`, and `RUCKUS_CDN_PORT` individually. Pass the same overrides to `ports` and `smoke`.

Browser URLs are injected when the servers run. If you already have private forwarding or a reverse proxy, set `RUCKUS_SHELL_ORIGIN`, `RUCKUS_API_ORIGIN`, and `RUCKUS_CDN_ORIGIN` to the three distinct browser-visible origins, all with the same scheme. Use `RUCKUS_HOST` if the forwarding service needs the process to bind to a particular interface. Lab edition switching is available only with the default loopback binding and loopback origins. Set `RUCKUS_DEV_SELECT=0` to disable it on loopback as well.

## Lab controls and logs

Append `?lab=1` to the loopback shell URL to show the edition switcher. Run `RUCKUS_TRACE=1 npm run dev` to print player and API events as JSON lines in the terminal. Logging is opt-in and available on loopback only. For the edition manifest, request `/api/today` on the printed API origin.

Fast Refresh uses a WebSocket on the shell port for development edits. A remote development proxy must forward upgrades on that origin. Use `npm run build` followed by `npm start` to verify the production bundle and cold and warm transfers.

## Verify in the built-in browser

1. Open the shell with `?lab=1`. Confirm that it lists Red, Blue and Green Room and shows one as today’s challenge. The `/api/today` response contains the pinned URLs, versions, rules, and edition timestamps.
2. In the browser’s network view, check that the initial shell makes no requests to the game origin. Set **Lab edition** to Red Room, start ranked play, and tap the circle twice. Select **Finish game**. The shell should show 200 points, two attempts left, and a leaderboard entry for your guest. With `RUCKUS_TRACE=1`, the terminal log should show `READY → POST /api/attempts → START → COMPLETE → POST .../complete → DISPOSED`.
3. Play Red Room again and finish after one hit. The leaderboard should keep 200. Start a third run and use **Back to arcade** or Escape. The slot is consumed and ranked play is disabled. Practice should still work and leave the leaderboard and attempt count alone. Inspect the browser to confirm that the closed player has no iframe left.
4. Select Blue Room, reload the page, and confirm the game and fresh attempt count. Its blue canvas awards 150 points per hit. Select Green Room and score five hits for 1,000 points on the green canvas. Try a prior edition in **Your play calendar** and confirm that it is unranked.
5. On a fresh cache, play a release and check that only its scene and shared dependencies load. Repeat the same release with caching enabled. The terminal log shows compressed resource payload bytes and total transferred bytes (including headers), with zero transferred bytes for cached entries when the browser reports them. This uses the browser’s Resource Timing API.
6. To verify a failed download, publish Gold Room as described below, move its `game.mjs` aside temporarily before the browser requests it, then try ranked Gold Room. Loading fails and all three attempts remain. Restore the file and retry.

## Publish a game while the shell is running

```sh
npm run build
shasum -a 256 dist/index.html dist/assets/*
npm run publish:demo
shasum -a 256 dist/index.html dist/assets/*
```

Reload the catalog. Gold Room now appears and can be selected or played for 250 points per hit. The shell hashes should match. To remove the demo, pick a different lab edition, then run `npm run publish:demo -- --remove`.

For another release, add `game-cdn/games/<game-id>/<version>/release.json` with `title` and `pointsPerHit`, plus `game.mjs` exporting `releaseId` (for example, `my-room@1.0.0`) and `createScene(Phaser, bridge, rules)`. Versioned assets can live under that release’s `assets/` directory. Publish the directory as a unit and increment the version for subsequent changes. The lab catalog reads release descriptors from disk. Its fixed daily rotation pins the three original releases, and the lab selector can pick any published version.

## Codex Cloud

Once the code is on a GitHub branch available to your Cloud environment, choose the Ruckus repository with **Work in → Cloud**. For a reusable environment, use Node 22.12+ and `npm ci` as the install command. Have the start skill run `npm run dev`, read the printed shell URL, and verify startup with `npm run smoke` in another terminal. `npm run check` works without a running lab or browser. Installation needs npm registry access. Gameplay runs entirely through the three local services after setup, with no Phaser CDN account or application secrets.

Use the cloud browser when it is available to the task and can reach the three service origins. Opening a browser on another device requires an environment that supplies private forwarding for all three origins, paired with the overrides above. See the [Codex Cloud environments guide](https://learn.chatgpt.com/docs/environments/cloud-environments).

## Score rules

The daily edition resets at 02:00 Pacific, or 03:00 when spring daylight saving time skips 02:00. The API uses UTC instants for opening and closing. A ranked slot is reserved once the player reports `READY`, before the shell sends `START`. Exiting after reservation spends the slot. Retrying the same reservation or completion returns the original result. The leaderboard counts the best accepted completion per guest and edition. Practice never reserves or submits a score.

The prototype recomputes score from a bounded list of hits. The browser supplies the evidence and guest ID, so production ranking requires authentication, real game validation, and persistent storage.
