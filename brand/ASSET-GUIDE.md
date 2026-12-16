# Daily Play brand kit · 1.0.0

A starting kit based on the softened moodboard. The game name, wordmark, and logo are undecided; the sunrise is a decorative accent, not an approved logo. Assets live in `cdn/brand/1.0.0/` so the separate player origin can serve them. Keep releases pinned to a kit version; publish changes under a new version rather than changing assets already in use.

## Palette and type

Use ivory for the overall background and white for surfaces. Use forest for primary controls and ink for body text. Lavender, apricot, butter, sky, and sage are supporting colors for game pieces, backgrounds, and illustration; let the ivory breathe. Do not rely on color alone to communicate score, state, or meaning. Use dark ink on the light accents, and white on forest. Test contrast in context; avoid small light-colored text on light backgrounds.

`tokens.css` provides CSS variables and a local system font stack. For canvas/Phaser, import `colors`, `ui`, and `phaserColor` from `tokens.mjs`; for example `this.cameras.main.setBackgroundColor(colors.ivory)` or `this.add.circle(100, 100, 30, phaserColor(colors.lavender))`. Typeface stacks are intentionally system-based and require no font downloads. The provisional display stack uses Arial Rounded MT Bold; the body stack uses Avenir Next with system fallbacks. These are visual references, not final cross-platform font selections. Font availability varies by device.

## Icons and illustration

`icons/` contains 24×24 SVGs: play, back, close, check, calendar, sound on/off, pause, info, and replay. They inherit `currentColor` when inlined or used as CSS masks. An SVG loaded as an image or Phaser texture does not inherit the parent text color: use the default dark icon, or create a colored texture/tint as appropriate. Give icon-only buttons accessible names, at least a 44×44 CSS pixel target, and visible keyboard focus. Pair unfamiliar icons with text. These icons are general UI elements, not a complete game icon set.

`sun-accent.svg` is a decorative illustration; omit it from the accessibility tree when it adds no meaning. Games can load it from the same CDN origin, for example `this.load.svg('sun-accent', '/brand/1.0.0/sun-accent.svg')` during preload. The player CSP currently allows images from its own origin; avoid cross-origin assets or runtime fetches without reviewing that policy.

`reference.html` is a static asset reference for review, not a game screen. No gameplay or menu code has been restyled by this kit. The moodboards in `brand/` are explorations, not production assets.

## Texture exploration

`textures/ivory-linen.png` is an initial AI-generated woven fabric texture applied to the reference sheet. It is a visual direction in review, not yet a finalized seamless production texture; check tiling and compression at the target size before reuse. Keep texture subdued behind text, and check readability in context.

## Component playground

Run `npm ci` and `npm run brand:dev`, then open `http://127.0.0.1:49328/library.html` in the built-in browser. To serve the existing brand reference too, run `python3 -m http.server 49327 --bind 127.0.0.1 --directory cdn` in a second terminal and open `http://127.0.0.1:49327/brand/1.0.0/reference.html#component-playground`; it embeds the local playground when both servers are running. The playground is a working React harness, with separate examples for buttons, panels, scores, stickers, and a Radix dialog, plus a combined example. It is a design/development tool; the game UI has not been migrated to these components.

`tokens.json` is the editable shared source for the palette, typography stacks, radii, and spacing. Run `npm run brand:tokens` after changing it; this generates `tokens.css` for CSS and `tokens.mjs` for canvas/Phaser. `npm run build` regenerates both. Phaser scenes use the CDN module, and React components use the generated CSS; they do not share React rendering or move scene execution into the shell.

Components are exported from `src/brand/index.ts`; their working styles live in `src/brand/library.css`. Tailwind supplies layout utilities for the playground, and Radix Dialog supplies dialog behavior. `Sticker` is a placeholder design, not the final collectible artwork. Before reusing the library in a new consumer, include its styles and check the hosting path for its assets. The standalone preview server is loopback-only and its port is for this worktree's local review, not a deployed dependency.
