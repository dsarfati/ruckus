# Phaser game standards

The Ruckus player owns the Phaser instance, canvas, input scaling, and connection to the arcade. Each game release exports its scene and release ID. The player uses Phaser 3.90.0 and a shared 480 × 270 logical playfield. The tap rooms reuse a scene helper. Puddle Puck supplies its own scene, controls, and score replay.

## Rendering and input

- Design for the logical playfield. Keep required content inside it and support portrait with a centered, letterboxed playfield. Fit the available space after the arcade header and game controls. Confirm that the game remains readable at the smallest supported size.
- Render to a backing canvas sized for the displayed canvas and device pixel ratio. Ruckus caps density at 2× and backing dimensions at 2560 × 1440. Let the shared player resize the main camera and pointer mapping. Review any game that needs its own camera layout before using it here.
- Keep smoothing enabled for normal art. Use source assets with enough pixels for their largest on-screen size. Choose nearest-neighbor filtering and integer scaling deliberately for pixel art. Use Phaser text or suitably sized bitmap fonts. The player adjusts the resolution of top-level Phaser text created with the scene. Games that add text later, use nested text, or use bitmap fonts must check their own text at the largest tested size.
- Give essential touch controls at least 44 × 44 CSS pixels at the smallest supported size. Keep primary controls keyboard accessible, preserve visible focus, and avoid relying on color alone. The reference room supports pointer, touch, and Space to hit, with a labeled Finish button and Escape to leave.
- Keep interaction responsive while rotating, resizing, or moving between displays. Check that the drawn target and hit area align after each change, and that letterbox space does not count as a hit.

## Lifecycle and delivery

- Complete loading and wire up input before requesting readiness. The player reports ready after the first visible Phaser frame. The shell reserves an attempt after that report and sends the start command. Game input must have no effect before start or after completion.
- Emit one result with bounded evidence. Each scoring rule owns the meaning of those values. The tap rooms report ordered hits. Puddle Puck reports six lane choices and completes automatically. Expose a scene finish method only when the game supports ending a run early. Keep guest identity, scoring API calls, navigation, and retries in the shell. Keep game code, Phaser, and game assets on the game origin. Release URLs are immutable. Publish a new version when a game or its versioned assets change.
- Keep updates driven by Phaser’s loop. Release timers, listeners, and transient resources when a scene shuts down. Exit and relaunch several times to check for duplicate input, stale state, lingering audio, or an extra frame.
- Measure cold and warm loads separately. Avoid heavy assets on the first interactive frame. Use 60 FPS as the target on the baseline 60 Hz device and investigate sustained frame times above 25 ms. Record any accepted device or performance exceptions with the release.

## Release checks

Run `npm run check` for sizing, resize and density changes, listener cleanup, scene lifecycle, protocol, and ranked scoring. Run `npm run smoke` against the lab for live API and CDN checks. Those checks complement a playthrough with the actual Phaser renderer.

Use Codex’s built-in browser for the web pass. For a new game or rendering change, record the release, device or viewport, observed results, and any unresolved failures.

| Case | Pass condition |
| --- | --- |
| Desktop, about 1280 × 720 at 1× and 2× | Text and edges stay sharp. The entire board fits without stretching. |
| Portrait and landscape, about 360 × 640 and 640 × 360 | Controls stay reachable. Tap the center and just inside the edge of targets. The letterbox area and taps outside targets do not score. |
| Resize or rotate mid-run, then change display density | The board redraws at the new size, input stays aligned, and the current score and attempt are preserved. |
| First frame, normal finish, and early exit | The trace shows a visible frame before readiness. A failed load spends no attempt. A completed run records one score and exit closes the player. |
| Cold load, warm load, and repeated launches | Initial arcade load skips Phaser. A cold play loads one pinned engine and the selected scene. A warm launch reuses cached releases. Relaunches start clean. |
| Daily challenge completion | Run all three attempts, reload the results view, and confirm the shown scores and best score. A fourth attempt is unavailable. |

With `RUCKUS_TRACE=1`, look for `SURFACE` in the server terminal. It records measured CSS size, the actual backing-buffer size, device pixel ratio, and whether the cap applied. An uncapped 960 × 540 CSS canvas at 2× should report a 1920 × 1080 backing buffer. Inspect the canvas visually as well. Valid dimensions alone do not verify the text, artwork, or hit areas.

Version-specific reference: [Phaser 3.90 Scale Manager](https://docs.phaser.io/api-documentation/3.90.0/class/scale-scalemanager).
