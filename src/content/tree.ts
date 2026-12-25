// Emergency decision tree. Rules (checked by scripts/check-content.ts):
// - every answer points at a node that exists
// - no question offers more than 4 answers
// - every path from 'start' ends at an action screen
// What follows Yes to the first question is in aid.ts, and what follows No and
// then Something else is in else.ts.
// Content must be reviewed by local emergency professionals before release.

import type Ionicons from '@expo/vector-icons/Ionicons';
import { AID, SOURCES as AID_SOURCES, type SourceId } from './aid.ts';
import { ELSE, ELSE_SOURCES, type ElseSourceId } from './else.ts';
import { PLANS, type Moment } from './plans.ts';

export type Source = SourceId | ElseSourceId;
export const SOURCES = { ...AID_SOURCES, ...ELSE_SOURCES };

/** Pictures help people who are stressed or do not read English well. They sit beside the words and never replace them. */
export type IconName = keyof typeof Ionicons.glyphMap;
export type Answer = { label: string; icon: IconName; to: string; urgent?: boolean };

/** What a step mentions: a number to call, a page in the app, an official web page, or another screen here. The label says where it goes. */
export type Go = { label: string } & ({ tel: string } | { href: string } | { url: string } | { to: string });
export type Step = { text: string; go?: Go };

export type Question = {
  kind: 'question';
  text: string;
  icon: IconName;
  /** How to tell, in a sentence or two. */
  note?: string;
  /** Shows the evacuation order or alert that applies, above the answers. */
  showAlert?: boolean;
  answers: Answer[];
};

export type Action = {
  kind: 'action';
  title: string;
  icon: IconName;
  /** Who or what this is for, in a sentence or two. */
  note?: string;
  /** What the steps were checked against. */
  from?: Source[];
  steps: Step[];
  call911?: boolean;
  showPlan?: boolean;
  links?: Answer[];
  /** The moment of a plan this screen is for, so the plan's jobs can follow its steps. */
  moment?: { plan: string; side: string; id: string };
};

export type Node = Question | Action;

const q = (text: string, icon: IconName, answers: Answer[], showAlert = false): Question => ({ kind: 'question', text, icon, answers, showAlert });
const a = (title: string, icon: IconName, steps: (string | [text: string, go: Go])[], extra: Partial<Action> = {}): Action => ({ kind: 'action', title, icon, steps: steps.map((s) => (typeof s === 'string' ? { text: s } : { text: s[0], go: s[1] })), ...extra });

export const CALL: Go = { label: 'Call 911', tel: '911' };
export const ALERTS: Go = { label: 'See alerts', href: '/alerts' };
export const KIT: Go = { label: 'Open my kit list', href: '/step/kit?now=1' };
export const PEOPLE: Go = { label: 'See my people', href: '/people' };
export const PLACES: Go = { label: 'See my places', href: '/places' };

export const TREE: Record<string, Node> = {
  start: q('Is anyone hurt or in danger right now?', 'heart', [
    { label: 'Yes', icon: 'alert', to: 'danger', urgent: true },
    { label: 'No', icon: 'close', to: 'what' },
  ]),
  ...AID,
  what: q('What is happening?', 'help-buoy', [
    { label: 'Wildfire or smoke', icon: 'flame', to: 'fire' },
    { label: 'Flooding', icon: 'water', to: 'flood' },
    { label: 'Earthquake', icon: 'pulse', to: 'quake' },
    { label: 'Something else', icon: 'ellipsis-horizontal', to: 'else' },
  ]),
  ...ELSE,
  fire: q('Which is true right now?', 'flame', [
    { label: 'The fire is here, or very close', icon: 'flame', to: 'plan:wildfire.here', urgent: true },
    { label: 'An Evacuation Order: leave', icon: 'exit', to: 'order', urgent: true },
    { label: 'An Alert: be ready', icon: 'notifications', to: 'ready' },
    { label: "Only smoke, or I don't know", icon: 'cloud', to: 'smoke' },
  ], true),
  order: a('Leave now', 'exit', [
    ['Take your grab-and-go kit, medication, pets and ID.', KIT],
    'Close windows and doors. Leave the lights on.',
    ['Go by the route officials give.', ALERTS],
    ['Your people are told where you are going.', PEOPLE],
    ['Register with Emergency Support Services when you arrive.', { label: 'Register online', url: 'https://ess.gov.bc.ca/' }],
  ], { showPlan: true }),
  ready: a('Get ready to leave', 'briefcase', [
    ['Put your kit, medication and pets in the car, facing out.', KIT],
    'Fill the gas tank if it is safe.',
    'Close all windows and doors.',
    ['Check on the neighbours on your list.', PEOPLE],
    ['Keep listening for an Order.', ALERTS],
  ], { showPlan: true }),
  smoke: a('Protect yourself from smoke', 'cloud', [
    'Stay inside with windows and doors closed.',
    'Run an air cleaner, or a box fan with a furnace filter.',
    'Wear an N95 mask if you go out.',
    ['Report a new fire: 1-800-663-5555, or *5555 on a cell.', { label: 'Report a fire', tel: '18006635555' }],
  ], { links: [{ label: 'I am not sure if we have to leave', icon: 'help', to: 'check' }] }),
  check: a('Find out your status', 'search', [
    ['Check the latest alert saved on this phone.', ALERTS],
    'Tune your radio to local news.',
    ['Ask a neighbour who has signal.', PEOPLE],
    ['If in doubt, get ready to leave now.', { label: 'Get ready to leave', to: 'ready' }],
  ], { links: [{ label: "I've been ordered out", icon: 'exit', to: 'order' }] }),
  flood: q('Is water rising near you?', 'water', [
    { label: 'Yes', icon: 'alert', to: 'floodGo', urgent: true },
    { label: 'No, but it might', icon: 'time', to: 'floodReady' },
  ]),
  floodGo: a('Get to higher ground', 'trending-up', [
    'Leave now for higher ground.',
    'Never walk or drive through moving water.',
    ['Take your kit, medication and pets.', KIT],
    ['Your people are told where you are.', PEOPLE],
  ], { showPlan: true }),
  floodReady: a('Get ready for a flood', 'water', [
    'Move valuables and chemicals upstairs.',
    ['Put your kit by the door.', KIT],
    'Turn off power at the main breaker if the area is dry.',
    ['Watch for an Evacuation Order.', ALERTS],
  ]),
  quake: q('Is the ground still shaking?', 'pulse', [
    { label: 'Yes', icon: 'alert', to: 'shaking', urgent: true },
    { label: 'No, it stopped', icon: 'close', to: 'after' },
  ]),
  shaking: a('Drop, cover, hold on', 'shield', [
    'Drop to your hands and knees.',
    'Cover your head under a sturdy table.',
    'Hold on until the shaking stops.',
    'Stay away from windows.',
  ], { links: [{ label: 'The shaking stopped', icon: 'checkmark', to: 'after' }] }),
  after: q('Do you smell gas, or is your home badly damaged?', 'home', [
    { label: 'Yes', icon: 'alert', to: 'quakeOut', urgent: true },
    { label: 'No', icon: 'close', to: 'quakeStay' },
  ]),
  quakeOut: a('Get out safely', 'exit', [
    'Leave the building carefully. Watch for falling debris.',
    'Do not use light switches or flames if you smell gas.',
    ['Go to your meeting place.', PLACES],
    'Expect aftershocks. Stay away from slopes.',
  ], { showPlan: true }),
  quakeStay: a('Check and stay alert', 'eye', [
    ['Check everyone for injuries.', { label: 'First aid steps', to: 'aid' }],
    'Put on shoes. There may be broken glass.',
    'Expect aftershocks.',
    ['Text instead of calling to keep lines free.', PEOPLE],
  ]),
  power: q('Does anyone rely on powered medical equipment?', 'flash', [
    { label: 'Yes', icon: 'alert', to: 'powerMed', urgent: true },
    { label: 'No', icon: 'close', to: 'powerOk' },
  ]),
  powerMed: a('Protect medical equipment', 'battery-charging', [
    'Switch to the backup battery.',
    ['Call your health provider, or 8-1-1, for advice.', { label: 'Call 8-1-1', tel: '811' }],
    ['If the battery will run out, go to a place with power.', PLACES],
    ['Call 911 if someone is in danger.', CALL],
  ]),
};

// Plans: a moment is shown on its own guide screens, or gets a screen here that holds only the plan's jobs.
// Either way the screen offers the moments that can come next, so it takes one tap when things change.
// These screens are for the person holding the phone, so only for what a home does.
for (const p of PLANS) for (const s of p.sides) {
  if (!s.moments.some((m) => m.home.jobs.length)) continue;
  const screens = (m: Moment) => (!m.page && m.guide) || [`plan:${p.id}.${m.id}`];
  for (const m of s.moments) if (!m.guide || m.page) {
    const links = m.guide?.flatMap((g) => { const n = TREE[g]; return n?.kind === 'action' ? [{ label: n.title, icon: n.icon, to: g }] : []; });
    TREE[`plan:${p.id}.${m.id}`] = a(m.title, m.icon, [], { note: `${m.about}.`, call911: m.call911, links });
  }
  for (const m of s.moments) for (const id of screens(m)) {
    const node = TREE[id];
    if (node?.kind !== 'action') continue;
    const next = s.moments.filter((x) => m.then?.includes(x.id)).sort((x, y) => m.then!.indexOf(x.id) - m.then!.indexOf(y.id));
    TREE[id] = { ...node, moment: { plan: p.id, side: s.id, id: m.id }, links: [...(node.links ?? []), ...next.map((x) => ({ label: x.title, icon: x.icon, to: screens(x)[0], urgent: x.urgent }))] };
  }
}

export const CALM = {
  first: "You're not alone. We'll go one step at a time.",
  next: "Take a breath. You're doing the right thing.",
  action: "Here's what to do. Tick each one off as you go.",
};
