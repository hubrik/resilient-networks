// Getting ready: one person's own list, and what they had already ticked in the old one.
import assert from 'node:assert/strict';
import test from 'node:test';
import { STEPS, keptAt, kitItems, personal, progress, tasksFor } from '../src/content/steps.ts';
import { carryOver, carried, PERSONAL } from '../src/lib/core/ready.ts';
import { migrate } from '../src/db/schema.ts';
import { nodeDb } from './helpers.ts';

const step = (id: string) => STEPS.find((s) => s.id === id)!;

test('a person’s own list is about them, and ends with groups', () => {
  const ids = personal(STEPS).map((s) => s.id);
  assert.deepEqual(ids, ['app', 'warnings', 'people', 'papers', 'bag', 'stay', 'routes', 'groups']);
  // Supplies and the ways out are the same for everyone at home. The rest is never sent.
  assert.deepEqual(ids.filter((x) => !PERSONAL.includes(x)), ['stay', 'routes']);
  assert.deepEqual(STEPS.filter((s) => s.home).map((s) => s.id), ['household', 'plan', 'kit', 'firesmart']);
});
test('every written question says why it is asked, and every step says what to do', () => {
  for (const s of STEPS) {
    assert.match(s.title, /^(Add|Get|Join|Know|Make|Pack|Say|Secure|Set up|Stock) /);
    if (s.tasks !== 'kit') for (const t of s.tasks) {
      if (t.type === 'text') assert.ok(t.ask, `${s.id}.${t.key}`);
      if (t.auto) assert.ok(t.sees, `${s.id}.${t.key}`);
      const [at, key] = keptAt(s, t);
      assert.ok(tasksFor(step(at), { household: { pets: ['Dog'], needs: ['Young children', 'Powered medical equipment'] } }).some((x) => x.key === key), `${s.id}.${t.key} is kept nowhere`);
    }
  }
});
test('the same answer counts in both places, and what the app sees counts too', () => {
  const all = { plan: { contact: 'June 555' } };
  assert.equal(progress(step('people'), all).done, 1);
  assert.equal(progress(step('people'), all, ['people']).done, 2);
  assert.equal(progress(step('people'), { ...all, people: { family: true } }, ['people']).done, 2, 'not twice');
});
test('the bag only asks for what this home has', () => {
  const keys = (household: Record<string, unknown>) => tasksFor(step('bag'), { household }).map((t) => t.key);
  assert.ok(!keys({ pets: ['None'] }).includes('pets') && keys({ pets: ['Cat'] }).includes('pets'));
});

const KIT = (household: Record<string, unknown>) => Object.fromEntries(kitItems(household).map((_, i) => [`k${i}`, true]));
test('a full kit makes a full bag, whoever is at home', () => {
  for (const household of [{}, { pets: ['Dog'] }, { needs: ['Daily medication', 'Young children', 'Powered medical equipment'], pets: ['Cat'] }]) {
    const now = Object.keys(carried({ household, kit: KIT(household) })).filter((k) => k.startsWith('bag.')).map((k) => k.slice(4));
    const missing = tasksFor(step('bag'), { household }).map((t) => t.key).filter((k) => !now.includes(k));
    // Medicine and glasses are for everyone now, and were only asked of some.
    assert.deepEqual(missing, 'needs' in household ? [] : ['medicine']);
  }
  assert.deepEqual(carried({ kit: { k0: true, k6: true, k7: false } }), { 'papers.cash': ['kit.k6'], 'stay.water': ['kit.k0'] }, 'half of a new task is not done');
});
test('old ticks move once, keep their date, and nothing old is lost', async () => {
  const db = nodeDb();
  await migrate(db);
  const put = (step: string, key: string, v: unknown, at: number) => db.runAsync("INSERT INTO answers (step, key, value, at, by) VALUES (?, ?, ?, ?, 'sam')", step, key, JSON.stringify(v), at);
  await put('kit', 'k2', true, 500);
  await put('kit', 'k5', true, 600);
  await put('kit', 'k6', true, 700);
  await put('plan', 'meet', 'Mailboxes', 5);
  await put('firesmart', 'roof', true, 5);
  await carryOver(db);
  const at = async (s: string, k: string) => (await db.getFirstAsync<{ at: number }>('SELECT at FROM answers WHERE step = ? AND key = ?', s, k))?.at;
  assert.deepEqual([await at('bag', 'light'), await at('bag', 'papers'), await at('kit', 'k2'), await at('plan', 'meet'), await at('firesmart', 'roof')], [500, 700, 500, 5, 5]);
  // Unticked later, or ticked by someone else in the household list: neither comes back.
  await db.runAsync("UPDATE answers SET value = 'false' WHERE step = 'bag' AND key = 'light'");
  await put('kit', 'k3', true, 800);
  await carryOver(db);
  assert.equal((await db.getFirstAsync<{ value: string }>("SELECT value FROM answers WHERE step = 'bag' AND key = 'light'"))!.value, 'false');
  assert.equal(await at('bag', 'radio'), undefined);
});
