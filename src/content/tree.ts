// Emergency decision tree. Rules (checked by scripts/check-content.ts):
// - every answer points at a node that exists
// - no question offers more than 4 answers
// - every path from 'start' ends at an action screen
// Content must be reviewed by local emergency professionals before release.

import type Ionicons from '@expo/vector-icons/Ionicons';

/** Pictures help people who are stressed or do not read English well. They sit beside the words and never replace them. */
export type IconName = keyof typeof Ionicons.glyphMap;
export type Answer = { label: string; icon: IconName; to: string; urgent?: boolean };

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
  steps: { text: string; icon: IconName }[];
  call911?: boolean;
  showPlan?: boolean;
  links?: Answer[];
};

export type Node = Question | Action;

const q = (text: string, icon: IconName, answers: Answer[], showAlert = false): Question => ({ kind: 'question', text, icon, answers, showAlert });
const a = (title: string, icon: IconName, steps: [text: string, icon: IconName][], extra: Partial<Action> = {}): Action => ({ kind: 'action', title, icon, steps: steps.map(([text, i]) => ({ text, icon: i })), ...extra });

export const TREE: Record<string, Node> = {
  start: q('Is anyone hurt or in danger right now?', 'heart', [
    { label: 'Yes', icon: 'alert', to: 'danger', urgent: true },
    { label: 'No', icon: 'close', to: 'what' },
  ]),
  danger: a('Call 911 now', 'call', [
    ['Tell them where you are and what is happening.', 'location'],
    ['Stay on the line and follow their instructions.', 'call'],
    ['If it is safe, keep the person warm and stay with them.', 'heart'],
  ], { call911: true, links: [{ label: 'First aid steps', icon: 'medkit', to: 'aid' }] }),
  aid: q('What is the problem?', 'medkit', [
    { label: 'Heavy bleeding', icon: 'water', to: 'bleed' },
    { label: 'Not breathing', icon: 'fitness', to: 'cpr' },
    { label: 'Burn', icon: 'flame', to: 'burn' },
    { label: 'Something else', icon: 'ellipsis-horizontal', to: 'danger' },
  ]),
  bleed: a('Stop the bleeding', 'bandage', [
    ['Press hard on the wound with a clean cloth.', 'bandage'],
    ['Keep pressing. Do not lift it to check.', 'time'],
    ['If blood soaks through, add more cloth on top.', 'layers'],
    ['Raise the limb if you can.', 'arrow-up'],
  ], { call911: true }),
  cpr: a('Start CPR', 'fitness', [
    ['Call 911 and put the phone on speaker.', 'call'],
    ['Push hard and fast in the centre of the chest, 100 to 120 times a minute.', 'heart'],
    ['Do not stop until help arrives or they start breathing.', 'repeat'],
  ], { call911: true }),
  burn: a('Cool the burn', 'thermometer', [
    ['Cool it with cool running water for 20 minutes.', 'water'],
    ['Remove rings and anything tight near the burn.', 'remove-circle'],
    ['Cover loosely with clean plastic wrap.', 'bandage'],
    ['Call 911 for large burns or burns to the face.', 'call'],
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
    ['Take your grab-and-go kit, medication, pets and ID.', 'briefcase'],
    ['Close windows and doors. Leave the lights on.', 'home'],
    ['Go by the route officials give.', 'map'],
    ['Your people are told where you are going.', 'people'],
    ['Register with Emergency Support Services when you arrive.', 'document-text'],
  ], { showPlan: true }),
  ready: a('Get ready to leave', 'briefcase', [
    ['Put your kit, medication and pets in the car, facing out.', 'car'],
    ['Fill the gas tank if it is safe.', 'speedometer'],
    ['Close all windows and doors.', 'home'],
    ['Check on the neighbours on your list.', 'people'],
    ['Keep listening for an Order.', 'radio'],
  ], { showPlan: true }),
  smoke: a('Protect yourself from smoke', 'cloud', [
    ['Stay inside with windows and doors closed.', 'home'],
    ['Run an air cleaner, or a box fan with a furnace filter.', 'leaf'],
    ['Wear an N95 mask if you go out.', 'shield'],
    ['Report a new fire: 1-800-663-5555, or *5555 on a cell.', 'call'],
  ]),
  check: a('Find out your status', 'search', [
    ['Check the latest alert saved on this phone.', 'notifications'],
    ['Tune your radio to local news.', 'radio'],
    ['Ask a neighbour who has signal.', 'people'],
    ['If in doubt, get ready to leave now.', 'briefcase'],
  ], { links: [{ label: "I've been ordered out", icon: 'exit', to: 'order' }] }),
  flood: q('Is water rising near you?', 'water', [
    { label: 'Yes', icon: 'alert', to: 'floodGo', urgent: true },
    { label: 'No, but it might', icon: 'time', to: 'floodReady' },
  ]),
  floodGo: a('Get to higher ground', 'trending-up', [
    ['Leave now for higher ground.', 'trending-up'],
    ['Never walk or drive through moving water.', 'warning'],
    ['Take your kit, medication and pets.', 'briefcase'],
    ['Your people are told where you are.', 'people'],
  ], { showPlan: true }),
  floodReady: a('Get ready for a flood', 'water', [
    ['Move valuables and chemicals upstairs.', 'cube'],
    ['Put your kit by the door.', 'briefcase'],
    ['Turn off power at the main breaker if the area is dry.', 'flash'],
    ['Watch for an Evacuation Order.', 'megaphone'],
  ]),
  quake: q('Is the ground still shaking?', 'pulse', [
    { label: 'Yes', icon: 'alert', to: 'shaking', urgent: true },
    { label: 'No, it stopped', icon: 'close', to: 'after' },
  ]),
  shaking: a('Drop, cover, hold on', 'shield', [
    ['Drop to your hands and knees.', 'arrow-down'],
    ['Cover your head under a sturdy table.', 'shield'],
    ['Hold on until the shaking stops.', 'time'],
    ['Stay away from windows.', 'resize'],
  ], { links: [{ label: 'The shaking stopped', icon: 'checkmark', to: 'after' }] }),
  after: q('Do you smell gas, or is your home badly damaged?', 'home', [
    { label: 'Yes', icon: 'alert', to: 'quakeOut', urgent: true },
    { label: 'No', icon: 'close', to: 'quakeStay' },
  ]),
  quakeOut: a('Get out safely', 'exit', [
    ['Leave the building carefully. Watch for falling debris.', 'exit'],
    ['Do not use light switches or flames if you smell gas.', 'flame'],
    ['Go to your meeting place.', 'location'],
    ['Expect aftershocks. Stay away from slopes.', 'pulse'],
  ], { showPlan: true }),
  quakeStay: a('Check and stay alert', 'eye', [
    ['Check everyone for injuries.', 'medkit'],
    ['Put on shoes. There may be broken glass.', 'footsteps'],
    ['Expect aftershocks.', 'pulse'],
    ['Text instead of calling to keep lines free.', 'chatbubble-ellipses'],
  ]),
  power: q('Does anyone rely on powered medical equipment?', 'flash', [
    { label: 'Yes', icon: 'alert', to: 'powerMed', urgent: true },
    { label: 'No', icon: 'close', to: 'powerOk' },
  ]),
  powerMed: a('Protect medical equipment', 'battery-charging', [
    ['Switch to the backup battery.', 'battery-charging'],
    ['Call your health provider, or 8-1-1, for advice.', 'call'],
    ['If the battery will run out, go to a place with power.', 'location'],
    ['Call 911 if someone is in danger.', 'call'],
  ]),
  powerOk: a('Ride out the outage', 'flashlight', [
    ['Use flashlights, not candles.', 'flashlight'],
    ['Keep the fridge and freezer closed.', 'snow'],
    ['Never run a generator or barbecue indoors.', 'warning'],
    ['Check on neighbours who live alone.', 'people'],
  ]),
  nonet: a('You can still do everything here', 'cloud-offline', [
    ['This app works with no internet. Your plan, guides and contacts are on this phone.', 'phone-portrait'],
    ['Turn on a battery or crank radio for official news.', 'radio'],
    ['Messages you send wait, and go out as soon as any connection returns.', 'send'],
    ['Go to your meeting place if you planned to.', 'location'],
    ['Check on the neighbours on your list.', 'people'],
  ], { showPlan: true }),
  other: a('Stay safe and get information', 'information-circle', [
    ['If anyone is in danger, call 911.', 'call'],
    ['Check the latest alert and your radio.', 'radio'],
    ['Follow your household plan.', 'document-text'],
    ['Ask the assistant for help.', 'chatbubble-ellipses'],
  ]),
};

export const CALM = {
  first: "You're not alone. We'll go one step at a time.",
  next: "Take a breath. You're doing the right thing.",
  action: "Here's what to do. Tick each one off as you go.",
};
