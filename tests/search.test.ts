import assert from 'node:assert/strict';
import test from 'node:test';
import { matches } from '../src/lib/core/search.ts';

test('a search ignores capitals, accents and the order of words', () => {
  assert.ok(matches('zoe', 'Zoë Tremblay', 'Neighbour'));
  assert.ok(matches('neighbour ZOË', 'Zoë Tremblay', 'Neighbour'));
  assert.ok(matches('  ', 'Sam'));
  assert.ok(!matches('zoe plumber', 'Zoë Tremblay', 'Neighbour', null));
});
