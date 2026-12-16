# Native player spike: findings and remaining work

Status: research and web baseline only, 2026-12-06. No native application or device measurements have been produced. Issue #3 remains open.

## Existing baseline

The current React shell embeds the CDN player in a sandboxed iframe. The API owns attempts and the shell owns API calls. This is a browser prototype, not evidence of native isolation. Phaser 3.90.0 and game release URLs are versioned, but `/player/`, its modules, and `/shared/protocol.mjs` are unversioned and served without caching. The catalog's `runtimeVersion` covers the tap-scene helper, not the player. A native release must pin the player and protocol independently and keep old releases available.

On this checkout, `npm run check` passed with Node 26.12.1. The production Vite build reports 65,959 bytes gzipped for shell JS and 2,852 bytes gzipped for CSS, or 68,811 bytes combined. This is a build artifact measurement, not an installed app or network measurement. Phaser's minified file is 1,196,122 bytes uncompressed and 316,779 bytes gzipped. Red Room's scene is 231 bytes gzipped; Puddle Puck 2.0.0's scene is 1,436 bytes gzipped. These scene-only numbers omit player, engine, helper, assets, headers, and protocol traffic and are not typical game transfer measurements.

Xcode is installed in this environment, but CoreSimulatorService could not be reached in the sandbox. Android SDK tools were not found on PATH. Neither platform has been built or tested. The shell's web bundle size meets the issue's 500 KB compressed target in this build; the other size, speed, and memory targets have not been evaluated.

## Proposed experiment

1. Bundle the React shell locally in Capacitor and build a separate native game view. Never navigate the privileged shell WebView to remote content. Review the actual packaged assets to ensure Phaser and games are absent.
2. In each platform's dedicated game WebView, permit only the selected HTTPS player and immutable release resources. Enforce navigation and subresource restrictions, including redirects, frames, popups, downloads, and non-HTTPS schemes. A navigation delegate alone is not a subresource firewall; demonstrate enforcement for each platform before treating it as a security boundary. Do not attach Capacitor plugins or general-purpose native interfaces to the game view. Isolate cookies and storage from the shell and do not pass account identifiers or credentials.
3. Define a narrow, versioned game-event bridge with per-player lifecycle state, bounded payloads and channel identity. Validate the sending frame and origin where the platform can prove them; reject messages when that cannot be established. Treat the channel as correlation, not authentication against code running in the player. Reject duplicate, out-of-order, malformed, oversized and unknown messages. The shell remains responsible for attempts and scores. Validate the design against Apple 4.7.2 before distribution; a restricted bridge is not itself proof of compliance.
4. Pin engine, player/protocol and scene independently, serve immutable versioned URLs, and publish two scenes separately. Verify a running installed build can load the second publication without an app rebuild. The existing unversioned player and shared protocol must be addressed first.
5. Pause the game when backgrounded or interrupted; resume only the current live session. Destroy the game view and remove handlers on exit. Specify behavior on process death, lost network, and cache eviction. Cached content is opportunistic, not an offline guarantee.

These are proposed controls, not implemented guarantees. Review WebView-specific limitations and verify them on both operating systems, including every redirect and resource type, before relying on the design.

## Device evidence to collect

Record device model, OS and WebView versions, build commit, build configuration, network, and release IDs with every run. Use actual release builds and a clean install for the baseline.

| Check | Evidence and pass condition |
| --- | --- |
| Binary | Measure store-delivered download where available and installed size separately on each platform; inspect the package for Phaser and game assets. Compare download with the 40 MB target. |
| Publication | Install once, play release A, publish B independently, and play B without rebuilding or reinstalling; record pinned URLs and hashes. |
| Transfer and cache | Capture requests, response status, encoded body and total bytes for a fresh install and repeated launch. Distinguish memory/disk cache, revalidation, and absent measurements; record eviction and offline outcomes. |
| Load and performance | Measure launch-to-first-visible-frame and launch-to-ready cold and warm, frame timing/FPS over a representative run, and process memory before, during, and after repeated play/exit. Record methods and device conditions; target 60 FPS. |
| Lifecycle and layout | Background/foreground, interruption, rotation, safe areas, repeated exit/relaunch, and process termination; verify input, timers, audio, cleanup, and attempt semantics. |
| Failure and security | Missing/offline resources must not reserve an attempt before READY. Exercise external and redirected navigation, subresources, popups, arbitrary schemes, malicious frames, malformed/oversized/replayed events, stale channels, and attempted plugin access. Document both platform results. |

## Store review and access plan

Apple's [App Review Guidelines 4.7–4.7.5](https://developer.apple.com/app-store/review/guidelines/) allow specified HTML5/JavaScript mini games subject to requirements. These include privacy, filtering/reporting/blocking, payment rules, restrictions on exposing native APIs, consent for sharing data or privacy permissions with individual software, an index with universal links, and age identification and restriction. Ruckus must implement the applicable features and assess the bridge with Apple; this research is not approval. Apple's guidelines page was last updated October 16, 2026 when checked December 6, 2026.

Google Play's [Device and Network Abuse policy](https://support.google.com/googleplay/android-developer/answer/16559646) distinguishes interpreted WebView JavaScript from downloaded native executable code, while requiring runtime-loaded interpreted code to comply with policies. It also identifies an exposed JavaScript interface loading untrusted content or unverified URLs as a violation example. Review all applicable Play policies, including security, privacy, content and ratings, for the actual submission.

Before submission, provide reviewers a working demo account or appropriately approved full-featured demo mode, accessible live backend and CDN, stable links to at least two games, and clear review notes explaining the distribution model, navigation, safety controls and any non-obvious features. Include the index, age controls, reporting and blocking paths in review instructions. Apple's review guidance calls for full access and live backend services. Recheck current requirements and platform-specific reviewer access rules at submission; neither store has accepted this design yet.
