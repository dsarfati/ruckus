# Ruckus Arcade lab

A React/TypeScript shell lists games and loads a pinned Phaser scene in a sandboxed iframe on a separate origin. The API picks the daily edition and keeps ranked attempts and scores in memory. The CDN serves the player, a shared Phaser build, and independently versioned scenes.

Play opens its own view and fills the app viewport. The shell owns **Back to arcade**, browser Back, Escape, and returning to results. Games can call `bridge.requestExit()` to ask the shell to leave using the same path. The API still counts an exit after a ranked reservation as a spent attempt.

## Start the lab

Use Node 22.12 or later.

## iOS shell preview

The Xcode project is `ios/App/App.xcodeproj`. Install dependencies and regenerate its bundled web assets before opening it:

```sh
npm ci
npm run ios:sync
```

Open the project in Xcode, install an iOS Simulator runtime if needed, choose an iPhone simulator, and press Run. For a physical iPhone, select your own signing team and a unique bundle identifier in Signing & Capabilities. The generated Capacitor configuration and web bundle are ignored by Git, so run `ios:sync` after a fresh checkout and after shell changes.

This initial build shows a locally bundled shell preview only. Gameplay, the native game WebView, API connection, and native lifecycle/security testing are not implemented. It is not an App Store submission build. See [the native spike](docs/native-player-spike.md).

## Start the browser lab

```sh
npm ci
npm run dev
```

Open the printed **Shell** URL in Codex’s built-in browser. `npm run dev` starts the three services and applies React and CSS edits to the open shell via Vite Fast Refresh. Browser navigation and game delivery still use the same origins across restarts. Changes to server modules restart the services. A server restart clears lab selections, attempts, and scores. Run `npm start` to build and launch all three services without development watchers. Use `npm run serve` to reuse an existing build.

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

Fast Refresh uses a WebSocket on the shell port for development edits. A remote development proxy must forward upgrades on that origin. Use `npm start` to verify the production bundle and cold and warm transfers.

## Preview sample data

Start a separate lab with a seeded dataset:

```sh
RUCKUS_DATASET=sample RUCKUS_BASE_PORT=33672 npm run dev
```

Open the printed shell URL in Codex’s built-in browser. The API seeds ten days of calendar results and an example leaderboard. Your current edition starts with all three attempts available. Ranked play works through the usual API and updates only that server’s in-memory data. The default dataset is `live`. Choose a free port range if running both servers side by side. Use `?lab=1` on either local instance to select a published placeholder as today’s edition.

## Verify in the built-in browser

For a second game type, select **Puddle Puck · v2.0.0** with the lab selector. The current moves the puck one lane in the displayed direction. Tap an aim pad or focus the canvas and press 1, 2, or 3. Six shots end the run automatically. A clean goal scores 180, an adjacent landing scores 60, and a miss scores zero.

See the [Phaser game standards](docs/phaser-standards.md) for the rendering contract, diagnostic measurements, and release checklist.

1. Open the shell with `?lab=1`. Confirm that it shows today’s challenge and that the lab selector lists the published releases. The `/api/today` response contains the pinned URLs, versions, rules, and edition timestamps.
2. In the browser’s network view, check that the initial shell makes no requests to the game origin. Set **Lab edition** to Red Room, start ranked play, and tap the circle twice. Select **Finish game**. The shell should show 200 points, 1 of 3 attempts used, and a leaderboard entry for your guest. With `RUCKUS_TRACE=1`, the terminal log should show `READY → POST /api/attempts → START → COMPLETE → POST .../complete → DISPOSED`.
3. Play Red Room again and finish after one hit. The leaderboard should keep 200. Start a third run and use **Back to arcade** or Escape. The slot is consumed, and the daily card replaces **Let’s play** with a summary showing both scores, the best score, and the exited attempt. Inspect the browser to confirm that the closed player has no iframe left.
4. Select Blue Room, reload the page, and confirm the game and fresh attempt count. Its blue canvas awards 150 points per hit. Select Green Room and score five hits for 1,000 points on the green canvas. Confirm that past results appear in **Your play calendar**.
5. On a fresh cache, play a release and check that only its scene and shared dependencies load. Repeat the same release with caching enabled. The terminal log shows compressed resource payload bytes and total transferred bytes (including headers), with zero transferred bytes for cached entries when the browser reports them. This uses the browser’s Resource Timing API.
6. To verify a failed download, choose a release and click **Test failed download** in the local lab controls, then try ranked play. The missing module should produce an error, with **0 of 3 attempts used**. Click **Set as today** to restore the selected release and retry.

## Create and test a game

Start with a playable tap-game release:

```sh
npm run game:new -- comet-catch "Comet Catch"
npm run dev
```

Open the printed shell URL in Codex’s built-in browser with `?lab=1`, choose **Comet Catch · v1.0.0** under Lab edition, and select **Set as today**. Start a ranked game, interact with the scene, finish it, and verify the score and attempts. The selector and scores are local to this lab process; restarting resets the selection and in-memory data.

Edit `game-cdn/games/comet-catch/1.0.0/game.mjs` and `release.json` while developing. Exit and relaunch the game to load edits. The development server sends game assets with `no-store` so browser caches do not hide changes; the built server retains production-like immutable caching. Never change a published version: create a new version for each release.

The starter uses the shared tap scene and its existing server scoring rule: up to five ordered hits, with `pointsPerHit` in the descriptor. For a different game, replace `createScene` and implement a bounded evidence format and server-side validation in `server/scoring.mjs` (see Puddle Puck for an example). The player owns Phaser, lifecycle, and API messaging; scenes communicate through the bridge. Follow [Phaser game standards](docs/phaser-standards.md) for the full contract and browser checks.

Run `npm run game:check` to validate release metadata, module imports, release IDs, and scene exports. It is also part of `npm run check`. This is a structural check; playtesting and game-specific scoring tests are still required. A new release is available in the lab selector but does not automatically enter the daily rotation.

## Publish a game while the shell is running

```sh
npm run build
shasum -a 256 dist/index.html dist/assets/*
npm run publish:demo
shasum -a 256 dist/index.html dist/assets/*
```

Reload the shell with `?lab=1`. Gold Room now appears in the edition selector and awards 250 points per hit when selected. The shell hashes should match. To remove the demo, pick a different lab edition, then run `npm run publish:demo -- --remove`.

For another release, add `game-cdn/games/<game-id>/<version>/release.json` with `title`, `pointsPerHit`, and optional `art` with a `mark` and a hex `color`, plus `game.mjs` exporting `releaseId` (for example, `my-room@1.0.0`) and `createScene(Phaser, bridge, rules)`. Versioned assets can live under that release’s `assets/` directory. Publish the directory as a unit and increment the version for subsequent changes. The lab catalog reads release descriptors from disk. Its fixed daily rotation pins the ten sample releases, and the lab selector can pick any published version.

## Today’s game manifest

`GET /api/today` is the authoritative manifest for the current edition. It returns the pinned release ID, rules, and versioned game and engine URLs. The response is `no-store`, and the shell requests it again before launching. If the edition or game URL changed while the page was open, the shell shows the new challenge and asks the player to start again. A stale reservation is rejected by the API.

Game and engine URLs are immutable and cached for a year. To replace a game, publish a new release version and switch the edition to it; never replace bytes at an existing versioned URL. Keep older releases available. In the local lab, use the edition selector to switch immediately; switching closes the previous lab edition, so in-progress ranked completions for it are rejected. The lab selector is disabled for non-loopback deployments. A durable, authenticated production switch and persistent edition history remain deployment work.

## Deployment planning

See [deployment strategy](docs/deployment.md) for the proposed service boundaries, production prerequisites, and release gates. GitHub Actions runs the checks and a live HTTP smoke test on pushes and pull requests.

## Codex Cloud

Once the code is on a GitHub branch available to your Cloud environment, choose the Ruckus repository with **Work in → Cloud**. For a reusable environment, use Node 22.12+ and `npm ci` as the install command. Have the start skill run `npm run dev`, read the printed shell URL, and verify startup with `npm run smoke` in another terminal. `npm run check` works without a running lab or browser. Installation needs npm registry access. Gameplay runs entirely through the three local services after setup, with no Phaser CDN account or application secrets.

Use the cloud browser when it is available to the task and can reach the three service origins. Opening a browser on another device requires an environment that supplies private forwarding for all three origins, paired with the overrides above. See the [Codex Cloud environments guide](https://learn.chatgpt.com/docs/environments/cloud-environments).

## Score rules

The daily edition resets at 02:00 Pacific, or 03:00 when spring daylight saving time skips 02:00. The API uses UTC instants for opening and closing. A ranked slot is reserved once the player reports `READY`, before the shell sends `START`. Exiting after reservation spends the slot. Retrying the same reservation or completion returns the original result. The leaderboard counts the best accepted completion per guest and edition.

The prototype recomputes scores from each game’s bounded evidence: ordered hits for the tap rooms and six lane choices for Puddle Puck. The browser supplies the evidence and guest ID, so production ranking requires authentication, real game validation, and persistent storage.
