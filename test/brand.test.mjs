import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {colors, ui, phaserColor} from '../cdn/brand/1.0.0/tokens.mjs';

test('CSS and Phaser tokens match the shared brand source', async () => {
  const source = JSON.parse(await readFile(new URL('../cdn/brand/1.0.0/tokens.json', import.meta.url), 'utf8'));
  const css = await readFile(new URL('../cdn/brand/1.0.0/tokens.css', import.meta.url), 'utf8');
  assert.deepEqual(colors, source.colors);
  for (const [name, value] of Object.entries(source.colors)) {
    const kebab = name.replace(/[A-Z]/g, letter => '-' + letter.toLowerCase());
    assert.ok(css.includes(`--brand-${kebab}: ${value};`), `${name} CSS token is missing or stale`);
    assert.equal(phaserColor(value), Number.parseInt(value.slice(1), 16));
  }
  assert.equal(ui.font, source.font);
  assert.equal(ui.displayFont, source.displayFont);
  assert.deepEqual(ui.spacing, source.spacing);
});
