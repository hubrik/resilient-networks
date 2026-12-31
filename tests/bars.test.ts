import assert from 'node:assert/strict';
import { test } from 'node:test';
import { scrolled } from '../src/lib/core/bars.ts';

/** Scrolls through each position in turn, on a page 1000 long with a header of 60, and says when the bars were hidden. */
const run = (...ys: number[]) => {
  let bars = { hidden: false, from: 0 };
  return ys.map((y) => (bars = scrolled(bars, y, 1000, 60)).hidden);
};

test('the bars go on the way down and come back on the way up', () => {
  assert.deepEqual(run(100, 300, 280, 200, 260), [true, true, false, false, true]);
});
test('slow scrolling counts too', () => {
  assert.equal(run(...Array.from({ length: 100 }, (_, i) => i)).at(-1), true);
  assert.equal(run(300, ...Array.from({ length: 20 }, (_, i) => 300 - i)).at(-1), false);
});
test('a wobble changes nothing', () => {
  assert.deepEqual(run(300, 295, 299, 294), [true, true, true, true]);
});
test('the header stays until the page has moved by its height', () => {
  assert.deepEqual(run(20, 59, 70), [false, false, true]);
});
test('the spring at either end is not scrolling', () => {
  assert.deepEqual(run(-80, 0), [false, false]);
  assert.deepEqual(run(990, 1080, 1000), [true, true, true]);
});
