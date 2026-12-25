// Reads what the plans need from this phone.
import type { SQLiteDatabase } from 'expo-sqlite';
import { partOf, roleOf, type Moment, type PlanScenario, type Side } from '../content/plans';
import { getAnswers, getGroups, getPlaces, getShared, getWork, useQuery } from '../db';
import { ALL, basics, fits, fitWith, ourJobs, ourRoles, readChange, rolesAt, whose, type Basic, type Change, type Changes, type OurRole, type Whose } from './core/plans.ts';
import { practisedAt } from './core/gaps.ts';

export type Owner = Whose & {
  basics: Basic[]; fit: ReturnType<typeof fits>;
  /** What was answered somewhere else in the app, such as in the household step. */
  said: ReturnType<typeof fits>;
  /** By plan, then by what changed. */
  changes: Record<string, Changes>;
  /** When each plan was last changed here. A plan that is not in it is still the starter plan. */
  changedAt: Record<string, number>;
  /** When each side of a plan was last practised, by practiceKey(). */
  practised: Record<string, number>;
  dangers: unknown;
  canEdit: boolean;
  /** Plans changed on this phone before there was a family group to share them with. */
  waiting: string[];
};

type Saved = { group_id: string; plan: string; key: string; data: string; at: number };
export async function getOwners(db: SQLiteDatabase): Promise<Owner[]> {
  const [groups, answers] = [await getGroups(db), await getAnswers(db)];
  const saved = (await db.getAllAsync<Saved>('SELECT * FROM plans')).map((r) => ({ ...r, change: readChange(JSON.parse(r.data)) })).filter((r) => Object.keys(r.change).length);
  const drills = [
    ...(await db.getAllAsync<{ group: string | null; scenario: string; at: number }>('SELECT group_id AS "group", scenario, ended_at AS at FROM drills WHERE ended_at IS NOT NULL')),
    // Run by an organizer, on everyone's phones.
    ...(await getShared(db, 'drill')).filter((i) => i.data.ended).map((i) => ({ group: i.group_id, scenario: i.data.scenario ?? '', at: i.data.started ?? NaN, moment: i.data.moment ?? 0 })),
  ];
  const now = Date.now();
  const out: Owner[] = [];
  for (const w of whose(groups)) {
    const rows = w.id ? (await getWork(db, w.id)).rows : {};
    const places = (await getPlaces(db, w.id)).map((p) => ({ type: p.data.type, what: p.data.what, far: p.data.far }));
    const said = fits(w.mine ? answers.household : undefined, rows['about.has']?.v);
    const g = groups.find((x) => x.id === w.id);
    const changes: Owner['changes'] = {};
    const changedAt: Owner['changedAt'] = {};
    for (const r of saved.filter((x) => x.group_id === w.id)) {
      (changes[r.plan] ??= {})[r.key] = r.change;
      changedAt[r.plan] = Math.max(changedAt[r.plan] ?? 0, r.at);
    }
    out.push({
      ...w, basics: basics(w, { answers, places, rows }), said, fit: fitWith(said, changes[ALL] ?? {}), changes, changedAt, practised: practisedAt(w, drills, now),
      dangers: rows['risks.dangers']?.v ?? rows['dangers.main']?.v,
      canEdit: !g || w.side === 'home' || g.state === 'local' || g.role === 'organizer',
      waiting: w.mine && w.id ? [...new Set(saved.filter((x) => !x.group_id).map((x) => x.plan))] : [],
    });
  }
  return out;
}
/** Null until it has been read. */
export const useOwners = () => useQuery<Owner[] | null>(getOwners, null);

/** One side of a plan as this home or group has it. */
export function ourSide(plan: PlanScenario, side: Side, o: Owner) {
  const changes = o.changes[plan.id] ?? {};
  const roles = side.moments.some((m) => partOf(m, o.side).roles) ? ourRoles(side, roleOf, changes, o.fit, o.side) : { shown: [], hidden: [] as OurRole[] };
  return {
    roles,
    jobs: (m: Moment) => ourJobs(m.id, partOf(m, o.side), changes, o.fit),
    rolesAt: (m: Moment) => rolesAt(m, roles.shown, o.side),
  };
}
export type { Change };
