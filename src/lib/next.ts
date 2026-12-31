// Reads what Home needs to say what to do next.
import type { SQLiteDatabase } from 'expo-sqlite';
import { setupOf } from '../content/setup';
import { personal, progress } from '../content/steps';
import { getGroups, getItems, getSetting, getWork, setSetting } from '../db';
import { hasHood, levelsOf } from './core/levels.ts';
import { LATER, whatNext, type NextInput, type Nexts } from './core/next.ts';
import { stepProgress } from './core/setup.ts';
import { hasAlerts } from './alerts';
import { getOwners } from './plans';
import { getReady } from './ready';
import { getRegion } from './region';
import { getSpots } from './spots';
import { yearlyFor } from './yearly';

const KEY = 'nextLater';

export async function getNext(db: SQLiteDatabase): Promise<Nexts & { steps: number }> {
  const now = Date.now();
  const [{ answers, seen }, groups, region] = [await getReady(db), await getGroups(db), await getRegion(db)];
  const steps = personal(region.steps);
  const putOff = await getSetting<string[]>(db, 'setupLater', []);
  const setups: NextInput['setups'] = [];
  for (const g of groups.filter((x) => x.state === 'local' || (x.state === 'active' && x.role === 'organizer'))) {
    const w = await getWork(db, g.id);
    const all = (setupOf(g, w.rows)?.steps ?? []).map((s) => ({ s, p: stepProgress(s, w.rows, w.facts, w.replies, now) }));
    setups.push({
      id: g.id, name: g.name, type: g.type, kind: g.kind, done: all.filter((x) => x.p.complete).length, total: all.length, next: all.find((x) => !x.p.complete)?.s,
      putOff: putOff.includes(g.id), yearly: g.state === 'active' && yearlyFor(g, w.rows, now).due,
    });
  }
  const ticked = await db.getFirstAsync<{ at: number | null }>("SELECT max(at) AS at FROM answers WHERE step IN ('bag', 'kit')");
  const found = whatNext({
    now, setups,
    steps: steps.map((s) => ({ ...s, ...progress(s, answers, seen) })),
    fixes: (await getItems(db, '', 'fix')).reverse().map((i) => ({ id: i.id, what: i.data.what })),
    kit: (await getItems(db, '', 'kit')).filter((i) => Number.isFinite(i.data.expires)).map((i) => ({ what: i.data.what, expires: i.data.expires! })),
    kitAt: Math.max(ticked?.at ?? 0, await getSetting(db, 'kitChecked', 0)),
    noHome: (await hasAlerts(db)) && !(await getSpots(db)).some((s) => s.mine),
    levels: levelsOf(groups), hood: hasHood(groups),
    owners: await getOwners(db),
    later: await getSetting<Record<string, number>>(db, KEY, {}),
  });
  return { ...found, steps: steps.length };
}

/** "Not now": it comes back by itself in two weeks. */
export async function putOffNext(db: SQLiteDatabase, key: string) {
  const now = Date.now();
  const old = Object.entries(await getSetting<Record<string, number>>(db, KEY, {})).filter(([, until]) => until > now);
  await setSetting(db, KEY, { ...Object.fromEntries(old), [key]: now + LATER });
}
export const bringBack = (db: SQLiteDatabase) => setSetting(db, KEY, {});
export const kitChecked = (db: SQLiteDatabase) => setSetting(db, 'kitChecked', Date.now());
