// Where a group is with its guided setup and its to-do list. Pure functions,
// so every phone works out the same answer from what it holds.
import type { SetupStep, SetupTask } from '../../content/setup.ts';

/** What is saved for one task. `who` and `by` are account ids. */
export type SetupData = {
  v?: unknown; by?: string; /** When `v` was last changed. */ on?: number;
  who?: string | null; due?: number | null; /** "Not for us". */ skip?: boolean;
};
export type SetupRows = Record<string, SetupData>;
/** A member's answer to a task. An empty owner is this person. */
export type TaskReply = { to: string; owner: string; at: number; done?: boolean };
/** What the app can see for itself. */
export type Facts = {
  members: number; organizers: number; meetings: number; met: number; meetingPlaces: number; places: number; skills: number; dated: number; /** Practices finished in the last year. */ drills: number;
  offers: number; /** Buddies matched. */ matches: number; /** Times everyone was asked to check in, in the last year. */ asked: number;
};
export type Probe = (f: Facts) => boolean;

export const YEAR = 365 * 86400_000;
/** How a reply names a setup task. Tasks people add themselves have their own id. */
export const setupRef = (step: string, task: string) => `setup:${step}.${task}`;
export const filled = (v: unknown) => (Array.isArray(v) ? v.length > 0 : v !== undefined && v !== null && v !== '' && v !== false);

/** The answer to "What is this group for?" in a city's setup. */
export const PURPOSE_KEY = 'lead.purpose';
/** What the group is for, in its own words. Until someone writes that in setup, it is what the group started with. */
export const purposeOf = (g: { purpose: string }, rows: SetupRows): string => String(rows[PURPOSE_KEY]?.v ?? '').trim() || g.purpose;

export type TaskState = {
  done: boolean; skipped: boolean;
  /** Done because the app can see it, so there is nothing to untick. */ auto: boolean;
  /** Was done, but over a year ago. */ stale: boolean;
  by?: string; who?: string; due?: number;
  /** Members who said they will do it. */ offers: string[];
};
type Kept = { auto?: Probe; yearly?: boolean };

export function taskState(d: SetupData, ref: string, replies: TaskReply[], now: number, task: Kept = {}, facts?: Facts): TaskState {
  const mine = replies.filter((r) => r.to === ref);
  // A member's "done" counts until an organizer unticks the task after it.
  const said = mine.filter((r) => r.done && r.at > (filled(d.v) ? 0 : d.on ?? 0)).sort((a, b) => b.at - a.at)[0];
  const auto = !!task.auto && !!facts && task.auto(facts);
  const at = Math.max(filled(d.v) ? d.on ?? 0 : 0, said?.at ?? 0);
  const old = !!task.yearly && at < now - YEAR;
  const claimed = filled(d.v) || !!said;
  return {
    auto, skipped: !!d.skip, done: auto || (claimed && !old), stale: claimed && old && !auto,
    by: claimed ? (filled(d.v) ? d.by : said!.owner) : undefined,
    who: d.who || undefined, due: d.due || undefined,
    offers: mine.filter((r) => !r.done).map((r) => r.owner),
  };
}

/**
 * The tasks that fit this group, going by what it said about itself. A group that was never asked
 * sees them all, unless the question is waiting in the same step.
 */
export function fitting(step: SetupStep, rows: SetupRows): SetupTask[] {
  return step.tasks.filter(({ only }) => {
    if (!only) return true;
    const said = rows[only.of]?.v;
    if (Array.isArray(said)) return said.some((x) => only.is.includes(x));
    return !step.tasks.some((t) => `${step.id}.${t.key}` === only.of);
  });
}

export function stepProgress(step: SetupStep, rows: SetupRows, facts: Facts, replies: TaskReply[], now: number) {
  const states = fitting(step, rows).map((t) => taskState(rows[`${step.id}.${t.key}`] ?? {}, setupRef(step.id, t.key), replies, now, t, facts));
  const done = states.filter((s) => s.done || s.skipped).length;
  return { done, total: states.length, complete: done === states.length, stale: states.some((s) => s.stale) };
}

/** What someone ticked before setup belonged to a group: the tasks to tick, and what they had written that needs a place of its own. */
export function fromOldSteps(answers: Record<string, Record<string, unknown>>): { rows: Record<string, unknown>; tasks: string[] } {
  const rows: Record<string, unknown> = {};
  for (const [from, to] of Object.entries(OLD)) {
    const [step, key] = from.split('.');
    const v = answers[step]?.[key];
    if (filled(v)) rows[to] = v;
  }
  if (['medical', 'tools', 'radio', 'space', 'vehicles'].every((k) => filled(answers['org-skills']?.[k]))) rows['skills.list'] = true;
  const text = (step: string, key: string) => String(answers[step]?.[key] ?? '').trim().slice(0, 100);
  const tasks: string[] = [];
  if (text('org-team', 'names') && !rows['team.ask']) tasks.push(`Ask to organize with us: ${text('org-team', 'names')}`);
  if (text('org-meet', 'when')) tasks.push(`Add our get-together to Meetings: ${text('org-meet', 'when')}`);
  if (text('org-tree', 'muster')) tasks.push(`Put our meeting point in Places: ${text('org-tree', 'muster')}`);
  return { rows, tasks };
}
const OLD: Record<string, string> = {
  'org-team.asked': 'team.ask', 'org-map.area': 'map.area', 'org-map.homes': 'map.homes', 'org-map.vulnerable': 'map.help',
  'org-meet.invite': 'meet.invite', 'org-meet.signup': 'meet.join', 'org-tree.pairs': 'tree.pairs', 'org-tree.nophone': 'tree.buddy',
  'org-pantry.where': 'pantry.where', 'org-pantry.keys': 'pantry.keys', 'org-pantry.water': 'pantry.water', 'org-pantry.food': 'pantry.food', 'org-pantry.rotate': 'pantry.dates',
  'org-practice.drill': 'practice.airplane', 'org-practice.scenario': 'practice.talk', 'org-practice.review': 'practice.review',
};

/** What a family's organizer already did in their own preparation, so nobody is asked twice. Only ticks: what they wrote stays theirs. */
export function fromOwnPlan(answers: Record<string, Record<string, unknown>>): string[] {
  const has = (step: string, key: string) => filled(answers[step]?.[key]);
  return [
    has('warnings', 'regional') && 'dangers.signup', has('routes', 'main') && has('routes', 'second') && 'where.out', has('plan', 'contact') && 'reach.contact',
  ].filter((x): x is string => !!x);
}
/** Who is at home, as far as they said. */
export function atHome(household: Record<string, unknown> = {}): string[] {
  const list = (k: string) => (Array.isArray(household[k]) ? (household[k] as string[]).filter((x) => x !== 'None') : []);
  const needs = list('needs');
  return [needs.includes('Young children') && 'Children', list('pets').length > 0 && 'Pets', needs.some((n) => n !== 'Young children') && 'Someone who needs extra help'].filter((x): x is string => !!x);
}
