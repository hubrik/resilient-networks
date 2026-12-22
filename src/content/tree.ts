// Emergency decision tree. Rules (checked by scripts/check-content.ts):
// - every answer points at a node that exists
// - no question offers more than 4 answers
// - every path from 'start' ends at an action screen
// Content must be reviewed by local emergency professionals before release.

import type Ionicons from '@expo/vector-icons/Ionicons';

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
  showAlert?: boolean;
  answers: Answer[];
};

export type Action = {
  kind: 'action';
  title: string;
  icon: IconName;
  steps: Step[];
  call911?: boolean;
  showPlan?: boolean;
  links?: Answer[];
};

export type Node = Question | Action;

const q = (text: string, icon: IconName, answers: Answer[], showAlert = false): Question => ({ kind: 'question', text, icon, answers, showAlert });
const a = (title: string, icon: IconName, steps: (string | [text: string, go: Go])[], extra: Partial<Action> = {}): Action => ({ kind: 'action', title, icon, steps: steps.map((s) => (typeof s === 'string' ? { text: s } : { text: s[0], go: s[1] })), ...extra });

const CALL: Go = { label: 'Call 911', tel: '911' };
const ALERTS: Go = { label: 'See alerts', href: '/alerts' };
const KIT: Go = { label: 'Open my kit list', href: '/step/kit?now=1' };
const PLAN: Go = { label: 'Open my plan', href: '/step/plan?now=1' };
const PEOPLE: Go = { label: 'See my people', href: '/people' };
const PLACES: Go = { label: 'See my places', href: '/places' };

export const TREE: Record<string, Node> = {
  start: q('Is anyone hurt or in danger right now?', 'heart', [
    { label: 'Yes', icon: 'alert', to: 'danger', urgent: true },
    { label: 'No', icon: 'close', to: 'what' },
  ]),
  danger: a('Call 911 now', 'call', [
    'Tell them where you are and what is happening.',
    'Stay on the line and follow their instructions.',
    'If it is safe, keep the person warm and stay with them.',
  ], { call911: true, links: [{ label: 'First aid steps', icon: 'medkit', to: 'aid' }] }),
  aid: q('What is the problem?', 'medkit', [
    { label: 'Heavy bleeding', icon: 'water', to: 'bleed' },
    { label: 'Not breathing', icon: 'fitness', to: 'cpr' },
    { label: 'Burn', icon: 'flame', to: 'burn' },
    { label: 'Something else', icon: 'ellipsis-horizontal', to: 'danger' },
  ]),
  bleed: a('Stop the bleeding', 'bandage', [
    'Press hard on the wound with a clean cloth.',
    'Keep pressing. Do not lift it to check.',
    'If blood soaks through, add more cloth on top.',
    'Raise the limb if you can.',
  ], { call911: true }),
  cpr: a('Start CPR', 'fitness', [
    'Call 911 and put the phone on speaker.',
    'Push hard and fast in the centre of the chest, 100 to 120 times a minute.',
    'Do not stop until help arrives or they start breathing.',
  ], { call911: true }),
  burn: a('Cool the burn', 'thermometer', [
    'Cool it with cool running water for 20 minutes.',
    'Remove rings and anything tight near the burn.',
    'Cover loosely with clean plastic wrap.',
    ['Call 911 for large burns or burns to the face.', CALL],
  ]),
  what: q('What is happening?', 'help-buoy', [
    { label: 'Wildfire or smoke', icon: 'flame', to: 'fire' },
    { label: 'Flooding', icon: 'water', to: 'flood' },
    { label: 'Earthquake', icon: 'pulse', to: 'quake' },
    { label: 'Something else', icon: 'ellipsis-horizontal', to: 'else' },
  ]),
  else: q('Which is closest?', 'help-buoy', [
    { label: 'Power is out, or a storm', icon: 'thunderstorm', to: 'power' },
    { label: 'Phones and internet are down', icon: 'cloud-offline', to: 'nonet' },
    { label: 'Something else', icon: 'ellipsis-horizontal', to: 'other' },
  ]),
  fire: q('Have you been ordered to evacuate?', 'flame', [
    { label: 'Yes, an Evacuation Order', icon: 'exit', to: 'order', urgent: true },
    { label: 'An Alert: be ready', icon: 'notifications', to: 'ready' },
    { label: 'No, just smoke nearby', icon: 'cloud', to: 'smoke' },
    { label: "I don't know", icon: 'help', to: 'check' },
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
  ]),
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
  powerOk: a('Ride out the outage', 'flashlight', [
    'Use flashlights, not candles.',
    'Keep the fridge and freezer closed.',
    'Never run a generator or barbecue indoors.',
    ['Check on neighbours who live alone.', PEOPLE],
  ]),
  nonet: a('You can still do everything here', 'cloud-offline', [
    ['This app works with no internet. Your plan, guides and contacts are on this phone.', PLAN],
    'Turn on a battery or crank radio for official news.',
    'Messages you send wait, and go out as soon as any connection returns.',
    ['Go to your meeting place if you planned to.', PLACES],
    ['Check on the neighbours on your list.', PEOPLE],
  ], { showPlan: true }),
  other: a('Stay safe and get information', 'information-circle', [
    ['If anyone is in danger, call 911.', CALL],
    ['Check the latest alert and your radio.', ALERTS],
    ['Follow your household plan.', PLAN],
    ['Ask the assistant for help.', { label: 'Ask the assistant', href: '/ask' }],
  ]),
};

export const CALM = {
  first: "You're not alone. We'll go one step at a time.",
  next: "Take a breath. You're doing the right thing.",
  action: "Here's what to do. Tick each one off as you go.",
};
