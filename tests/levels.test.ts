// The circles around a person: family, neighbourhood and town.
import assert from 'node:assert/strict';
import test from 'node:test';
import { KINDS } from '../src/content/kinds.ts';
import { afterLevel, LEVELS, levelOf, levelsOf } from '../src/lib/core/levels.ts';

test('every kind of group is in one circle, apart from a workplace', () => {
  for (const k of KINDS) {
    assert.equal(levelOf(k.kind) === undefined, k.kind === 'Organization', k.kind);
    assert.equal(levelOf(k.as?.kind ?? k.kind), levelOf(k.kind), `${k.kind} is in the same circle once it is saved`);
  }
  for (const k of LEVELS.flatMap((l) => l.kinds)) assert.ok(KINDS.some((x) => x.kind === k && !x.hidden), k);
});
test('only neighbourhoods and towns can be found by strangers, and an organizer confirms each person', () => {
  assert.deepEqual(LEVELS.filter((l) => l.search).map((l) => l.id), ['near', 'town']);
  for (const k of LEVELS.filter((l) => l.search).flatMap((l) => l.kinds)) assert.ok(KINDS.find((x) => x.kind === k)!.confirm, k);
});
test('one group is enough for a circle, one that was left is not, and asking to join is in between', () => {
  const g = (kind: string, state = 'active') => ({ kind, state });
  assert.deepEqual(levelsOf([]), { family: 'none', near: 'none', town: 'none' });
  assert.deepEqual(levelsOf([g('Friends', 'local'), g('Community', 'pending'), g('City or region', 'left'), g('Organization'), g('Connection')]), { family: 'in', near: 'waiting', town: 'none' });
  assert.deepEqual(levelsOf([g('Neighbourhood'), g('Community', 'joining')]).near, 'in');
});
test('someone new goes from family to neighbourhood to town, then Home', () => {
  assert.deepEqual(LEVELS.map((l) => afterLevel(l.id)), ['/level?at=near&welcome=1', '/level?at=town&welcome=1', '/']);
});
