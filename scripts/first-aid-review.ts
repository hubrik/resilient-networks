// Writes docs/first-aid.md: every first aid and danger screen with its sources,
// for a first aid professional to review. The notes at the top live here.
import { writeFileSync } from 'node:fs';
import { AID, SOURCES } from '../src/content/aid.ts';
import { TREE } from '../src/content/tree.ts';

const name = (id: string) => {
  const n = TREE[id];
  return n.kind === 'question' ? n.text : n.title;
};
const out = [`# First aid and danger steps, for review

Made from \`src/content/aid.ts\` by \`npm run first-aid-review\`. Do not edit it by hand.

**Not yet reviewed by a first aid professional.** These steps were written from the
sources listed under each one, on 2026-12-22, by an AI assistant that read them
through a tool that summarizes pages. Check the wording against the originals. A qualified first aid professional
must review them before anyone relies on them.

## Where sources differ, and what we chose

- **Tourniquets.** HealthLink BC's page on skin wounds says not to use one. The Canadian Red Cross (2025) and the American Heart Association (2024) say to use one on an arm or leg when pressing hard does not stop the bleeding. We follow them.
- **Raising a bleeding limb.** HealthLink BC says to. The Red Cross guide does not mention it. We leave it out.
- **Cooling a burn.** The Red Cross says at least 10 minutes, HealthLink BC 10 to 20 on its general page and 1 minute on its page for young children. We say at least 10, up to 20.
- **Covering a burn.** We follow the Red Cross and HealthLink BC: a clean, dry cloth. The app used to say plastic wrap.
- **Aspirin for chest pain.** The Red Cross says to have the person chew it. HealthLink BC says to take it when the 911 operator says so. We put calling 911 first.
- **Choking.** The Red Cross alternates any two of three methods. The 2025 heart guidelines name 5 back blows, then 5 abdominal thrusts, which fits both.
- **Pushing on a baby's chest.** The Red Cross allows two fingers or two thumbs, the 2025 heart guidelines two thumbs or the heel of one hand. For CPR we use two thumbs, which both accept. For choking we do not name fingers or hand.

## What we could not confirm, and left out or kept general

- When a bystander should lift a heavy object off someone who has been crushed for a while. We say to ask 911, and have no answer for when no call gets through.
- How to pack a deep wound by hand. The Red Cross learner guide does not teach it.
- Canadian guidance for a birth before help arrives. Ours comes from an Australian and a US university.
- Falling through ice comes from a Canadian rescue instructor quoted by CBC, not an official guide.
- Improvising a tourniquet is only mentioned in the Red Cross guide. The twisting method needs a trained eye.

## Screens
`];
for (const [id, n] of Object.entries(AID)) {
  out.push(`### ${name(id)}\n\n\`${id}\`${n.kind === 'action' && n.call911 ? ', with a large Call 911 button' : ''}\n`);
  if (n.note) out.push(`> ${n.note}\n`);
  if (n.kind === 'question') out.push(`${n.answers.map((a) => `- ${a.label} → ${name(a.to)}`).join('\n')}\n`);
  else {
    out.push(`${n.steps.map((s, i) => `${i + 1}. ${s.text}${s.go ? ` **[${s.go.label}]**` : ''}`).join('\n')}\n`);
    if (n.links) out.push(`Then: ${n.links.map((l) => `${l.label} → ${name(l.to)}`).join('; ')}\n`);
    out.push(`Sources: ${n.from!.map((s) => `[${SOURCES[s].name}, ${SOURCES[s].title}](${SOURCES[s].url})`).join('; ')}\n`);
  }
}
writeFileSync(new URL('../docs/first-aid.md', import.meta.url), out.join('\n'));
console.log(`Wrote docs/first-aid.md: ${Object.keys(AID).length} screens.`);
