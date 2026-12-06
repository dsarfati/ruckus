# Ruckus Arcade

- Install with `npm ci` on Node 22.12 or newer. Run `npm run check` before handing off changes.
- `npm run dev` prints the shell, API and game CDN origins for this checkout and hot-updates the shell. Use `npm run ports` to look them up without starting the servers.
- Use Codex's built-in browser (`iab` locally) for the shell and Phaser canvas. Start the server without auto-opening a browser. If the built-in browser is unavailable, report that limit.
- Run `npm run smoke` from a second terminal against a running lab for the request-level checks. It adds a disposable guest and score to the current in-memory leaderboard.
- Keep Phaser and scene code on the CDN origin. The shell talks to the player via the versioned protocol and owns all API calls.
- Follow docs/phaser-standards.md for Phaser implementation and release checks.
- See README.md for browser acceptance, worktree overrides, and Codex Cloud setup.
