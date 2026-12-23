// What a plan shows for one home or one group. Pure, so it can be tested, and the same on every phone.
import type { Fit, Job, Part, Side } from '../../content/plans.ts';

/** Which half of a plan a group uses. The other kinds of group have no starter plans yet. */
export const sideOf = (kind: string): 'home' | 'hood' | null => (kind === 'Family' ? 'home' : kind === 'Neighbourhood' ? 'hood' : null);

export type Whose = { /** Empty for this phone's own home. */ id: string; name: string; side: 'home' | 'hood'; /** Uses the household plan saved on this phone. */ mine: boolean };
type G = { id: string; name: string; kind: string; state: string; household: number };

/**
 * Everyone this person can have a plan with, their home first. Someone with no family group still
 * gets a plan for home. The household plan belongs to the family that shares it, or to the only family there is.
 */
export function whose(groups: G[]): Whose[] {
  const here = groups.filter((g) => (g.state === 'active' || g.state === 'local') && sideOf(g.kind));
  const families = here.filter((g) => sideOf(g.kind) === 'home');
  const shared = here.some((g) => g.household);
  const all = here.map((g): Whose => ({ id: g.id, name: g.name, side: sideOf(g.kind)!, mine: sideOf(g.kind) === 'home' && (shared ? !!g.household : families.length === 1) }));
  const homes = all.filter((w) => w.side === 'home').sort((a, b) => Number(b.mine) - Number(a.mine));
  const own: Whose[] = homes.some((w) => w.mine) ? [] : [{ id: '', name: 'My home', side: 'home', mine: true }];
  return [...own, ...homes, ...all.filter((w) => w.side === 'hood')];
}

type Said = Record<string, unknown>;
const NEEDS: Partial<Record<Fit, string>> = { children: 'Young children', help: 'Mobility', medicine: 'Daily medication', power: 'Powered medical equipment' };
/**
 * What a home said about itself. Missing means it has not said, so nothing is hidden.
 * `has` is what a family group answered when it was set up. It can only add: one "yes" anywhere counts.
 */
export function fits(household?: Said, has?: unknown): Partial<Record<Fit, boolean>> {
  const out: Partial<Record<Fit, boolean>> = {};
  const list = (v: unknown) => (Array.isArray(v) && v.length ? (v as string[]) : null);
  const needs = list(household?.needs);
  if (needs) for (const [k, label] of Object.entries(NEEDS)) out[k as Fit] = needs.includes(label);
  const pets = list(household?.pets);
  if (pets) {
    out.pets = pets.some((p) => p !== 'None' && p !== 'Livestock');
    out.livestock = pets.includes('Livestock');
  }
  const group = list(has);
  if (group?.includes('Children')) out.children = true;
  // A family that says "pets" may mean a horse.
  if (group?.includes('Pets') && !out.livestock) out.pets = true;
  if (group?.includes('Someone who needs extra help')) out.help = true;
  return out;
}
export const jobsFor = (part: Part, fit: Partial<Record<Fit, boolean>>): Job[] => part.jobs.filter((j) => !j.only || fit[j.only] !== false);
export const sidesFor = (sides: Side[], side: 'home' | 'hood') => sides.filter((s) => side === 'home' || !s.homeOnly);

export type Place = { type?: string; what: string };
export type Basic = { key: string; title: string; value: string; href: string };
/** What every plan of a group uses, from what is already saved. An empty value is still to fill in. */
export function basics(w: Whose, x: { answers: Record<string, Said>; places: Place[]; rows: Record<string, { v?: unknown }> }): Basic[] {
  const said = (step: string, key: string) => (w.mine ? String(x.answers[step]?.[key] ?? '').trim() : '');
  const named = (type: string) => x.places.filter((p) => p.type === type).map((p) => p.what);
  const places = w.id ? `/places?group=${w.id}` : '/places';
  const meets = named('meet');
  if (w.side === 'hood') {
    return [
      { key: 'meet', title: 'Where we meet', value: meets.join(', '), href: places },
      { key: 'ways', title: 'Ways out', value: named('route').join(', '), href: places },
      { key: 'area', title: 'Homes or streets included', value: String(x.rows['map.area']?.v ?? '').trim(), href: `/setup-step?group=${w.id}&step=map` },
    ];
  }
  const near = said('plan', 'meet');
  const far = said('plan', 'meetFar');
  const ways = [said('routes', 'main'), said('routes', 'second')].filter(Boolean);
  const plan = w.mine ? '/step/plan' : places;
  return [
    { key: 'meet', title: 'Where we meet', value: near || (far ? '' : meets.join(', ')), href: plan },
    ...(w.mine ? [
      { key: 'far', title: 'If we cannot stay near home', value: far, href: '/step/plan' },
      { key: 'contact', title: 'Who we all call or text', value: said('plan', 'contact'), href: '/step/plan' },
    ] : []),
    { key: 'ways', title: 'Ways out', value: (ways.length ? ways : named('route')).join(', or '), href: w.mine ? '/step/routes' : places },
    ...(w.mine ? [{ key: 'pickup', title: 'Who picks up the kids or pets', value: said('plan', 'pickup'), href: '/step/plan' }] : []),
  ];
}
