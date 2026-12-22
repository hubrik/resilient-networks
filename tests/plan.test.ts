import assert from 'node:assert/strict';
import test from 'node:test';
import { covers, evacuations, weatherAlerts, type Ring } from '../src/lib/core/alerts.ts';
import { checkInTree, dayAt, overdue, readDate, reminders } from '../src/lib/core/plan.ts';

const NOW = Date.parse('2026-12-21T06:00:00Z');
const square = (x: number, y: number, s: number): Ring => [[x, y], [x + s, y], [x + s, y + s], [x, y + s], [x, y]];

test('alerts keep the agency\'s own words, and expired ones are dropped', () => {
  const f = (id: string, expires: string) => ({
    id, geometry: { type: 'Polygon', coordinates: [square(-118, 49, 2)] },
    properties: { alert_code: 'SFW', alert_type: 'warning', alert_name_en: 'snowfall warning', alert_text_en: 'Snowfall, with total amounts of 10 to 15 cm is expected.\n\nWhere: West Kootenay.', publication_datetime: '2026-12-21T02:18:15.845Z', expiration_datetime: expires },
  });
  const out = weatherAlerts({ features: [f('a', '2026-12-21T18:18:15Z'), f('b', '2026-12-21T05:00:00Z')] }, NOW);
  assert.equal(out.length, 1);
  assert.equal(out[0].title, 'Snowfall warning');
  assert.equal(out[0].text, 'Snowfall, with total amounts of 10 to 15 cm is expected.\n\nWhere: West Kootenay.');
  assert.equal(out[0].level, 'alert');
});

test('an evacuation order ranks above an alert, and a broken answer is an error rather than "no alerts"', () => {
  const f = (s: string) => ({ geometry: { type: 'MultiPolygon', coordinates: [[square(-118, 49, 1)]] }, properties: { EMRG_OAA_SYSID: 7, EVENT_NAME: 'Creek', EVENT_TYPE: 'Fire', ORDER_ALERT_NAME: 'Upper road', ORDER_ALERT_STATUS: s, ISSUING_AGENCY: 'RDCK', DATE_MODIFIED: NOW } });
  assert.deepEqual(evacuations({ features: [f('Order'), f('Alert')] }).map((a) => a.level), ['order', 'alert']);
  for (const bad of [null, {}, { error: { code: 400 } }, '']) {
    assert.throws(() => evacuations(bad));
    assert.throws(() => weatherAlerts(bad, NOW));
  }
});

test('knows whether a place is inside an area, with holes', () => {
  const area = [square(-118, 49, 2), square(-117.5, 49.5, 0.5)];
  assert.equal(covers(area, 49.2, -117.8), true);
  assert.equal(covers(area, 49.7, -117.3), false, 'in the hole');
  assert.equal(covers(area, 52, -117.3), false);
  assert.equal(covers([], 49, -117), false);
});

test('a timed check-in is late only when nothing was heard after it was set', () => {
  const t = { due: 1000, done: 0, at: 500 };
  assert.equal(overdue(t, null, 2000), true);
  assert.equal(overdue(t, null, 900), false);
  assert.equal(overdue(t, 400, 2000), true, 'an older "safe" does not count');
  assert.equal(overdue(t, 800, 2000), false);
  assert.equal(overdue({ ...t, done: 1 }, null, 2000), false);
});

test('the check-in tree reaches everyone exactly once and agrees on every phone', () => {
  const ms = Array.from({ length: 11 }, (_, i) => ({ id: `u${(i * 7) % 11}`, organizer: i === 4 }));
  const seen = ms.flatMap((m) => checkInTree([...ms].reverse(), m.id).down);
  assert.equal(new Set(seen).size, 10);
  assert.equal(seen.length, 10);
  for (const m of ms) for (const d of checkInTree(ms, m.id).down) assert.equal(checkInTree(ms, d).up, m.id);
});

test('dates that do not exist are refused', () => {
  assert.equal(readDate('2027-02-30'), null);
  assert.equal(readDate('March 3'), null);
  assert.equal(readDate('2027-03-15', '25:00'), null);
  assert.equal(new Date(readDate('2027-03-15', '19:30')!).getHours(), 19);
});

test('reminders: only future ones, one per late person, and no names on the lock screen', () => {
  const HOUR = 3600_000;
  const r = reminders({
    now: NOW, mine: { due: NOW + HOUR, done: false }, seasonal: true,
    others: [
      { user: 'ben', due: NOW + HOUR, done: 0, at: NOW, safeAt: null }, { user: 'ben', due: NOW + HOUR, done: 0, at: NOW, safeAt: null },
      { user: 'cy', due: NOW + HOUR, done: 1, at: NOW, safeAt: null }, { user: 'dee', due: NOW + HOUR, done: 0, at: NOW - 5, safeAt: NOW },
    ],
    kit: [{ id: 'k', what: 'Water', expires: NOW + 30 * 24 * HOUR }, { id: 'old', what: 'Beans', expires: NOW }], meetings: [], tasks: [],
  });
  assert.deepEqual(r.filter((x) => x.id.startsWith('late')).map((x) => x.id), ['late-ben']);
  assert.ok(!r.some((x) => /\b(ben|cy|dee)\b/.test(x.title + x.body)));
  assert.deepEqual(r.filter((x) => x.id.startsWith('kit')).map((x) => x.id), ['kit-k']);
  assert.equal(r.filter((x) => x.id.startsWith('mine')).length, 2);
  assert.equal(r.filter((x) => x.id.startsWith('season')).length, 4);
  assert.ok(r.every((x) => x.at > NOW));
});

test('a meeting takes its day from one picker and its time from the other', () => {
  const at = dayAt(readDate('2027-03-14', '23:59')!, readDate('2026-12-22', '19:30')!);
  assert.equal(at, readDate('2027-03-14', '19:30'));
});
