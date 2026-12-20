// Emergency decision tree. Rules (checked by scripts/check-content.ts):
// - every answer points at a node that exists
// - no question offers more than 4 answers
// - every path from 'start' ends at an action screen
// Content must be reviewed by local emergency professionals before release.

export type Question = {
  kind: 'question';
  text: string;
  showAlert?: boolean;
  answers: { label: string; to: string; urgent?: boolean }[];
};

export type Action = {
  kind: 'action';
  title: string;
  steps: string[];
  call911?: boolean;
  showPlan?: boolean;
  links?: { label: string; to: string }[];
};

export type Node = Question | Action;

const q = (text: string, answers: Question['answers'], showAlert = false): Question => ({ kind: 'question', text, answers, showAlert });
const a = (title: string, steps: string[], extra: Partial<Action> = {}): Action => ({ kind: 'action', title, steps, ...extra });

export const TREE: Record<string, Node> = {
  start: q('Is anyone hurt or in danger right now?', [
    { label: 'Yes', to: 'danger', urgent: true },
    { label: 'No', to: 'what' },
  ]),
  danger: a('Call 911 now', [
    'Tell them where you are and what is happening.',
    'Stay on the line and follow their instructions.',
    'If it is safe, keep the person warm and stay with them.',
  ], { call911: true, links: [{ label: 'First aid steps', to: 'aid' }] }),
  aid: q('What is the problem?', [
    { label: 'Heavy bleeding', to: 'bleed' },
    { label: 'Not breathing', to: 'cpr' },
    { label: 'Burn', to: 'burn' },
    { label: 'Something else', to: 'danger' },
  ]),
  bleed: a('Stop the bleeding', [
    'Press hard on the wound with a clean cloth.',
    'Keep pressing. Do not lift it to check.',
    'If blood soaks through, add more cloth on top.',
    'Raise the limb if you can.',
  ], { call911: true }),
  cpr: a('Start CPR', [
    'Call 911 and put the phone on speaker.',
    'Push hard and fast in the centre of the chest, 100 to 120 times a minute.',
    'Do not stop until help arrives or they start breathing.',
  ], { call911: true }),
  burn: a('Cool the burn', [
    'Cool it with cool running water for 20 minutes.',
    'Remove rings and anything tight near the burn.',
    'Cover loosely with clean plastic wrap.',
    'Call 911 for large burns or burns to the face.',
  ]),
  what: q('What is happening?', [
    { label: 'Wildfire or smoke', to: 'fire' },
    { label: 'Flooding', to: 'flood' },
    { label: 'Earthquake', to: 'quake' },
    { label: 'Something else', to: 'else' },
  ]),
  else: q('Which is closest?', [
    { label: 'Power is out, or a storm', to: 'power' },
    { label: 'Phones and internet are down', to: 'nonet' },
    { label: 'Something else', to: 'other' },
  ]),
  fire: q('Have you been ordered to evacuate?', [
    { label: 'Yes, an Evacuation Order', to: 'order', urgent: true },
    { label: 'An Alert: be ready', to: 'ready' },
    { label: 'No, just smoke nearby', to: 'smoke' },
    { label: "I don't know", to: 'check' },
  ], true),
  order: a('Leave now', [
    'Take your grab-and-go kit, medication, pets and ID.',
    'Close windows and doors. Leave the lights on.',
    'Go by the route officials give.',
    'Your people are told where you are going.',
    'Register with Emergency Support Services when you arrive.',
  ], { showPlan: true }),
  ready: a('Get ready to leave', [
    'Put your kit, medication and pets in the car, facing out.',
    'Fill the gas tank if it is safe.',
    'Close all windows and doors.',
    'Check on the neighbours on your list.',
    'Keep listening for an Order.',
  ], { showPlan: true }),
  smoke: a('Protect yourself from smoke', [
    'Stay inside with windows and doors closed.',
    'Run an air cleaner, or a box fan with a furnace filter.',
    'Wear an N95 mask if you go out.',
    'Report a new fire: 1-800-663-5555, or *5555 on a cell.',
  ]),
  check: a('Find out your status', [
    'Check the latest alert saved on this phone.',
    'Tune your radio to local news.',
    'Ask a neighbour who has signal.',
    'If in doubt, get ready to leave now.',
  ], { links: [{ label: "I've been ordered out", to: 'order' }] }),
  flood: q('Is water rising near you?', [
    { label: 'Yes', to: 'floodGo', urgent: true },
    { label: 'No, but it might', to: 'floodReady' },
  ]),
  floodGo: a('Get to higher ground', [
    'Leave now for higher ground.',
    'Never walk or drive through moving water.',
    'Take your kit, medication and pets.',
    'Your people are told where you are.',
  ], { showPlan: true }),
  floodReady: a('Get ready for a flood', [
    'Move valuables and chemicals upstairs.',
    'Put your kit by the door.',
    'Turn off power at the main breaker if the area is dry.',
    'Watch for an Evacuation Order.',
  ]),
  quake: q('Is the ground still shaking?', [
    { label: 'Yes', to: 'shaking', urgent: true },
    { label: 'No, it stopped', to: 'after' },
  ]),
  shaking: a('Drop, cover, hold on', [
    'Drop to your hands and knees.',
    'Cover your head under a sturdy table.',
    'Hold on until the shaking stops.',
    'Stay away from windows.',
  ], { links: [{ label: 'The shaking stopped', to: 'after' }] }),
  after: q('Do you smell gas, or is your home badly damaged?', [
    { label: 'Yes', to: 'quakeOut', urgent: true },
    { label: 'No', to: 'quakeStay' },
  ]),
  quakeOut: a('Get out safely', [
    'Leave the building carefully. Watch for falling debris.',
    'Do not use light switches or flames if you smell gas.',
    'Go to your meeting place.',
    'Expect aftershocks. Stay away from slopes.',
  ], { showPlan: true }),
  quakeStay: a('Check and stay alert', [
    'Check everyone for injuries.',
    'Put on shoes. There may be broken glass.',
    'Expect aftershocks.',
    'Text instead of calling to keep lines free.',
  ]),
  power: q('Does anyone rely on powered medical equipment?', [
    { label: 'Yes', to: 'powerMed', urgent: true },
    { label: 'No', to: 'powerOk' },
  ]),
  powerMed: a('Protect medical equipment', [
    'Switch to the backup battery.',
    'Call your health provider, or 8-1-1, for advice.',
    'If the battery will run out, go to a place with power.',
    'Call 911 if someone is in danger.',
  ]),
  powerOk: a('Ride out the outage', [
    'Use flashlights, not candles.',
    'Keep the fridge and freezer closed.',
    'Never run a generator or barbecue indoors.',
    'Check on neighbours who live alone.',
  ]),
  nonet: a('You can still do everything here', [
    'This app works with no internet. Your plan, guides and contacts are on this phone.',
    'Turn on a battery or crank radio for official news.',
    'Messages you send wait, and go out as soon as any connection returns.',
    'Go to your meeting place if you planned to.',
    'Check on the neighbours on your list.',
  ], { showPlan: true }),
  other: a('Stay safe and get information', [
    'If anyone is in danger, call 911.',
    'Check the latest alert and your radio.',
    'Follow your household plan.',
    'Ask the assistant for help.',
  ]),
};

export const CALM = {
  first: "You're not alone. We'll go one step at a time.",
  next: "Take a breath. You're doing the right thing.",
  action: "Here's what to do. Tick each one off as you go.",
};
