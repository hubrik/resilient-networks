// Every piece of guidance in the app as a flat list, for the assistant.
// After changing content, run `npm run assistant-guides`.
import { AID } from './aid.ts';
import { RECOVERY_STEPS, SUPPORT } from './recover.ts';
import { STEPS, kitItems } from './steps.ts';
import { TREE } from './tree.ts';

/** `words` are found by a search and never shown. */
export type Doc = { src: string; text: string; words?: string };
export const DOCS: Doc[] = [];
// First aid only makes sense as a whole screen, in order. A single step found by
// a word search can be the wrong one, so the assistant sends people to the screens.
for (const [id, n] of Object.entries(TREE)) if (n.kind === 'action' && !(id in AID)) n.steps.forEach(({ text }) => DOCS.push({ src: n.title, text }));
for (const s of STEPS) {
  DOCS.push({ src: s.title, text: s.why });
  if (s.tasks !== 'kit') s.tasks.forEach((t) => DOCS.push({ src: s.title, text: t.info ? `${t.label}. ${t.info}` : t.label }));
}
DOCS.push({ src: 'Grab-and-go kit', text: `Your kit: ${kitItems(undefined).join('; ')}.` });
RECOVERY_STEPS.forEach((text) => DOCS.push({ src: 'Recovery', text }));
SUPPORT.forEach((s) => DOCS.push({ src: 'Support', text: `${s.title}: ${s.body}` }));
DOCS.push({
  src: 'First aid and danger',
  text: 'If anyone is hurt or in danger, call 911. Then press the red Emergency button and choose Yes. It has step-by-step help that needs no internet.',
  words: 'first aid hurt bleeding breathing tourniquet cpr choking asthma allergy epipen burn broken bone sprain cut nosebleed head eye injury heart attack stroke seizure diabetes faint shock dehydration heatstroke hypothermia frostbite poison overdose naloxone sting bite snake tick baby birth labour suicide carbon monoxide drowning ice crash violence missing lost landslide avalanche bear cougar wolf',
});
DOCS.push({
  src: 'Gas leak',
  text: 'If you smell gas, leave the building now. Do not use light switches, phones or flames inside. From outside, call 911 or the FortisBC gas emergency line, 1-800-663-9911.',
});
