// How far this person is with getting ready: what they answered, and what the app can see for itself.
import type { SQLiteDatabase } from 'expo-sqlite';
import type { Seen, Step } from '../content/steps';
import { getAnswers, getGroups, getSetting, type AllAnswers } from '../db';
import { isBlank } from './core/card.ts';
import { getOwners } from './plans';
import { getMyCard } from './vital';

export type Ready = { answers: AllAnswers; seen: Seen[] };
export const NOT_READ: Ready = { answers: {}, seen: [] };

export async function getReady(db: SQLiteDatabase): Promise<Ready> {
  const groups = (await getGroups(db)).filter((g) => g.state !== 'left');
  const any = async (sql: string) => !!(await db.getFirstAsync(sql));
  const facts: Record<Seen, boolean> = {
    card: !isBlank(await getMyCard(db)),
    notify: (await getSetting(db, 'push', false)) || (await getSetting(db, 'reminders', false)),
    map: !!(await getSetting<string | null>(db, 'mapShown', null)) || (await getSetting<unknown[]>(db, 'mapPacks', [])).length > 0,
    practice: await any('SELECT id FROM drills WHERE ended_at IS NOT NULL LIMIT 1'),
    people: await any('SELECT id FROM people LIMIT 1'),
    docs: await any("SELECT id FROM items WHERE group_id = '' AND kind = 'doc' AND removed = 0 LIMIT 1"),
    group: groups.length > 0,
    family: groups.some((g) => g.kind === 'Family'),
  };
  return { answers: await getAnswers(db), seen: (Object.keys(facts) as Seen[]).filter((k) => facts[k]) };
}

/** Whether wildfire could reach this home: someone said so, or already started on the steps for it. */
export async function getFireRisk(db: SQLiteDatabase): Promise<boolean> {
  if (await getSetting(db, 'homeFire', false)) return true;
  if (Object.values((await getAnswers(db)).firesmart ?? {}).some(Boolean)) return true;
  const dangers = (await getOwners(db)).find((o) => o.mine)?.dangers;
  return Array.isArray(dangers) && dangers.includes('Wildfire');
}
/** The household's steps. Wildfire is only there for a home it could reach. */
export const homeSteps = (steps: Step[], fire: boolean) => steps.filter((s) => s.home && (fire || s.id !== 'firesmart'));
