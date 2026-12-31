// What is worth doing next, most important first. Pure, and only ever worked out on this phone.
import type { Scenario } from '../../content/scenarios.ts';
import { gaps, practiceKey, practicesFor, type GapOwner } from './gaps.ts';
import { LEVELS, levelOf, type Level, type Levels } from './levels.ts';
import { byDanger } from './plans.ts';

const DAY = 86400_000;
const YEAR = 365 * DAY;
/** How long "Not now" puts something off. */
export const LATER = 14 * DAY;
/** At home, one short practice each season. */
export const PRACTISE_EVERY = 90 * DAY;

export type Next = {
  /** What "Not now" is saved under. */
  key: string;
  icon: 'bulb' | 'flag' | 'calendar' | 'people' | 'refresh' | 'search' | 'bag-check' | 'list' | 'home' | 'business';
  /** A few words on why this is here: above the title, or under it in the short list. */
  label: string; title: string; detail: string;
  /** Missing when there is no page for it, only something to say is done. */
  href?: string; go: string;
  /** What "This is done" settles: a promised change, by its id, or the yearly look at the kit. */
  done?: { fix: string } | 'kit';
  /** The whole list this is one step of. */
  all?: { href: string; label: string };
  /** One of this person's own steps. */
  step?: boolean;
  /** Which ring it is about: the person, or a group around them. */
  level?: 'you' | Level;
};

export type NextInput = {
  now: number;
  steps: { id: string; title: string; summary: string; minutes: number; done: number; complete: boolean }[];
  /** What someone said they would change after a practice, oldest first. */
  fixes: { id: string; what: string }[];
  /** Things in the kit that run out. */
  kit: { what: string; expires: number }[];
  /** When the kit was last ticked off or looked through. 0 when not known. */
  kitAt: number;
  /** The app can read alerts for this region, but does not know where home is. */
  noHome: boolean;
  /** Where this person has a group already. */
  levels: Levels;
  /** Whether one of those groups is a neighbourhood or a community. */
  hood: boolean;
  /** Groups this person organizes. `next` is missing once setup is finished. */
  setups: { id: string; name: string; /** What kind of group, in words. */ type: string; /** Its kind as it is saved. */ kind: string; done: number; total: number; next?: { id: string; title: string; summary: string; minutes: number }; /** Put off on the group's page. */ putOff: boolean; yearly: boolean }[];
  owners: (GapOwner & { canEdit: boolean; dangers: unknown })[];
  /** Until when each thing is put off, by key. */
  later: Record<string, number>;
};

export type Nexts = {
  /** Most important first. */
  list: Next[];
  /** How many more there would be without "Not now". */
  putOff: number;
  stepsDone: number;
  levels: Levels;
  /** When a plan was last practised at home, or 0. */
  practisedAt: number;
};

const minutes = (n: number) => `About ${n} min`;

/** One never practised comes first, then the longest ago. The dangers a home named come before the rest. */
export function practiceFor(o: Pick<GapOwner, 'side' | 'practised'> & { dangers: unknown }): Scenario | undefined {
  const list = practicesFor(o.side).filter((s) => s.plan);
  const order = byDanger(list.map((s) => ({ id: s.plan!.id, s })), o.dangers).map((x) => x.s);
  const at = (s: Scenario) => o.practised[practiceKey(s.plan!.id, s.plan!.side)] ?? 0;
  return order.sort((a, b) => at(a) - at(b))[0];
}

export function whatNext(x: NextInput): Nexts {
  const out: Next[] = [];
  const off = (key: string) => (x.later[key] ?? 0) > x.now;
  for (const f of x.fixes) out.push({ key: `fix:${f.id}`, icon: 'bulb', label: 'You said you would change', title: f.what, detail: 'From your last practice or event', go: 'This is done', done: { fix: f.id } });

  // Only the first step that is not put off: the rest are one tap away in the list of steps.
  const open = x.steps.filter((s) => !s.complete);
  const step = open.find((s) => !off(`step:${s.id}`)) ?? open[0];
  if (step) out.push({ key: `step:${step.id}`, icon: 'list', label: `Your next step, about ${step.minutes} min`, title: step.title, detail: step.summary, href: `/step/${step.id}`, go: step.done ? 'Continue' : 'Start', step: true, level: 'you', all: { href: '/steps', label: `${x.steps.length - open.length} of ${x.steps.length} done. See all` } });

  if (x.noHome) out.push({ key: 'home', level: 'you', icon: 'home', label: 'Official alerts', title: 'Save your home on the map', detail: 'Then the app can say when an Evacuation Order or Alert covers it, even if you are away', href: '/new-place?type=home', go: 'Save my home' });

  const soon = x.kit.filter((k) => k.expires < x.now + 14 * DAY).sort((a, b) => a.expires - b.expires);
  if (soon.length) out.push({
    key: 'kit-dates', icon: 'calendar', label: 'Your kit', title: soon.length === 1 ? `Replace: ${soon[0].what}` : `Replace ${soon.length} things in your kit`,
    detail: soon[0].expires < x.now ? 'Past its date' : 'Runs out within two weeks', href: '/keep?kind=kit', go: 'See the dates',
  });

  const setup = (s: NextInput['setups'][number]): Next => ({
    key: `setup:${s.id}`, level: levelOf(s.kind), icon: 'people', label: `Set up ${s.name} · ${s.type}`, title: s.next!.title, detail: `${s.next!.summary}. ${minutes(s.next!.minutes)}`,
    all: { href: `/setup?group=${s.id}`, label: `${s.done} of ${s.total} done. See all` },
    href: `/setup-step?group=${s.id}&step=${s.next!.id}`, go: s.done ? 'Continue' : 'Start',
  });
  const unfinished = x.setups.filter((s) => s.next);
  // From the person outward: each ring's groups are set up before the next ring comes up. Only one missing ring is offered at a time.
  const missing = LEVELS.filter((l) => x.levels[l.id] === 'none');
  const wanted = missing.find((l) => !off(`level:${l.id}`)) ?? missing[0];
  const now = unfinished.filter((s) => !s.putOff);
  for (const l of LEVELS) {
    if (l === wanted) out.push({ key: `level:${l.id}`, level: l.id, icon: l.icon, label: l.id === 'town' ? 'Your town' : `Your ${l.name.toLowerCase()}`, title: l.title, detail: l.why, href: `/level?at=${l.id}`, go: 'Start' });
    out.push(...now.filter((s) => levelOf(s.kind) === l.id).map(setup));
    if (l.id === 'near' && x.levels.near !== 'none' && !x.hood) out.push({ key: 'hood', level: 'near', icon: 'people', label: 'Your neighbourhood', title: 'Find or start your neighbourhood group', detail: 'Neighbours can reach you first. Check on each other and share what you have', href: '/level?at=near', go: 'Start' });
  }
  out.push(...now.filter((s) => !levelOf(s.kind)).map(setup));
  for (const s of x.setups.filter((y) => y.yearly)) out.push({ key: `yearly:${s.id}`, icon: 'refresh', label: `Once a year with ${s.name}`, title: 'Do the yearly check', detail: 'Ten minutes to see that the plan is still right', href: `/yearly?group=${s.id}`, go: 'Start' });

  // A plan's gaps, unless the step or the setup that fills them is already here. Setup also has a group's first practice.
  const busy = new Set(unfinished.filter((s) => !s.putOff).map((s) => s.id));
  const owners = x.owners.filter((o) => o.canEdit);
  const found = gaps(x.owners, x.now).filter((g) => !g.talk && g.key !== 'practice' && !open.some((s) => g.href === `/step/${s.id}`));
  // Someone with no family group finishes their own list before the household plan comes up.
  for (const o of owners.filter((y) => !busy.has(y.id) && (y.id || !open.length))) {
    // One at a time for each plan, so that a new group's list does not fill the page.
    const mine = found.filter((g) => g.owner === o.id).map((g): Next => ({ key: `gap:${o.id}:${g.key}`, icon: 'search', label: `Missing from your plan: ${o.name}`, title: g.title, detail: g.detail, href: g.href, go: 'Fix this' }));
    const one = mine.find((g) => !off(g.key)) ?? mine[0];
    if (one) out.push(one);
  }

  const home = x.owners.find((o) => o.mine);
  const last = (o: GapOwner) => Math.max(0, ...Object.values(o.practised));
  for (const o of owners.filter((y) => y.mine || (y.side !== 'home' && !busy.has(y.id)))) {
    const s = practiceFor(o);
    // Setting up the app already asks someone new to practise once.
    if (!o.id && open.some((x) => x.id === 'app')) continue;
    if (!s?.plan || last(o) > x.now - (o.mine ? PRACTISE_EVERY : YEAR)) continue;
    out.push({
      key: `practice:${o.id}`, icon: 'flag', label: o.mine ? 'Practise at home' : `Practise with ${o.name}`, title: `Practise: ${s.title}`,
      detail: last(o) ? s.summary : 'Not practised yet. Trying it once shows what is missing',
      href: `/practice?plan=${s.plan.id}&side=${s.plan.side}${o.id ? `&group=${o.id}` : ''}`, go: 'Practise',
    });
  }
  const kitDone = x.steps.some((s) => s.id === 'bag' && s.complete);
  if (kitDone && x.kitAt && x.kitAt < x.now - YEAR) out.push({ key: 'kit', icon: 'bag-check', label: 'Once a year', title: 'Look through your bag', detail: 'Do the clothes still fit? Is the food still good?', href: '/step/bag', go: 'See the list', done: 'kit' });
  out.push(...unfinished.filter((s) => s.putOff).map(setup));

  const list = out.filter((n) => !off(n.key));
  return { list, putOff: out.length - list.length, stepsDone: x.steps.length - open.length, levels: x.levels, practisedAt: home ? last(home) : 0 };
}

/** What is behind "7 more things" on Home, in a few words. Alerts that could not be checked are always said. */
export function moreLine(n: { unsure: boolean; news: number; joining: number; promised: number; ideas: number }): string {
  if (n.unsure) return 'Official alerts could not be checked';
  const parts = [n.news && 'news', n.joining && 'someone to confirm', n.promised && 'something you took on', n.ideas && 'ideas'].filter(Boolean) as string[];
  const line = parts.length > 1 ? `${parts.slice(0, -1).join(', ')} and ${parts.at(-1)}` : parts[0] ?? 'official alerts';
  return line[0].toUpperCase() + line.slice(1);
}
