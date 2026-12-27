// The three invite pages: every invitation is on exactly one, and today's code is shown again instead of made again.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { POSTER_DAYS, stillGood, wayOf } from '../src/lib/core/invite.ts';

const DAY = 86400_000;
const NOW = Date.UTC(2027, 0, 5);
const made = (days: number, in_person = 0) => ({ in_person, created_at: NOW, expires_at: NOW + days * DAY });

test('an invitation is listed on the page it was made on', () => {
  assert.equal(wayOf(made(1, 1)), 'person');
  // The engine reads the clock for the end a moment before it does for the start.
  assert.equal(wayOf({ ...made(7), created_at: NOW + 5 }), 'distance');
  assert.equal(wayOf({ ...made(POSTER_DAYS), created_at: NOW + 5 }), 'poster');
});

test('a code made for today is used again until half its day is gone', () => {
  assert.ok(stillGood(made(1, 1), NOW));
  assert.ok(stillGood(made(1, 1), NOW + 11 * 3600_000));
  assert.ok(!stillGood(made(1, 1), NOW + 13 * 3600_000));
  assert.ok(!stillGood(made(1, 1), NOW + 2 * DAY));
});
