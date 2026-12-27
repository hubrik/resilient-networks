// What a plan shows for one home or one group. Pure, so it can be tested, and the same on every phone.
import { partOf, type Fit, type Job, type Part, type Role, type Side, type Who } from '../../content/plans.ts';
import { meetsOf } from './goto.ts';

const KIND: Record<string, Who> = { Family: 'home', Neighbourhood: 'hood', 'Extended family': 'kin', Friends: 'kin', Community: 'area', Organization: 'work', 'City or region': 'civic' };
/** Which part of a plan a group uses. A kind this version does not know has none. */
export const sideOf = (kind: string): Who | null => (Object.hasOwn(KIND, kind) ? KIND[kind] : null);

export type Whose = { /** Empty for this phone's own home. */ id: string; name: string; /** What kind of group. This phone's own home has none. */ type?: string; side: Who; /** Uses the household plan saved on this phone. */ mine: boolean };
type G = { id: string; name: string; kind: string; type?: string; state: string; household: number };

/**
 * Everyone this person can have a plan with, their home first. Someone with no family group still
 * gets a plan for home. The household plan belongs to the family that shares it, or to the only family there is.
 */
export function whose(groups: G[]): Whose[] {
  const here = groups.filter((g) => (g.state === 'active' || g.state === 'local') && sideOf(g.kind));
  const families = here.filter((g) => sideOf(g.kind) === 'home');
  const shared = here.some((g) => g.household);
  const all = here.map((g): Whose => ({ id: g.id, name: g.name, type: g.type ?? g.kind, side: sideOf(g.kind)!, mine: sideOf(g.kind) === 'home' && (shared ? !!g.household : families.length === 1) }));
  const homes = all.filter((w) => w.side === 'home').sort((a, b) => Number(b.mine) - Number(a.mine));
  const own: Whose[] = homes.some((w) => w.mine) ? [] : [{ id: '', name: 'My home', side: 'home', mine: true }];
  // The people closest by come first.
  return [...own, ...homes, ...(['hood', 'kin', 'area', 'work', 'civic'] as const).flatMap((x) => all.filter((w) => w.side === x))];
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
/** What a plan holds for one kind of group: only the moments it has something to do in. */
export const sidesFor = (sides: Side[], who: Who): Side[] => sides.map((s) => ({ ...s, moments: s.moments.filter((m) => partOf(m, who).jobs.length) })).filter((s) => s.moments.length);

export type Place = { type?: string; what: string; far?: boolean };
export type Basic = { key: string; title: string; value: string; href: string; /** How many are saved, where one may not be enough. */ count?: number };
/** What every plan of a group uses, from what is already saved. An empty value is still to fill in. */
export function basics(w: Whose, x: { answers: Record<string, Said>; places: Place[]; rows: Record<string, { v?: unknown }> }): Basic[] {
  const said = (step: string, key: string) => (w.mine ? String(x.answers[step]?.[key] ?? '').trim() : '');
  const named = (type: string) => x.places.filter((p) => p.type === type).map((p) => p.what);
  const places = w.id ? `/places?group=${w.id}` : '/places';
  const meets = named('meet');
  const row = (key: string) => String(x.rows[key]?.v ?? '').trim();
  const meet = (title: string): Basic => ({ key: 'meet', title, value: meets.join(', '), href: places });
  const step = (id: string) => `/setup-step?group=${w.id}&step=${id}`;
  // Relatives and friends answer "how long do we wait?" in different steps of their setup.
  if (w.side === 'kin') return [{ key: 'wait', title: 'How long we wait before worrying', value: row('checkin.wait') || row('agree.wait'), href: `/setup?group=${w.id}` }, meet('Where we could meet')];
  if (w.side === 'area') return [meet('Gathering place'), { key: 'board', title: 'Notice board', value: row('news.board'), href: step('news') }];
  if (w.side === 'work') return [meet('Meeting point outside'), { key: 'elsewhere', title: 'Where else we could work', value: row('elsewhere.place'), href: step('elsewhere') }];
  if (w.side === 'civic') return [{ key: 'centres', title: 'Places people can go', value: [...meets, ...named('shelter')].join(', '), href: places }];
  if (w.side === 'hood') {
    return [
      { key: 'meet', title: 'Where we meet', value: meets.join(', '), href: places },
      { key: 'ways', title: 'Ways out', value: named('route').join(', '), href: places, count: named('route').length },
      { key: 'area', title: 'Homes or streets included', value: String(x.rows['map.area']?.v ?? '').trim(), href: `/setup-step?group=${w.id}&step=map` },
    ];
  }
  const home = meetsOf({ meet: said('plan', 'meet'), meetFar: said('plan', 'meetFar') }, x.places);
  const ways = [said('routes', 'main'), said('routes', 'second')].filter(Boolean);
  const plan = w.mine ? '/step/plan' : places;
  return [
    { key: 'meet', title: 'Where we meet', value: home.near.join(', '), href: plan },
    ...(w.mine ? [
      { key: 'far', title: 'If we cannot stay near home', value: home.far.join(', '), href: '/step/plan' },
      { key: 'contact', title: 'Who we all call or text', value: said('plan', 'contact'), href: '/step/plan' },
    ] : []),
    { key: 'ways', title: 'Ways out', value: (ways.length ? ways : named('route')).join(', or '), href: w.mine ? '/step/routes' : places, count: ways.length || named('route').length },
    ...(w.mine ? [{ key: 'pickup', title: 'Who picks up the kids or pets', value: said('plan', 'pickup'), href: '/step/plan' }] : []),
  ];
}

// ---------------------------------------------------------------- making a plan your own
/** The names of a plan and of what changed in it, as they are saved and sent: "wildfire", "alert.papers", "role.scribe", "fit.pets". */
export const PLAN_KEY = /^[a-z]{1,20}(\.[a-z]{1,20}){0,2}$/;
/** The most one change can hold, as JSON. Room for a long role card, copied word for word. */
export const PLAN_MAX = 6000;
/** In a family anyone may change the plan. Anywhere else only organizers can. Every phone checks it. */
export const anyonePlans = (kind: string) => kind === 'Family';
/** Answers that count for every plan of a home or group. */
export const ALL = 'all';

/** What was changed about one job, role or answer. What is missing is as the starter plan has it. */
export type Change = {
  /** The answer to "what is different for you?". */
  v?: boolean;
  off?: boolean; rank?: number; text?: string;
  /** For roles. `gear` is what it uses and where that is kept; `at` is the moments an added role is for. */
  title?: string; about?: string; steps?: string[]; gear?: string; at?: string[];
};
export type Changes = Record<string, Change>;

/** Only what this version understands: it may come from someone else's phone. */
export function readChange(d: unknown): Change {
  const x = (d ?? {}) as Record<string, unknown>;
  const text = (v: unknown, max: number) => (typeof v === 'string' && v.trim() ? v.trim().slice(0, max) : undefined);
  const list = (v: unknown, n: number, max: number) => (Array.isArray(v) ? v.flatMap((s) => text(s, max) ?? []).slice(0, n) : []);
  const steps = list(x.steps, 25, 1000);
  const at = list(x.at, 10, 20);
  const out: Change = {
    v: typeof x.v === 'boolean' ? x.v : undefined, off: x.off === true || undefined, rank: Number.isFinite(x.rank) ? (x.rank as number) : undefined,
    text: text(x.text, 300), title: text(x.title, 80), about: text(x.about, 300), gear: text(x.gear, 500), steps: steps.length ? steps : undefined, at: at.length ? at : undefined,
  };
  return Object.fromEntries(Object.entries(out).filter(([, v]) => v !== undefined));
}

type Mark = {
  rank: number;
  /** Someone here wrote these words. */
  ours?: 'added' | 'changed';
};
export type OurJob = Job & Mark;
export type OurRole = Role & Mark & { gear?: string; at?: string[] };
type Split<T> = { shown: T[]; /** Taken out here, and can be put back. */ hidden: T[] };

const split = <T extends Mark & { key: string }>(all: T[], off: (x: T) => boolean): Split<T> => {
  const sorted = [...all].sort((a, b) => a.rank - b.rank || (a.key < b.key ? -1 : 1));
  return { shown: sorted.filter((x) => !off(x)), hidden: sorted.filter(off) };
};
/** The last part of a key under a prefix, for what people added themselves. */
const under = (changes: Changes, prefix: string) => Object.entries(changes).flatMap(([k, c]) => (k.startsWith(`${prefix}.`) ? [[k.slice(prefix.length + 1), c] as const] : []));

type Fits = Partial<Record<Fit, boolean>>;
/** What applies to a home or group. A "yes" anywhere counts, so an old "no" never hides something they said they have. */
export function fitWith(said: Fits, all: Changes): Fits {
  const out = { ...said };
  for (const [k, c] of under(all, 'fit')) if (c.v !== undefined && !out[k as Fit]) out[k as Fit] = c.v;
  return out;
}

/** The jobs of one moment, as this home or group has them. */
export function ourJobs(moment: string, part: Part, changes: Changes, fit: Fits): Split<OurJob> {
  const starters = new Set(part.jobs.map((j) => j.key));
  const jobs = part.jobs.map((j, i): OurJob => {
    const c = changes[`${moment}.${j.key}`] ?? {};
    // The reason belongs to the words it was written for.
    return { ...j, rank: c.rank ?? i, ...(c.text && c.text !== j.text && !j.fixed ? { text: c.text, why: undefined, ours: 'changed' as const } : {}) };
  }).filter((j) => jobsFor({ jobs: [j] }, fit).length);
  const added = under(changes, moment).flatMap(([key, c]): OurJob[] => (!starters.has(key) && c.text ? [{ key, text: c.text, rank: c.rank ?? part.jobs.length, ours: 'added' }] : []));
  return split([...jobs, ...added], (j) => !j.fixed && !!changes[`${moment}.${j.key}`]?.off);
}

/** Every role of a plan in one order, so moving one moves it in each moment. */
export function ourRoles(side: Side, roleOf: (key: string) => Role | undefined, changes: Changes, fit: Fits, who: Who = 'hood'): Split<OurRole> {
  const keys = [...new Set(side.moments.flatMap((m) => partOf(m, who).roles ?? []))];
  const roles = keys.flatMap((k, i): OurRole[] => {
    const r = roleOf(k);
    if (!r || r.only?.every((f) => fit[f] === false)) return [];
    const { title, about, steps, gear, rank } = changes[`role.${k}`] ?? {};
    const words = { ...(title ? { title } : {}), ...(about ? { about } : {}), ...(steps ? { steps } : {}), ...(gear ? { gear } : {}) };
    return [{ ...r, ...words, rank: rank ?? i, ...(Object.keys(words).length ? { ours: 'changed' as const } : {}) }];
  });
  const added = under(changes, 'role').flatMap(([key, c]): OurRole[] => (!roleOf(key) && c.title
    ? [{ key, title: c.title, about: c.about ?? '', steps: c.steps ?? [], people: '', gear: c.gear, at: c.at, rank: c.rank ?? keys.length, ours: 'added' }] : []));
  return split([...roles, ...added], (r) => !!changes[`role.${r.key}`]?.off);
}
/** The roles one moment needs. An added role with no moment is for every moment that has roles. */
export function rolesAt(m: Side['moments'][number], roles: OurRole[], who: Who = 'hood') {
  const keys = partOf(m, who).roles;
  return keys ? roles.filter((r) => (r.ours === 'added' ? !r.at || r.at.includes(m.id) : keys.includes(r.key))) : [];
}

/** New ranks that move one thing up or down past its neighbour. Usually one change, so two people sorting offline rarely clash. */
export function move(list: { key: string; rank: number }[], key: string, by: 1 | -1): [key: string, rank: number][] {
  const from = list.findIndex((x) => x.key === key);
  const to = from + by;
  if (from < 0 || to < 0 || to >= list.length) return [];
  const [a, b] = by < 0 ? [list[to - 1]?.rank, list[to].rank] : [list[to].rank, list[to + 1]?.rank];
  const rank = a === undefined ? b! - 1 : b === undefined ? a + 1 : (a + b) / 2;
  if ((a === undefined || rank > a) && (b === undefined || rank < b)) return [[key, rank]];
  // Two of them share a rank, so there is no room between them: number them all again.
  const next = [...list];
  next.splice(to, 0, ...next.splice(from, 1));
  return next.map((x, i) => [x.key, i]);
}

/** What to ask about: only what changes something in this plan. */
export function asks(sides: Side[], side: Who, roleOf: (key: string) => Role | undefined): Fit[] {
  const used = new Set<Fit>();
  for (const m of sidesFor(sides, side).flatMap((s) => s.moments)) {
    for (const j of partOf(m, side).jobs) if (j.only) used.add(j.only);
    for (const r of partOf(m, side).roles ?? []) for (const f of roleOf(r)?.only ?? []) used.add(f);
  }
  return (['children', 'pets', 'livestock', 'help', 'medicine', 'power', 'nocar'] as const).filter((f) => used.has(f));
}

/** With this many people: what each one does first at home. The first person gets the most important job. */
export const deal = <T>(jobs: T[], people: number): T[][] => Array.from({ length: people }, (_, p) => jobs.filter((_j, i) => i % people === p));

/**
 * Splits a pasted role card into steps, keeping its words. A numbered line starts a step; lines under it, and
 * lines that a PDF broke in two, stay with it. With no numbers, each line is a step.
 */
export function stepsFrom(pasted: string): string[] {
  const lines = pasted.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
  const number = /^\d{1,2}[.)]\s*(?=\D)/;
  const bullet = /^[•●▪◦*–-]\s+/;
  if (!lines.some((l) => number.test(l))) return lines.map((l) => l.replace(bullet, ''));
  const out: string[] = [];
  for (const l of lines) {
    if (number.test(l) || !out.length) out.push(l.replace(number, ''));
    else out[out.length - 1] += bullet.test(l) ? `\n• ${l.replace(bullet, '')}` : ` ${l}`;
  }
  return out;
}

/** Plans for the dangers a group said it has come first. */
export function byDanger<T extends { id: string }>(plans: T[], dangers: unknown): T[] {
  const said = Array.isArray(dangers) ? (dangers as string[]) : [];
  const hit: Record<string, boolean> = { wildfire: said.some((d) => d === 'Wildfire' || d === 'Smoke'), cyber: said.some((d) => /outage|cyber/i.test(d)), flood: said.includes('Flood'), quake: said.includes('Earthquake'), winter: said.includes('Winter storm'), heat: said.includes('Extreme heat') };
  return [...plans].sort((a, b) => Number(!!hit[b.id]) - Number(!!hit[a.id]));
}

// ---------------------------------------------------------------- in an emergency
/** Who can be with you. The other answers are about things, which do not walk off. */
export const COMPANY = ['children', 'pets', 'livestock', 'help'] as const;
export type Company = (typeof COMPANY)[number];
/** Who is worth asking about: only those some job here depends on. */
export const companyIn = (jobs: Job[]): Company[] => COMPANY.filter((c) => jobs.some((j) => j.only === c));
/**
 * The jobs that fit who is here now. Nothing said (null) keeps them all. Children who are not here still need
 * someone to know where they are, so their jobs stay.
 */
export const jobsNow = <T extends Job>(jobs: T[], here: Company[] | null): T[] => (!here ? jobs : jobs.filter((j) => {
  const c = COMPANY.find((x) => x === j.only);
  if (!c) return true;
  return here.includes(c) ? !j.apart : c === 'children';
}));
/** A short list: up to and including the fourth thing still to do. Nothing already on screen moves when it is ticked. */
export function upNext<T extends { key: string }>(jobs: T[], done: (key: string) => boolean, n = 4): T[] {
  let open = 0;
  const end = jobs.findIndex((j) => !done(j.key) && ++open === n);
  // One more is no longer than a button that says so.
  return end < 0 || end + 2 >= jobs.length ? jobs : jobs.slice(0, end + 1);
}
