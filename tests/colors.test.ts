// Readable for people with low vision: WCAG AA asks for 4.5 to 1.
import assert from 'node:assert/strict';
import test from 'node:test';
import { brand, dark, light } from '../src/lib/core/colors.ts';

const lum = (h: string) => {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16) / 255).map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
const contrast = (a: string, b: string) => {
  const [hi, lo] = [lum(a), lum(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
};
test('words are readable on every surface, in light and dark mode', () => {
  for (const [name, fill] of Object.entries(brand)) assert.ok(contrast('#ffffff', fill) >= 4.5, `white on ${name}: ${contrast('#ffffff', fill).toFixed(2)}`);
  for (const [mode, m] of Object.entries({ light, dark }))
    for (const text of ['ink', 'mute', 'lakeText', 'fireText', 'redText', 'safeText'] as const)
      for (const on of ['bg', 'card', 'emergencyBg'] as const)
        assert.ok(contrast(m[text], m[on]) >= 4.5, `${mode} ${text} on ${on}: ${contrast(m[text], m[on]).toFixed(2)}`);
});
