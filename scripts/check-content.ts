// Checks the emergency tree: every link resolves, no question has more than
// 4 answers, and every path from 'start' reaches an action screen.
import { TREE } from '../src/content/tree.ts';
import { SCENARIOS } from '../src/content/scenarios.ts';
import { BUNDLED, applyRegion, chain } from '../src/content/regions.ts';
import { STEPS } from '../src/content/steps.ts';

const errors: string[] = [];
for (const [id, n] of Object.entries(TREE)) {
  const targets = n.kind === 'question' ? n.answers.map((a) => a.to) : (n.links ?? []).map((l) => l.to);
  for (const to of targets) if (!TREE[to]) errors.push(`${id} -> missing node "${to}"`);
  if (n.kind === 'question' && n.answers.length > 4) errors.push(`${id} has ${n.answers.length} answers (max 4)`);
  if (n.kind === 'question' && n.answers.length < 2) errors.push(`${id} has fewer than 2 answers`);
}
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
  } else (n.links ?? []).forEach((l) => walk(l.to));
};
walk('start');
for (const id of Object.keys(TREE)) if (!visited.has(id)) errors.push(`${id} is unreachable from start`);

for (const sc of SCENARIOS) if (!TREE[sc.tree]) errors.push(`scenario ${sc.id} starts at missing node "${sc.tree}"`);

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

if (errors.length) {
  console.error(errors.join('\n'));
  process.exit(1);
}
console.log(`Region packs OK: ${BUNDLED.map((p) => p.id).join(', ')}.`);
console.log(`Emergency tree OK: ${Object.keys(TREE).length} screens, all reachable, max 4 answers.`);
