// Every piece of guidance in the app as a flat list, for the assistant.
// After changing content, run `npm run assistant-guides`.
import { RECOVERY_STEPS, SUPPORT } from './recover.ts';
import { STEPS, kitItems } from './steps.ts';
import { TREE } from './tree.ts';

export type Doc = { src: string; text: string };
export const DOCS: Doc[] = [];
for (const n of Object.values(TREE)) if (n.kind === 'action') n.steps.forEach(({ text }) => DOCS.push({ src: n.title, text }));
for (const s of STEPS) {
  DOCS.push({ src: s.title, text: s.why });
  if (s.tasks !== 'kit') s.tasks.forEach((t) => DOCS.push({ src: s.title, text: t.info ? `${t.label}. ${t.info}` : t.label }));
}
DOCS.push({ src: 'Grab-and-go kit', text: `Your kit: ${kitItems(undefined).join('; ')}.` });
RECOVERY_STEPS.forEach((text) => DOCS.push({ src: 'Recovery', text }));
SUPPORT.forEach((s) => DOCS.push({ src: 'Support', text: `${s.title}: ${s.body}` }));
DOCS.push({
  src: 'Gas leak',
  text: 'If you smell gas, leave the building now. Do not use light switches, phones or flames inside. From outside, call 911 or the FortisBC gas emergency line, 1-800-663-9911.',
});
