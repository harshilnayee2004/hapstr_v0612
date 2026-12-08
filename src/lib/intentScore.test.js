import { test } from 'node:test';
import assert from 'node:assert/strict';
import { getIntentScoreStyles } from './intentScore.js';

// Tailwind 700 shades the chips use; the number on them is white.
const HEX = { 'bg-red-700': '#b91c1c', 'bg-orange-700': '#c2410c', 'bg-amber-700': '#b45309', 'bg-emerald-700': '#047857' };
const lum = (hex) => {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255).map((c) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
const ratioOnWhite = (hex) => (1.05) / (lum(hex) + 0.05);

test('every intent chip colour gives white text at least 4.5:1 (WCAG AA)', () => {
  for (const score of [0, 20, 40, 55, 60, 75, 80, 100]) {
    const { bg } = getIntentScoreStyles(score);
    assert.ok(HEX[bg], `unknown chip colour ${bg}`);
    assert.ok(ratioOnWhite(HEX[bg]) >= 4.5, `${bg} is ${ratioOnWhite(HEX[bg]).toFixed(2)}:1`);
  }
});

test('bands: 80+ red, 60+ orange, 40+ amber, below that green', () => {
  assert.equal(getIntentScoreStyles(80).bg, 'bg-red-700');
  assert.equal(getIntentScoreStyles(79).bg, 'bg-orange-700');
  assert.equal(getIntentScoreStyles(60).bg, 'bg-orange-700');
  assert.equal(getIntentScoreStyles(40).bg, 'bg-amber-700');
  assert.equal(getIntentScoreStyles(39).bg, 'bg-emerald-700');
  assert.equal(getIntentScoreStyles(undefined).bg, 'bg-emerald-700');
});
