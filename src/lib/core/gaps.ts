// "Check my plans" and what a practice shows. Pure, and only ever run on this phone: what it finds is never sent.
import { SCENARIOS, type Scenario } from '../../content/scenarios.ts';
import { PLANS, partOf, planOf, roleOf, type Fit, type Moment, type Side, type Who } from '../../content/plans.ts';
import { ourRoles, sidesFor, type Basic, type Changes, type Whose } from './plans.ts';

/** What a practice tries out: one side of one plan. */
export const practiceKey = (plan: string, side: string) => `${plan}.${side}`;
export const practicesOf = (plan: string, side: string | undefined, who: Who) => practicesFor(who).filter((s) => s.plan?.id === plan && (!side || s.plan.side === side));

/** The part of the plan a practice is at. A step that names no moment stays in the last one. */
export function practiceAt(s: Scenario, n: number): { side: Side; moment: Moment } | null {
  const side = planOf(s.plan?.id ?? '')?.sides.find((x) => x.id === s.plan!.side);
  const at = s.moments.slice(0, n + 1).findLast((m) => m.at)?.at;
  const moment = side?.moments.find((m) => m.id === at);
  return side && moment ? { side, moment } : null;
}

/** The practices that make sense for one kind of group: it has something to do at every moment. One with no plan fits everyone. */
export const practicesFor = (who: Who) => SCENARIOS.filter((s) => s.moments.every((_m, i) => { const at = practiceAt(s, i); return !at || partOf(at.moment, who).jobs.length > 0; }));

type Drill = { group: string | null; scenario: string; at: number; /** Missing when it was finished on this phone. */ moment?: number };
/** When each side of each plan was last practised to the end, by one home or group. A practice with no group was at home. */
export function practisedAt(w: Pick<Whose, 'id' | 'mine'>, drills: Drill[], now: number): Record<string, number> {
  const out: Record<string, number> = {};
  for (const d of drills) {
    const s = SCENARIOS.find((x) => x.id === d.scenario);
    if (!s?.plan || !(d.at <= now + 300_000) || (d.group ? d.group !== w.id : !w.mine)) continue;
    // One that was replaced by another halfway does not count.
    if (d.moment !== undefined && d.moment < s.moments.length - 1) continue;
    const key = practiceKey(s.plan.id, s.plan.side);
    out[key] = Math.max(out[key] ?? 0, d.at);
  }
  return out;
}

/** What nobody ticked in a practice. Says nothing when nothing was ticked: then the list was not used. */
export function leftOver<T extends { key: string }>(seen: T[], ticked: (key: string) => boolean): T[] {
  const all = seen.filter((x, i) => seen.findIndex((y) => y.key === x.key) === i);
  return all.some((x) => ticked(x.key)) ? all.filter((x) => !ticked(x.key)) : [];
}

export type GapOwner = Whose & { basics: Basic[]; fit: Partial<Record<Fit, boolean>>; changes: Record<string, Changes>; practised: Record<string, number> };
/** `talk` is for what the app cannot see, so it can only ask. */
export type Gap = { key: string; owner: string; title: string; detail: string; href: string; talk?: boolean };

const YEAR = 365 * 86400_000;
/** One name, as far as anyone can tell from the words. */
export const oneName = (v: string) => !!v.trim() && !/[,;/&+\n]|\b(and|or|then|else|et|ou|puis)\b/i.test(v);
const plain = (v: string) => v.toLowerCase().replace(/^\s*(the|at|le|la)\s+/, '').replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
/** Said slightly differently is still the same place. */
const samePlace = (a: string, b: string) => [a, ...a.split(',')].some((x) => [b, ...b.split(',')].some((y) => !!plain(x) && plain(x) === plain(y)));

export function gaps(owners: GapOwner[], now: number): Gap[] {
  const out: Gap[] = [];
  for (const o of owners) {
    const add = (key: string, title: string, detail: string, href: string, talk?: boolean) => out.push({ key, owner: o.id, title, detail, href, talk });
    const basic = (key: string) => o.basics.find((b) => b.key === key);
    const missing = (key: string, title: string, detail: string) => {
      const b = basic(key);
      if (b && !b.value) add(key, title, detail, b.href);
    };
    if (o.side === 'home') {
      missing('meet', 'No meeting place near home', 'Pick a spot just outside, such as the mailboxes.');
      missing('far', 'No meeting place farther away', 'For when you cannot stay near home, such as a relative’s house.');
      missing('contact', 'Nobody to call or text', 'Pick someone far away. Their phone may work when local lines are busy.');
      missing('ways', 'No way out written down', 'Write down the main road, and a second way.');
      const ways = basic('ways');
      if (ways?.value && ways.count === 1) add('ways', 'Only one way out', 'If that road is closed, which way would you go?', ways.href);
      const pickup = basic('pickup');
      const who = o.fit.children ? 'the children' : 'the pets';
      if (pickup && (o.fit.children || o.fit.pets)) {
        if (!pickup.value) add('pickup', `Nobody to pick up ${who}`, 'Name two people, in case one is away.', pickup.href);
        else if (oneName(pickup.value)) add('pickup', `Only one name to pick up ${who}`, 'Add a second person, in case the first is away.', pickup.href);
      }
      if (o.fit.help) add('help', 'Someone needs more time to leave', 'Have two people said yes to helping, in case one is away?', '/people', true);
    } else {
      if (o.side === 'kin') missing('wait', 'No agreed time to wait', 'How long is it quiet before someone checks? Agree on it now.');
      else missing('meet', { hood: 'No meeting place', area: 'No gathering place', work: 'No meeting point outside', civic: '' }[o.side], 'Without one, nobody can count who is there.');
      missing('centres', 'No places saved', 'Where can people go to get warm, cool or fed? Save the ones you know.');
      missing('elsewhere', 'Nowhere else to work', 'If the building is closed, where would the most important work go?');
      missing('board', 'No notice board', 'With no internet, where do people read the news?');
      missing('area', 'No homes or streets listed', 'Door knockers need to know which homes to go to.');
      missing('ways', 'No way out written down', 'Save the main road, and a second way if there is one.');
      const ways = basic('ways');
      if (ways?.value && ways.count === 1) add('ways', 'Only one way out', 'Is there a second way, even on foot? If not, plan to leave early.', ways.href);
      const lost: string[] = [];
      const gear = new Map<string, string>();
      for (const p of PLANS) for (const side of sidesFor(p.sides, o.side)) {
        const { shown, hidden } = ourRoles(side, roleOf, o.changes[p.id] ?? {}, o.fit, o.side);
        if (hidden.some((r) => r.key === 'lead') && !lost.includes(p.id)) lost.push(p.id);
        for (const r of shown) if (r.gear) gear.set(r.title, p.id);
      }
      for (const id of lost) add(`lead.${id}`, `Nobody leads: ${planOf(id)!.title}`, 'The Lead role was left out. Put it back, or agree who shares out the roles.', `/change-plan?id=${id}&group=${o.id}`);
      if (gear.size) add('gear', `Equipment for: ${[...gear.keys()].join(', ')}`, 'Is there a spare? Do two people know where it is kept, and how to use it?', `/plan/${[...gear.values()][0]}?group=${o.id}`, true);
    }
    const last = Math.max(0, ...Object.values(o.practised));
    if (last < now - YEAR) add('practice', last ? 'Not practised for over a year' : 'No plan practised yet', 'Try one. Twenty minutes is enough.', o.id ? `/practice?group=${o.id}` : '/practice');
  }
  // Only the household on this phone: another family's place says nothing about where this person goes.
  const home = owners.find((o) => o.mine);
  const near = home?.basics.find((b) => b.key === 'meet')?.value;
  for (const h of owners.filter((o) => o.side === 'hood')) {
    const at = h.basics.find((b) => b.key === 'meet')?.value;
    if (home && near && at && !samePlace(near, at)) out.push({
      key: `places.${h.id}`, owner: home.id, talk: true, title: 'Two different meeting places', href: '/step/plan',
      detail: `Your family: ${near}. ${h.name}: ${at}. That can work. For a fire close by, go to ${h.name}’s first if the way is safe, so everyone is counted.`,
    });
  }
  return out;
}
