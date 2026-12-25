// Who a place matters to, and what their plans do there. Pure, and only ever run on this phone.
import { distance, valid, type Point } from './geo.ts';
import { everyday } from './places.ts';
import type { Basic, OurJob, OurRole, Whose } from './plans.ts';

export type Spot = Partial<Point> & { id: string; group_id: string; /** The group's name. Missing for this person's own. */ group?: string; type?: string; what: string };
export type Use = {
  /** Empty for this phone's own home, or for this person when a family group has the plan for home. */ id: string; name: string;
  /** The kinds in PlaceInfo, and "far" for where a home meets if it cannot stay near. */ types: string[];
  /** What they saved it as. `types` also has what their plans use it for. */ saved: string[];
  /** Which of the basics of a home's plans name it. */ titles: string[];
  /** Their own name for it, where it is a different one. */ called?: string;
};

const plain = (v: string) => v.toLowerCase().replace(/^\s*(the|at|le|la)\s+/, '').replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
/**
 * Whether someone's words name a place. A name of one word has to be written the same way, so that
 * "park the car" does not name a place called Park.
 */
export function names(text: string, what: string): boolean {
  const name = plain(what);
  if (!name) return false;
  if (name.includes(' ')) return ` ${plain(text)} `.includes(` ${name} `);
  const words = (v: string) => v.split(/[^\p{L}\p{N}]+/u);
  return text.split(',').some((part) => plain(part) === name) || words(text).includes(words(what.trim()).at(-1)!);
}
/**
 * Two groups can each save the same building. They tap different corners of it, or drop the pin by hand.
 * Someone's home beside the meeting place is not the meeting place either.
 * A danger beside a meeting place is not the meeting place, so there the names have to agree.
 */
export function sameSpot(a: Spot, b: Spot): boolean {
  if (!valid(a) || !valid(b) || everyday(a.type) || everyday(b.type)) return false;
  const far = distance(a, b);
  return far < 300 && plain(a.what) === plain(b.what) || (far < 50 && (a.type === 'hazard') === (b.type === 'hazard'));
}

const BASIC: Record<string, string> = { meet: 'meet', far: 'far', ways: 'route' };
/** Everyone on this phone who uses a place. Whoever saved it comes first. Two places of one group are two places. */
export function usedBy(place: Spot, all: Spot[], owners: (Pick<Whose, 'id' | 'name'> & { basics: Basic[] })[]): Use[] {
  const out = new Map<string, Use>();
  const entry = (id: string, name: string) => out.get(id) ?? out.set(id, { id, name, types: [], saved: [], titles: [] }).get(id)!;
  const add = (list: string[], x: string) => { if (!list.includes(x)) list.push(x); };
  for (const p of [place, ...all.filter((x) => x.group_id !== place.group_id && sameSpot(x, place))]) {
    const name = p.group ?? owners.find((o) => o.id === p.group_id)?.name ?? 'You';
    const u = entry(p.group_id, name);
    add(u.types, p.type ?? '');
    add(u.saved, p.type ?? '');
    if (p.id !== place.id && plain(p.what) !== plain(place.what)) u.called ??= p.what;
  }
  for (const o of owners) for (const b of o.basics) {
    if (!BASIC[b.key] || !names(b.value, place.what)) continue;
    // A group's basics are its places, by name. Another place far away can have the same name.
    if (all.some((x) => x.group_id === o.id && plain(x.what) === plain(place.what) && !sameSpot(x, place) && x.id !== place.id)) continue;
    const u = entry(o.id, o.name);
    add(u.types, BASIC[b.key]);
    add(u.titles, b.title);
  }
  return [...out.values()];
}

/** A home's plan sends people to its neighbourhood's meeting place, not to its own. */
const NEXT_DOOR = /your neighbourhood has a meeting place/i;
/** What kind of place a job or a step is about, in the words of the starter plans. */
const ABOUT: [string, RegExp][] = [
  ['meet', /\b(meeting|gathering) (place|point|spot)\b|\bwhere you will meet\b|\bmeet at the same time and place\b/i],
  ['far', /\bwhere you (will meet|would go)\b/i],
  ['route', /\bwhich way you will go\b/i],
  ['shelter', /\b(where you would go|a cooler place to go|stay somewhere cooler)\b/i],
];
export const about = (text: string) => ABOUT.flatMap(([type, words]) => (words.test(text) ? [type] : []));

export type PlanPart = { plan: string; moment: string; jobs: Pick<OurJob, 'text' | 'ours'>[]; roles: Pick<OurRole, 'title' | 'steps' | 'gear' | 'ours'>[] };
export type PlanUse = { plan: string; moment: string; jobs: string[]; roles: string[] };
/** Where the plans of one home or group use a place. */
export function inPlans(place: Pick<Spot, 'what'>, who: Pick<Whose, 'id' | 'side'>, uses: Use[], hoods: string[], parts: PlanPart[]): PlanUse[] {
  const types = uses.find((u) => u.id === who.id)?.types ?? [];
  const nextDoor = uses.some((u) => hoods.includes(u.id) && u.types.includes('meet'));
  const here = (text: string, ours: boolean) => (ours && names(text, place.what))
    || (who.side === 'home' && NEXT_DOOR.test(text) ? nextDoor : about(text).some((t) => types.includes(t)));
  return parts.map((p) => ({
    plan: p.plan, moment: p.moment,
    jobs: p.jobs.filter((j) => here(j.text, !!j.ours)).map((j) => j.text),
    roles: p.roles.filter((r) => [...r.steps, r.gear ?? ''].some((s) => here(s, !!r.ours))).map((r) => r.title),
  })).filter((p) => p.jobs.length || p.roles.length);
}
