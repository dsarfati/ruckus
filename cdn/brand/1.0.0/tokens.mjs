// Generated from tokens.json. Edit the source and run npm run brand:tokens.
export const colors = Object.freeze({
  "ivory": "#f8f2e8",
  "white": "#fffdf8",
  "forest": "#294f3d",
  "forestDeep": "#193d2d",
  "lavender": "#d7bdd5",
  "apricot": "#edb491",
  "butter": "#f8d895",
  "sky": "#b9cfdd",
  "sage": "#c9d7bd",
  "ink": "#203b30",
  "muted": "#52675b",
  "border": "#cbd4c6",
  "error": "#a13832",
  "focus": "#6f447d"
});
export const ui = Object.freeze({
  background: colors.ivory, surface: colors.white, text: colors.ink,
  action: colors.forest, actionText: colors.white,
  font: "'Avenir Next', 'Trebuchet MS', system-ui, sans-serif", displayFont: "'Arial Rounded MT Bold', 'Trebuchet MS', system-ui, sans-serif",
  radius: Object.freeze({"small":8,"medium":16,"large":24}),
  spacing: Object.freeze([4,8,12,16,24,32]),
});
export const phaserColor = hex => Number.parseInt(hex.replace(/^#/, ''), 16);
