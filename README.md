# Ruckus browser prototype

Ruckus is a daily social arcade. This lab proves two things: a React shell can load independently published Phaser scenes without rebuilding, and a guest can submit a ranked score to a REST API. It implements GitHub issues #1 and #2.

## Run it

Use Node 22.12 or newer. Run `npm ci` once, then `npm start` builds and runs all three services. Open [Ruckus](http://127.0.0.1:4173) in a browser. Run `npm test` for the catalog, lab selection, ranking, validation, reset and scene tests.

| Service | Address | Role |
| --- | --- | --- |
| React shell | http://127.0.0.1:4173 | Today, ranked play, practice, results, leaderboard |
| Node API | http://127.0.0.1:4174 | Catalog, edition, guest attempt and score state |
| Simulated CDN | http://127.0.0.1:4175 | Player, pinned Phaser package, shared scene helper and independent game modules |

1. Play ranked. Tap the circle or focus the game canvas and press Space. The scene completes on the fifth hit, or select **Finish early** (Enter).
2. Check the accepted score, number of remaining slots and leaderboard. A lower score leaves your previous best on the board.
3. Check **Simulate scene download failure**, then play again. The CDN returns 503 for that run's scene request. The trace ends with disposal and the remaining count stays the same. Uncheck the control and start a game, then choose **Exit game**. The reserved slot stays spent.
4. Use **Change today’s game** to create a fresh lab edition, then reload the shell. Today shows the selected release. Play Blue Room and Green Room to see their backgrounds and different points per hit.
5. Use **Practice** to play any release or a previous lab edition. The score appears locally and the ranked balance and leaderboard stay the same.

## Distribution and score contract

The shell bundle contains React and the Ruckus UI. It reads the game catalog and current edition from the API. The sandboxed player is served from a separately configured origin and only mounts when the user starts a game. The player loads the pinned Phaser script and dynamically imports the chosen scene. Each scene imports a shared Phaser scene helper.

The bridge checks the sending window, origin, version, unique channel and expected phase. Its trace shows `PLAYER_READY → INIT → DOWNLOAD → LOADED → READY → ATTEMPT_RESERVED → START → COMPLETE → SCORE_ACCEPTED → DISPOSE → DISPOSED`. The reservation and score events come from the shell after API responses. The frame receives release metadata and game commands. Guest identifiers and attempt IDs stay in the shell. The frame has no network fetch permission under its CSP, and the API accepts shell-origin browser requests.

The API binds each reservation to a server-selected edition, guest and idempotency key. It permits three reservations per guest per edition and retains the best accepted score. Completion independently calculates hits multiplied by the release's points per hit and enforces at most five hits and a bounded request body. Practice skips the mutation endpoints. Daily editions reset at 2 a.m. Pacific, with a 3 a.m. local reset when 2 a.m. is skipped in spring. The lab selector replaces the current edition and opens a fresh set of slots.

## Add a room

1. Create `cdn/games/<id>/<version>/game.mjs`. Copy a room's module shape, export its background and a `createScene(Phaser, complete, ready)` factory. The shared helper calls `ready()` after creating inputs and `complete(score, hits)` once.
2. Register the pinned scene URL and points in the API catalog in `core.mjs`. Keep the game and validator points in sync. Serve the release files on the CDN origin.
3. Restart the API and CDN services to pick up the catalog change. An existing shell build discovers the new release on reload. A new validator is required for mechanics beyond the Hello World hit rule.

The first three releases share Phaser 3.90.0 and the Ruckus scene helper at 1.0.0. The local CDN caches the pinned Phaser runtime and revalidates scene modules to support iteration.

## Prototype boundaries

The lab has in-memory state, a browser-local guest ID and simple hit-count evidence. Restarting loses attempts, standings and lab history. Deploying ranked play requires persistent transactions, verified identity, deterministic game-specific replay validation and abuse monitoring. The browser iframe establishes the web distribution path. Native isolation, download and cache measurements, and store approval are tracked in issue #3. Product rules beyond the lab are tracked in issue #4.
