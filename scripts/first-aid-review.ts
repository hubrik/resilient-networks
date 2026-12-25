// Writes docs/first-aid.md, for a first aid professional to review, and
// docs/other-emergencies.md, for local emergency professionals: every screen with
// its sources, and docs/plans.md for the starter plans. The notes at the top live here.
import { writeFileSync } from 'node:fs';
import { AID } from '../src/content/aid.ts';
import { ELSE } from '../src/content/else.ts';
import { PLANS, PLAN_SOURCES, ROLES, WHO, partOf, roleOf, sourcesOf, type Part, type Who } from '../src/content/plans.ts';
import { SOURCES, TREE, type Node } from '../src/content/tree.ts';
import { VERSIONS, type Elsewhere } from '../src/content/where.ts';

const name = (id: string) => {
  const n = TREE[id];
  return n.kind === 'question' ? n.text : n.title;
};
const FIRST_AID = `# First aid and danger steps, for review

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
- Satellite texting. Which phones and plans can text 911 changes often. Rogers and Apple were read on 2026-12-23. The 604 callback note is only shown in BC, and lives in \`src/content/callback.ts\`.
- Improvising a tourniquet is only mentioned in the Red Cross guide. The twisting method needs a trained eye.

## Screens
`;
const OTHER = `# Other emergencies, for review

Made from \`src/content/else.ts\` by \`npm run first-aid-review\`. Do not edit it by hand.

This is what people see when nobody is hurt or in danger and they choose "Something else".

**Not yet reviewed by emergency professionals.** These steps were written from the
sources listed under each one, on 2026-12-22, by an AI assistant that read them
through a tool that summarizes pages. Check the wording against the originals.

## Where sources differ, and what we chose

- **Bleach in water.** HealthLink BC and Health Canada both say 2 drops for each litre, but give different amounts in millilitres (0.1 and 0.2). We say drops. Both mean 5.25% bleach, and some bleach sold now is stronger.
- **Food after an outage.** Health Canada says to throw out food that was at room temperature for 2 hours. Toronto says to throw out fridge food after 4 hours without power. We give both.
- **A full freezer.** Health Canada and Toronto say 48 hours, the federal outage page 24 to 48, and the Red Cross 24 to 36. We say about 48, and about 24 if half full.
- **Candles.** The Red Cross allows them with care. The federal page says to use flashlights, and so do we.
- **Heat indoors.** PreparedBC says over 26 °C is a risk for some people and over 31 °C is dangerous. We name only 31.

## What we could not confirm, and left out or kept general

- How long to run the engine in a stuck car. The sources only say as little as possible, or now and then.
- How high or how far inland is safe from a tsunami. Local maps say, and region packs could hold it.
- How many days insulin lasts without a fridge. We say to replace it.
- Where to get medicine when no pharmacy is open. 8-1-1, 911 and the hospital are our own suggestions. Rules for emergency supplies differ by province, and ours are from BC.
- What to do when a road is out and a community is cut off for days.
- Canadian advice on crowds and unrest. Ours comes from the Australian government.
- Keeping warm with no heat, and high wind, come partly from the US National Weather Service.
- The screen for powered medical equipment, and the wildfire, flood and earthquake screens, are older. They name no sources and are not listed here.

## Screens
`;
const write = (file: string, top: string, nodes: Record<string, Node>) => {
  const out = [top];
  for (const [id, n] of Object.entries(nodes)) {
    out.push(`### ${name(id)}\n\n\`${id}\`${n.kind === 'action' && n.call911 ? ', with a large Call 911 button' : ''}\n`);
    if (n.note) out.push(`> ${n.note}\n`);
    if (n.kind === 'question') out.push(`${n.answers.map((a) => `- ${a.label} → ${name(a.to)}`).join('\n')}\n`);
    else {
      out.push(`${n.steps.map((s, i) => `${i + 1}. ${s.text}${s.go ? ` **[${s.go.label}]**` : ''}`).join('\n')}\n`);
      if (n.links) out.push(`Then: ${n.links.map((l) => `${l.label} → ${name(l.to)}`).join('; ')}\n`);
      out.push(`Sources: ${n.from!.map((s) => `[${SOURCES[s].name}, ${SOURCES[s].title}](${SOURCES[s].url})`).join('; ')}\n`);
    }
  }
  writeFileSync(new URL(`../docs/${file}`, import.meta.url), out.join('\n'));
  console.log(`Wrote docs/${file}: ${Object.keys(nodes).length} screens.`);
};
write('first-aid.md', FIRST_AID, AID);
write('other-emergencies.md', OTHER, ELSE);

const STARTER = `# Starter plans, for review

Made from \`src/content/plans.ts\` and the three files beside it by \`npm run first-aid-review\`. Do not edit it by hand.

These are the plans every home and group starts with, before anyone changes them.
In each moment, the emergency guide's own steps come first. They are only named here:
their wording is in the app and in [other-emergencies.md](other-emergencies.md).

**Not yet reviewed by emergency professionals.** Written on 2026-12-23 by an AI assistant
that read the sources through a tool that summarizes pages. Check the wording against the originals.

## Who should review what

- **Wildfire:** a fire chief and a local emergency program. Above all "Fire here now", Sweepers and Traffic.
- **House fire:** a fire chief. **Flood and earthquake:** a local emergency program, and a gas fitter or utility for the lines about gas and power.
- **Winter storm:** a local emergency program. **Extreme heat:** public health.
- **Lost child:** police or search and rescue.
- **Cyber attack or long outage:** someone who handles cyber incidents, and a local emergency program.
- **Organizations:** a workplace health and safety professional. **Cities and regions:** the emergency program itself.

## Where sources differ, or we could not confirm

- **When to call about a lost child.** MissingKids.ca says to look close by first and call police if the child is not found right away. The US centre says to call immediately. The app says to call 911 straight away, and that one person calls while another looks.
- **Roles.** The order, the number of people and the steps follow the general shape of neighbourhood emergency plans and are our own wording. No source gives one agreed list. How close Sweepers may go, and when they stop, needs a fire chief.
- **Our own suggestions, with no source:** checking water and roads first for a lost child, leaving the child's room as it is, asking police before sharing a photo and deleting it afterwards, most of what to do when someone else’s child is missing, starting with the email password, who has the children, cash, and meeting at a set time each day.
- **Gas after an earthquake.** PreparedBC says to turn it off only if officials say so. ShakeOut BC says only if you smell or hear it. Neither says to turn it off otherwise, so the plans say to leave it on.
- **Flood.** Going to the highest floor and calling 911 when you cannot get out is our own wording. So are the Sandbags role, apart from filling bags halfway and overlapping them, and all roles in a flood.
- **Winter storm and extreme heat.** The Check-ins role follows Vancouver Coastal Health’s heat check-in framework in outline. One person for every five, using it in the cold as well, Snow clearing, and sharing heat or cool rooms are our own suggestions. PreparedBC names 26 °C as a risk for some people and 31 °C as dangerous. We name only 31.
- **House fire.** What neighbours do, helping the family afterwards and collecting money are our own suggestions.
- **Children at school.** The local school district says to wait for word that you may pick them up, and not to drive or call. The plans only say to follow the school’s own plan.
- **Gas.** The BC page says to leave natural gas on when you evacuate. The plans do not mention it.
- **Other groups.** What relatives, communities, organizations and cities do is mostly our own wording. The role cards come from Vancouver’s community hubs, and the workplace steps from WorkSafeBC and CCOHS, in outline only. No source says how relatives should share out checking in and offering beds.
- **Privacy after a hack.** The page we used is about federal law. Many BC organizations fall under BC’s own law, so the app only says to ask the commissioner’s office.
- **Not at home during a wildfire.** The BC pages we read do not cover it, so what to do close to home, away and on the road is our own wording, except for driving and being caught in a vehicle, which follow the Government of Alberta. A local emergency program should check it, above all going home during an Alert, and a fire chief the advice for a vehicle.
- **BC only.** The wildfire numbers and Emergency Support Services.

## Plans
`;
{
  const out = [STARTER];
  const NAMES: Record<Who, string> = { home: 'At home', hood: 'In a neighbourhood', kin: 'Relatives and friends', area: 'In a community', work: 'In an organization', civic: 'In a city or region' };
  const ELSEWHERE: Record<Elsewhere, string> = { close: 'Close to home', away: 'Away from home', road: 'On the road' };
  const part = (who: string, p: Part) => {
    if (!p.jobs.length) return;
    out.push(`**${who}**\n\n${p.jobs.map((j, i) => `${i + 1}. ${j.text}${j.only ? ` _(only if: ${j.only})_` : ''}${j.fixed ? ' _(cannot be changed)_' : ''}${j.why ? ` _${j.why}_` : ''}`).join('\n')}\n`);
    if (p.roles) out.push(`Roles, most important first: ${p.roles.map((r) => roleOf(r)!.title).join(', ')}.\n`);
  };
  for (const p of PLANS) {
    out.push(`### ${p.title}\n\nSources: ${[...new Set(WHO.flatMap((w) => sourcesOf(p, w)))].map((s) => `[${PLAN_SOURCES[s].name}, ${PLAN_SOURCES[s].title}](${PLAN_SOURCES[s].url})`).join('; ')}\n`);
    for (const s of p.sides) for (const m of s.moments) {
      out.push(`#### ${p.sides.length > 1 ? `${s.title}: ` : ''}${m.title}\n`);
      if (m.guide) out.push(`Emergency guide first: ${m.guide.map((g) => `${name(g)} (\`${g}\`)`).join(', ')}.\n`);
      for (const w of WHO) part(NAMES[w], partOf(m, w));
      for (const [id, places] of Object.entries(VERSIONS)) {
        const n = TREE[id];
        if (n.kind !== 'action' || n.moment?.plan !== p.id || n.moment.side !== s.id || n.moment.id !== m.id) continue;
        for (const [where, version] of Object.entries(places)) {
          const without = version.drop.map((k) => m.home.jobs.find((j) => j.key === k)!.text);
          out.push(`**${ELSEWHERE[where as Elsewhere]}, in place of the guide's steps**${version.title ? ` (titled “${version.title}”)` : ''}\n\n${version.steps.map((x, i) => `${i + 1}. ${x.text}`).join('\n')}\n`);
          out.push(without.length ? `Then the jobs for home, without: ${without.map((x) => `“${x}”`).join(' ')}\n` : 'Then the jobs for home.\n');
        }
      }
    }
  }
  out.push('## Roles\n');
  for (const r of ROLES) out.push(`### ${r.title}\n\n${r.about}. ${r.people}.${r.needs ? ` Needs: ${r.needs.toLowerCase()}.` : ''}${r.away ? ' Someone who is away can do it.' : ''}\n\n${r.steps.map((s, i) => `${i + 1}. ${s}`).join('\n')}\n`);
  writeFileSync(new URL('../docs/plans.md', import.meta.url), out.join('\n'));
  console.log(`Wrote docs/plans.md: ${PLANS.length} plans, ${ROLES.length} roles.`);
}
