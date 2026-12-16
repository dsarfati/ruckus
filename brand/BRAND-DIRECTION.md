# Daily Play · working brand book

**Review draft · December 2026.** “Daily Play” and “Ruckus” are placeholders. This document records the direction developed in the brand exploration; it is not a final naming, logo, or production-spec approval.

## 1. Brand idea

A little play, every day. A welcoming daily game with the familiar excitement of opening a favorite family game box. It should feel cheerful, tactile, surprising, and easy to join across generations. The spirit is friendly competition and the pleasure of coming back for something new, without pressure or intimidation.

**Personality:** warm, playful, inviting, optimistic, and a little surprising. Express fun with confident shapes, color, motion, and collectibles; keep language, navigation, and instructions clear and calm. Nostalgia is a feeling, not a reason to copy a particular game, brand, or package.

## 2. Identity and name

The name and logo remain open. The working wordmarks in the explorations are placeholders. A sun with a few short rays is a possible daily motif, not an approved logo. Avoid treating a starburst or explosion as the brand mark. A future identity needs a distinctive mark, wordmark, small-size version, one-color version, and clear-space guidance once a direction is selected.

## 3. Color

The chosen direction starts with warm ivory and deep forest green. Butter yellow, lavender, apricot, sky blue, and sage give games and panels their own personality. Use color deliberately: one prominent color for today's game and a contrasting supporting color for another area create hierarchy without flooding the whole screen.

| Color | Hex | Intended role |
| --- | --- | --- |
| Ivory | `#F8F2E8` | Warm foundation and textured backgrounds |
| Forest | `#294F3D` | Primary actions and strong accents |
| Ink | `#203B30` | Primary readable text |
| Butter | `#F8D895` | Cheerful featured surfaces |
| Lavender | `#D7BDD5` | Supporting surfaces and collectibles |
| Apricot | `#EDB491` | Warm illustration accents |
| Sky | `#B9CFDD` | Secondary game and illustration accents |
| Sage | `#C9D7BD` | Calm, positive accents |

For the plain token colors, ink on ivory is approximately 10.90:1, ink on butter 8.82:1, ink on lavender 7.01:1, and near-white on forest 9.06:1. These are color calculations, not a guarantee for textured or translucent combinations. Check actual rendered text, disabled and focus states, and contrast wherever colors are blended. Use text or shape as well as color to convey meaning.

## 4. Typography

The preferred direction is **rounded and upbeat**: bold, rounded sans-serif headlines with the warmth of a board-game box; a quieter, legible sans-serif for directions, scores, and controls. The exploration uses Arial Rounded MT Bold and Avenir Next with fallbacks. These are visual references, not final licensed, bundled, cross-platform typefaces. Check availability, licensing, numerals, legibility, and rendering on mobile before committing to production fonts.

Use sentence case for ordinary content and short, recognizable action labels. Favor readable text over decorative tiny uppercase. Score and timer numerals must remain readable while animated and when motion is reduced.

## 5. Texture, shape, and materials

The background carries a visible, restrained linen texture. Cards and calendar squares remain smooth and solid so text is easy to read; soft edges and small shadows suggest physical pieces. The target is a well-loved game, not a distressed or dirty surface. Use rounded tiles and friendly, simple shapes, with enough separation between layers to make the interface understandable.

The current linen is an exploratory generated asset, not yet a verified seamless production texture. Before shipping, assess seams, compression, performance, readability, and contrast at actual device sizes. Keep crucial text and controls on calm surfaces.

## 6. Illustration and game identity

Each game should have its own recognizable image and accent while feeling part of one family. Favor friendly game pieces, crafted shapes, cheerful colors, and tactile detail. Avoid frightening, aggressive, or casino-like imagery. Leave room for different game genres; do not require every game to use the same character or motif.

The AI-generated moodboards are directional reference art, not final production illustrations or a logo. Final game artwork and sticker assets should be drawn or produced as individual, scalable assets and checked at their intended display sizes.

## 7. UI and calendar

The mobile main-menu study puts today's game first: a clear title, remaining tries and best score, and an obvious primary action. Navigation should use plain language, generous touch targets, clear focus, and visible labels when an icon might be ambiguous.

The calendar is a visual record, not a way to replay old games. Played days use a clear check; missed days have a muted treatment; standout days can earn a fun collectible sticker. Future days remain distinct. Always provide accessible date and status text in an implementation, and don't rely on color alone. The month arrows in the mockup are visual examples, not functional controls.

Stickers are the preferred direction for celebrating standout days. Current sticker artwork and sample tiers are exploratory; the ranking population, percentiles, award thresholds, final designs, and update timing are undecided. Avoid implying a player has a particular rank before those rules exist.

## 8. Motion

Motion should feel like colorful game pieces with weight: quick anticipation, a clear action, a springy landing, and a brief settle. The current preview contains three studies with Replay buttons:

- **Points earned:** numbers count up and pop with a brief burst, leaving the final score readable.
- **Game complete:** a game piece arrives with a larger bounce and celebratory color, followed by a clear result.
- **Sticker earned:** an earned sticker lands on a calendar day; the desired feel is a satisfying slap.

These are prototypes for review, not finalized timings or shared production components. Avoid long, blocking sequences, flashing, or motion that hides the result. Honor reduced-motion settings with an immediate, clear final state. Add sound only as a complementary layer with an accessible mute control; no sounds have been selected or produced.

## 9. Voice

Sound like a welcoming host: direct, warm, upbeat, and encouraging. Use short sentences and tell people what they can do next. Celebrate participation as well as exceptional results; a missed day should never sound like a failure.

| Moment | Example direction |
| --- | --- |
| Welcome | “Ready for a little fun?” |
| Start | “Let's play” |
| Instructions | “Tap a tile to begin.” |
| Finished | “Nice work! Here's your score.” |
| Missed day | “A new game is waiting today.” |
| Error | “That didn't load. Try again.” |

Copy is illustrative; don't promise features or award behavior until they exist. Keep competition friendly and avoid shaming, urgency, or unexplained game jargon.

## 10. Accessibility and implementation

Design for comfortable reading, a clear order of information, large touch targets (at least 44×44 CSS pixels as a starting point), and visible keyboard focus. Use meaningful labels for icon-only controls and readable alternatives for visual results. Test contrast on actual surfaces, keyboard and screen-reader flows, reduced motion, responsive layouts, and real devices. These are design requirements, not claims of completed accessibility certification.

Shared values are maintained in `cdn/brand/1.0.0/tokens.json` and generated for CSS and Phaser. A small React component library and visual harness now provide working buttons, panels, scores, a provisional sticker, and a dialog. `reference.html` remains the review canvas; its mobile menu, calendar, and motion studies are explorations and have not been integrated into the actual game UI. See `ASSET-GUIDE.md` for technical usage and limitations.

## 11. Review and open decisions

**Direction established:** welcoming family-game feel; soft, colorful palette with readable dark text; rounded type direction; linen background with smooth cards; mobile daily-game and history concept; stickers for standout days; lively, tactile motion.

**To decide:** final name and logo; typefaces and licensing; final game and sticker artwork; achievement and comparison rules; exact motion timing; sound identity; production components and implementation across devices. Confirm any direction before treating it as a final asset or rule.

## 12. Mobile workflow review

The brand preview includes a 24-screen exploratory inventory, each with a grayscale wireframe and a visual concept. The core path is welcome → today → instructions → loading → game → result → calendar. Supporting states cover pausing and leaving, score submission and retry, sticker celebration, leaderboard and empty leaderboard, past-day details and empty history, no remaining tries, connection recovery, settings, and help.

Optional profile, save-progress, sign-in, account recovery, and friends screens illustrate possible paths; they are not approved product requirements or implemented features. Authentication, social behavior, privacy, persistence, score-submission recovery, exact game controls, and rank eligibility still need product and technical decisions. The mock screens use placeholder content and do not implement navigation or gameplay.
