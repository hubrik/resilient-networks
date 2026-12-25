// Checks the emergency tree: every link resolves, no question has more than
// 4 answers, and every path from 'start' reaches an action screen.
import { existsSync } from 'node:fs';
import { VERSIONS } from '../src/content/where.ts';
import { AID } from '../src/content/aid.ts';
import { ELSE } from '../src/content/else.ts';
import { SOURCES, TREE, type Step } from '../src/content/tree.ts';
import { SCENARIOS } from '../src/content/scenarios.ts';
import { BUNDLED, applyRegion, chain } from '../src/content/regions.ts';
import { KINDS } from '../src/content/kinds.ts';
import { GO, SETUPS, setupOf } from '../src/content/setup.ts';
import { PLANS, PLAN_SOURCES, WHO, partOf, sourcesOf, ROLES, roleOf, type Job } from '../src/content/plans.ts';
import { STEPS } from '../src/content/steps.ts';

const errors: string[] = [];
const checkSteps = (id: string, steps: Step[]) => {
  for (const { text, go } of steps) {
    if (!go) continue;
    const page = 'href' in go ? go.href.split('?')[0] : '';
    if ('to' in go && !TREE[go.to]) errors.push(`${id} -> missing node "${go.to}"`);
    if ('tel' in go && !/^\d{3,11}$/.test(go.tel)) errors.push(`${id}: "${text}" calls "${go.tel}", which is not a number`);
    if ('url' in go && !go.url.startsWith('https://')) errors.push(`${id}: "${text}" must link to https`);
    if (page.startsWith('/step/') ? !STEPS.some((s) => s.id === page.slice(6)) : page && !existsSync(new URL(`../src/app${page}.tsx`, import.meta.url))) errors.push(`${id}: "${text}" opens a missing page "${page}"`);
  }
  if (steps.length > 6) errors.push(`${id} has ${steps.length} steps (max 6)`);
};
for (const [id, n] of Object.entries(TREE)) {
  const targets = n.kind === 'question' ? n.answers.map((a) => a.to) : (n.links ?? []).map((l) => l.to);
  for (const to of targets) if (!TREE[to]) errors.push(`${id} -> missing node "${to}"`);
  if (n.kind === 'action') checkSteps(id, n.steps);
  if (n.kind === 'question' && n.answers.length > 4) errors.push(`${id} has ${n.answers.length} answers (max 4)`);
  if (n.kind === 'question' && n.answers.length < 2) errors.push(`${id} has fewer than 2 answers`);
}
// Versions for someone who is not at home belong to a real screen, and only leave out jobs its plan has.
for (const [id, places] of Object.entries(VERSIONS)) for (const [where, { steps, drop }] of Object.entries(places)) {
  const n = TREE[id];
  if (n?.kind !== 'action' || !n.moment) { errors.push(`version of "${id}": no such screen of a plan`); continue; }
  checkSteps(`${id}, ${where}`, steps);
  const jobs = PLANS.find((p) => p.id === n.moment!.plan)!.sides.find((s) => s.id === n.moment!.side)!.moments.find((m) => m.id === n.moment!.id)!.home.jobs;
  for (const key of drop) if (!jobs.some((j) => j.key === key)) errors.push(`${id}, ${where}: leaves out "${key}", which the plan does not have`);
}
// First aid and "Something else" say where every screen of steps comes from, and no source is left behind.
const sourced = Object.entries({ ...AID, ...ELSE });
for (const [id, n] of sourced) if (n.kind === 'action' && !n.from?.length) errors.push(`${id} names no source`);
for (const s of Object.keys(SOURCES)) if (!sourced.some(([, n]) => n.kind === 'action' && n.from?.some((f) => f === s))) errors.push(`source "${s}" is not used`);
for (const id of Object.keys(ELSE)) if (id in AID) errors.push(`${id} is in both aid.ts and else.ts`);
// every reachable question must be able to reach an action
const reach = (id: string, seen = new Set<string>()): boolean => {
  const n = TREE[id];
  if (!n || seen.has(id)) return false;
  if (n.kind === 'action') return true;
  seen.add(id);
  return n.answers.some((a) => reach(a.to, new Set(seen)));
};
const visited = new Set<string>();
const walk = (id: string) => {
  if (visited.has(id) || !TREE[id]) return;
  visited.add(id);
  const n = TREE[id];
  if (n.kind === 'question') {
    if (!reach(id)) errors.push(`${id} cannot reach an action`);
    n.answers.forEach((a) => walk(a.to));
  } else [...(n.links ?? []).map((l) => l.to), ...n.steps.flatMap((s) => (s.go && 'to' in s.go ? [s.go.to] : []))].forEach(walk);
};
walk('start');
for (const id of Object.keys(TREE)) if (!visited.has(id)) errors.push(`${id} is unreachable from start`);

for (const sc of SCENARIOS) {
  if (!TREE[sc.tree]) errors.push(`scenario ${sc.id} starts at missing node "${sc.tree}"`);
  const side = PLANS.find((p) => p.id === sc.plan?.id)?.sides.find((s) => s.id === sc.plan?.side);
  if (sc.plan && !side) errors.push(`scenario ${sc.id} tries out a plan that does not exist`);
  if (sc.plan && !sc.moments[0].at) errors.push(`scenario ${sc.id}: its first moment must say where the plan is`);
  for (const m of sc.moments) if (m.at && !side?.moments.some((x) => x.id === m.at)) errors.push(`scenario ${sc.id}: the plan has no moment "${m.at}"`);
}

// Region packs: parents exist, overrides point at real steps and tasks, links are https.
const packs = Object.fromEntries(BUNDLED.map((p) => [p.id, p]));
for (const p of BUNDLED) {
  if (p.parent && !packs[p.parent]) errors.push(`region ${p.id}: missing parent "${p.parent}"`);
  if (p.bbox && !(p.bbox[0] < p.bbox[2] && p.bbox[1] < p.bbox[3])) errors.push(`region ${p.id}: bbox must be [west, south, east, north]`);
  for (const id of [...Object.keys(p.steps ?? {}), ...Object.keys(p.add ?? {})])
    if (!STEPS.some((s) => s.id === id)) errors.push(`region ${p.id}: unknown step "${id}"`);
  for (const key of Object.keys(p.tasks ?? {})) {
    const [stepId, taskKey] = key.split('.');
    const step = applyRegion(STEPS, chain(p.id, packs)).find((s) => s.id === stepId);
    if (!step || step.tasks === 'kit' || !step.tasks.some((t) => t.key === taskKey)) errors.push(`region ${p.id}: unknown task "${key}"`);
  }
  for (const step of applyRegion(STEPS, chain(p.id, packs))) {
    const links = [step.link, ...(step.tasks === 'kit' ? [] : step.tasks.map((t) => t.link))];
    for (const l of links) if (l && !l.url.startsWith('https://')) errors.push(`region ${p.id}: link "${l.label}" must be https`);
  }
}

// Group setup: keys are saved and shared between phones, so they must be unique and in the form the engine accepts.
const REGION = setupOf({ kind: 'City or region' }, { 'about.area': { v: ['Several communities'] } });
for (const [kind, setup] of [...Object.entries(SETUPS), ['City or region', REGION] as const]) {
  const seen = new Set<string>();
  const answers = new Map([...setup!.steps.flatMap((s) => s.tasks.map((t) => [`${s.id}.${t.key}`, t.options ?? []] as const)), ...(setup!.questions ?? []).map((q) => [q.key, q.options] as const)]);
  for (const k of answers.keys()) if (!/^[a-z]{1,20}\.[a-z]{1,20}$/.test(k)) errors.push(`setup ${kind}: "${k}" must be lowercase letters`);
  if (!KINDS.some((k) => k.kind === kind)) errors.push(`setup ${kind}: no such kind of group`);
  for (const s of setup!.steps) for (const t of s.tasks) {
    const key = `${s.id}.${t.key}`;
    if (seen.has(key)) errors.push(`setup ${kind}: "${key}" is used twice`);
    seen.add(key);
    if (!/^[a-z]{1,20}\.[a-z]{1,20}$/.test(key)) errors.push(`setup ${kind}: "${key}" must be lowercase letters`);
    for (const x of t.only?.is ?? []) if (!answers.get(t.only!.of)?.includes(x)) errors.push(`setup ${kind}: "${key}" waits for "${x}", which nobody can answer`);
    if (t.go && !GO[t.go]) errors.push(`setup ${kind}: "${key}" goes to unknown "${t.go}"`);
    if (t.auto && !t.sees) errors.push(`setup ${kind}: "${key}" ticks itself without saying why`);
    if (t.type === 'choices' && !t.options?.length) errors.push(`setup ${kind}: "${key}" has no options`);
    // A borrowed note must exist somewhere, or a rename would silently drop its link.
    const [ls, lk] = (t.like ?? '').split('.');
    if (t.like && !BUNDLED.some((p) => applyRegion(STEPS, chain(p.id, packs)).some((x) => x.id === ls && x.tasks !== 'kit' && x.tasks.some((y) => y.key === lk)))) errors.push(`setup ${kind}: "${key}" borrows from unknown "${t.like}"`);
  }
}

// Plans: every guide screen, role and page exists, and a key always means the same thing.
const jobs = new Map<string, Job>();
const usedRoles = new Set<string>();
const KEY = /^[a-z]{1,20}$/;
for (const p of PLANS) {
  for (const id of [p.id, ...p.sides.flatMap((s) => [s.id, ...s.moments.map((m) => m.id)])]) if (!KEY.test(id)) errors.push(`plan ${p.id}: "${id}" must be lowercase letters`);
  // Changes are saved by moment, whichever side it is on, next to "role" and "fit".
  const moments = p.sides.flatMap((s) => s.moments.map((m) => m.id));
  if (new Set(moments).size !== moments.length || moments.some((m) => m === 'role' || m === 'fit') || p.id === 'all') errors.push(`plan ${p.id}: every moment needs its own name`);
  for (const s of p.sides) {
    if (new Set(s.moments.map((m) => m.id)).size !== s.moments.length) errors.push(`plan ${p.id}: a moment is used twice in "${s.id}"`);
    for (const m of s.moments) {
      const at = `plan ${p.id}, ${m.id}`;
      for (const g of m.guide ?? []) if (TREE[g]?.kind !== 'action') errors.push(`${at}: "${g}" is not a screen of steps in the emergency guide`);
      if (!WHO.some((w) => partOf(m, w).jobs.length)) errors.push(`${at}: nothing to do`);
      for (const part of WHO.map((w) => partOf(m, w))) {
        if (new Set(part.jobs.map((j) => j.key)).size !== part.jobs.length) errors.push(`${at}: a job is there twice`);
        for (const r of part.roles ?? []) { usedRoles.add(r); if (!roleOf(r)) errors.push(`${at}: no role "${r}"`); }
        for (const j of part.jobs) {
          const first = jobs.get(j.key);
          if (!KEY.test(j.key)) errors.push(`${at}: "${j.key}" must be lowercase letters`);
          if (first && (first.text !== j.text || first.only !== j.only)) errors.push(`${at}: "${j.key}" means two different jobs`);
          jobs.set(j.key, j);
          const page = j.go && 'href' in j.go ? j.go.href.split('?')[0] : '';
          if (page.startsWith('/step/') ? !STEPS.some((x) => x.id === page.slice(6)) : page && !existsSync(new URL(`../src/app${page}.tsx`, import.meta.url))) errors.push(`${at}: "${j.text}" opens a missing page "${page}"`);
          if (j.go && 'to' in j.go) errors.push(`${at}: "${j.text}" must open a page, a number or a web page`);
        }
      }
    }
  }
}
for (const r of ROLES) {
  if (!KEY.test(r.key) || !usedRoles.has(r.key)) errors.push(`role "${r.key}" is not used, or is not lowercase letters`);
  if (!r.steps.length || r.steps.length > 5) errors.push(`role ${r.key} has ${r.steps.length} steps (1 to 5)`);
}
for (const s of Object.keys(PLAN_SOURCES)) if (!PLANS.some((p) => WHO.some((w) => sourcesOf(p, w).some((f) => f === s)))) errors.push(`plan source "${s}" is not used`);

if (errors.length) {
  console.error(errors.join('\n'));
  process.exit(1);
}
console.log(`Group setup OK: ${Object.keys(SETUPS).join(', ')}.`);
console.log(`Plans OK: ${PLANS.map((p) => p.id).join(', ')}, ${jobs.size} jobs, ${ROLES.length} roles.`);
console.log(`Region packs OK: ${BUNDLED.map((p) => p.id).join(', ')}.`);
console.log(`Emergency tree OK: ${Object.keys(TREE).length} screens, all reachable, max 4 answers.`);
