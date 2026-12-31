// Every piece of guidance in the app as a flat list, for the assistant.
// After changing content, run `npm run assistant-guides`.
import { AID } from './aid.ts';
import { ELSE } from './else.ts';
import { RECOVERY_STEPS, SUPPORT } from './recover.ts';
import { STEPS, kitItems } from './steps.ts';
import { TREE } from './tree.ts';
import { LEVELS } from '../lib/core/levels.ts';

/** `words` are never shown. A search looks in them instead of in the text. `first` puts a guide ahead of others that match as well. */
export type Doc = { src: string; text: string; words?: string; first?: true };
export const DOCS: Doc[] = [];
// First aid only makes sense as a whole screen, in order. A single step found by
// a word search can be the wrong one, so the assistant sends people to the screens.
for (const [id, n] of Object.entries(TREE)) if (n.kind === 'action' && !(id in AID) && !(id in ELSE)) n.steps.forEach(({ text }) => DOCS.push({ src: n.title, text }));
// These also only make sense together, so each screen is one guide. It is found by
// what people tap to get there, because a word deep in the steps says little about the screen.
const ways = (to: string): string[] => Object.entries(TREE).flatMap(([id, n]) => (n.kind === 'question' ? n.answers : (n.links ?? [])).filter((x) => x.to === to).flatMap((x) => (n.kind === 'question' && /^(Yes|No)\b/.test(x.label) ? [n.text, ...ways(id)] : [x.label])));
for (const [id, n] of Object.entries(ELSE)) if (n.kind === 'action' && id !== 'other') DOCS.push({ src: n.title, text: n.steps.map((s) => s.text).join(' '), words: [...ways(id), n.note ?? ''].join(' ').trim() });
for (const s of STEPS) {
  DOCS.push({ src: s.title, text: s.why });
  if (s.tasks !== 'kit') s.tasks.forEach((t) => DOCS.push({ src: s.title, text: t.info ? `${t.label}. ${t.info}` : t.label }));
}
for (const l of LEVELS) DOCS.push({ src: l.title, text: `${l.why} ${l.none} Open Home, or the + in Groups, to look for one, join with a code, or start one.` });
DOCS.push({ src: 'Household kit', text: `For everyone at home: ${kitItems(undefined).join('; ')}.` });
RECOVERY_STEPS.forEach((text) => DOCS.push({ src: 'Recovery', text }));
SUPPORT.forEach((s) => DOCS.push({ src: 'Support', text: `${s.title}: ${s.body}` }));
DOCS.push({
  src: 'First aid and danger',
  text: 'If anyone is hurt or in danger, call 911. Then press the red Emergency button and choose Yes. It has step-by-step help that needs no internet.',
  first: true,
  words: 'first aid hurt bleeding breathing tourniquet cpr choking asthma allergy epipen burn broken bone sprain cut nosebleed head eye injury heart attack stroke seizure diabetes faint shock dehydration heatstroke heat stroke hypothermia frostbite poison overdose naloxone sting bite snake tick baby birth labour suicide carbon monoxide drowning ice crash violence missing lost landslide avalanche bear cougar wolf',
});
DOCS.push({
  src: 'Gas leak',
  text: 'If you smell gas, leave the building now. Do not use light switches, phones or flames inside. From outside, call 911 or the FortisBC gas emergency line, 1-800-663-9911.',
});
