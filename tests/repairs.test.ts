// Flagging things that need repair, and who may clear a flag.
import assert from 'node:assert/strict';
import test from 'node:test';
import { canRepair, flag, repairOf, repairs, unflag } from '../src/lib/core/repairs.ts';

const item = (id: string, o: Partial<{ kind: string; owner: string; data: Record<string, unknown> }> = {}) => ({ id, group_id: '', kind: 'home', owner: '', data: { what: id }, ...o });

test('a flag keeps what else is known, and is gone once repaired', () => {
  const data = { what: 'Generator', detail: 'In the shed', photo: true };
  const broken = flag(data, ' Will not start ', 5);
  assert.deepEqual(broken, { ...data, repair: { why: 'Will not start', at: 5 } });
  assert.deepEqual(unflag(broken), data);
  assert.equal(repairOf(unflag(broken)), null);
});

test('a flag from another phone is checked', () => {
  assert.equal(repairOf({ repair: 'yes' }), null);
  assert.equal(repairOf({ repair: null }), null);
  assert.deepEqual(repairOf({ repair: { why: { a: 1 }, at: 'x' } }), { why: '', at: 0 });
  assert.equal(repairOf({ repair: { why: 'x'.repeat(500), at: 1 } })!.why.length, 200);
});

test('the list has only what is flagged, waiting longest first', () => {
  const list = [
    item('new', { data: flag({ what: 'new' }, '', 9) }), item('fine'),
    item('old', { kind: 'pantry', data: flag({ what: 'old' }, '', 1) }),
    item('post', { kind: 'notice', data: flag({ what: 'post' }, '', 1) }),
  ];
  assert.deepEqual(repairs(list).map((i) => i.id), ['old', 'new']);
});

test("a tool is its owner's to tick, a pantry is everyone's", () => {
  assert.ok(canRepair(item('a', { kind: 'skill' })));
  assert.ok(canRepair(item('a', { kind: 'skill', owner: 'me' }), 'me'));
  assert.ok(!canRepair(item('a', { kind: 'skill', owner: 'ben' }), 'me'));
  assert.ok(canRepair(item('a', { kind: 'pantry', owner: 'ben' }), 'me'));
});
