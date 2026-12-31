// The rings around a person: family, circles and town.
import assert from 'node:assert/strict';
import test from 'node:test';
import { KINDS } from '../src/content/kinds.ts';
import { afterLevel, canList, hasHood, LEVELS, levelOf, levelsOf } from '../src/lib/core/levels.ts';

test('every kind of group is in one circle, apart from a workplace', () => {
  for (const k of KINDS) {
    assert.equal(levelOf(k.kind) === undefined, k.kind === 'Organization', k.kind);
    assert.equal(levelOf(k.as?.kind ?? k.kind), levelOf(k.kind), `${k.kind} is in the same circle once it is saved`);
  }
  for (const k of LEVELS.flatMap((l) => l.kinds)) assert.ok(KINDS.some((x) => x.kind === k && !x.hidden), k);
});
test('only neighbourhoods and towns can be found by strangers, and an organizer confirms each person', () => {
  assert.deepEqual(KINDS.filter((k) => canList(k.kind)).map((k) => k.kind), ['Neighbourhood', 'Community', 'City', 'Region', 'City or region']);
  for (const l of LEVELS) for (const k of l.search?.kinds ?? []) assert.ok(KINDS.find((x) => x.kind === k)!.confirm, k);
});
test('one group is enough for a circle, one that was left is not, and asking to join is in between', () => {
  const g = (kind: string, state = 'active') => ({ kind, state });
  assert.deepEqual(levelsOf([]), { family: 'none', near: 'none', town: 'none' });
  assert.deepEqual(levelsOf([g('Family', 'local'), g('Friends', 'pending'), g('City or region', 'left'), g('Organization'), g('Connection')]), { family: 'in', near: 'waiting', town: 'none' });
  assert.deepEqual(levelsOf([g('Neighbourhood'), g('Community', 'joining')]).near, 'in');
});
test('someone new goes from family to circles to town, then Home', () => {
  assert.deepEqual(LEVELS.map((l) => afterLevel(l.id)), ['/level?at=near&welcome=1', '/level?at=town&welcome=1', '/']);
});
test('relatives or friends light the circles ring, but are not a neighbourhood', () => {
  const g = (kind: string, state = 'active') => ({ kind, state });
  assert.equal(levelsOf([g('Extended family')]).near, 'in');
  assert.equal(levelsOf([g('Extended family')]).family, 'none');
  assert.equal(hasHood([g('Extended family'), g('Friends'), g('Neighbourhood', 'left')]), false);
  assert.equal(hasHood([g('Community', 'pending')]), true);
});
