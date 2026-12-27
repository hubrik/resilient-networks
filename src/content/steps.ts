// Getting ready, step by step. This is the general version that works anywhere.
// Region packs (regions.ts) add local wording, how-to notes and links on top.

export type Link = { label: string; url: string };
/** Optional help for a task: a short how-to and a link, opened from the (i) button. */
export type Help = { info?: string; link?: Link };

export type Task = Help & {
  key: string; label: string;
  /** Why a written answer is asked for, and where it shows. It stands under the question. */
  ask?: string;
  /** Kept under another step ("plan.contact"), because it is the same answer. */
  at?: string;
  /** Where it gets done in the app. */
  go?: { label: string; href: string };
  /** Ticks itself when the app can see it. `sees` says what it saw. */
  auto?: Seen; sees?: string;
  /** Only when the home has these. */
  only?: 'pets' | 'children' | 'power';
} & ({ type: 'check' } | { type: 'text' } | { type: 'number' } | { type: 'choices'; options: string[]; none?: string });

/** What the app can see for itself. */
export type Seen = 'card' | 'notify' | 'map' | 'practice' | 'people' | 'docs' | 'group' | 'family';

export type Step = {
  id: string;
  title: string;
  minutes: number;
  summary: string;
  why: string;
  /** Optional link shown with the step's introduction. */
  link?: Link;
  /** About the whole household, so it is not part of one person's list. It is under "Your home" and in a family group. */
  home?: true;
  /** 'kit' means the tasks are built from the household's answers. */
  tasks: Task[] | 'kit';
};

// Getting ready is for one person, wherever they live and whatever happens. The steps marked `home` are for a whole
// household. Step and task keys are saved on phones and shared at home. Do not rename them.
// Checked against PreparedBC (kit and grab-and-go bag), Get Prepared Canada (kits) and Ready.gov (documents and cash), December 2026.
export const STEPS: Step[] = [
  {
    id: 'app',
    title: 'Set up this app',
    minutes: 10,
    summary: 'So it can help you, even with no signal',
    why: 'A few minutes now, while you have a connection. After that, everything you need is on your phone.',
    tasks: [
      { key: 'card', type: 'check', label: 'Fill in your emergency card', go: { label: 'Open my card', href: '/card' }, auto: 'card', sees: 'Your card is filled in', info: 'It tells a first responder about your conditions, medicine and allergies, and who to call. It stays on this phone.' },
      { key: 'notify', type: 'check', label: 'Turn on notifications and reminders', go: { label: 'Open notifications', href: '/settings?part=alerts' }, auto: 'notify', sees: 'They are on' },
      { key: 'map', type: 'check', label: 'Save a map that works offline', go: { label: 'Get the map', href: '/map' }, auto: 'map', sees: 'A map is on this phone', info: 'No map of your area here yet? Open your phone\'s own maps app, search for your area and choose "Download offline map".' },
      { key: 'try', type: 'check', label: 'Practise once, so you know how it works', go: { label: 'Practise', href: '/practice' }, auto: 'practice', sees: 'You have practised' },
    ],
  },
  {
    id: 'warnings',
    title: 'Get the warnings',
    minutes: 3,
    summary: 'So you hear about danger early',
    why: 'Warnings can come fast and cell signal can drop. Have more than one way to hear them.',
    tasks: [
      {
        key: 'regional', type: 'check', label: "Sign up for your local government's emergency alerts",
        info: 'Most local governments send evacuation alerts and orders by text, phone call or app. Search for your town or district name plus "emergency alerts" and register your phone.',
      },
      {
        key: 'eibc', type: 'check', label: 'Save your official emergency information page',
        info: 'Find the government page that posts verified emergency updates for your area and add it to your home screen, so you are not relying on social media.',
      },
      {
        key: 'radio', type: 'check', label: 'Know your local radio station for updates',
        info: 'Radio keeps working when cell towers and internet are down. Write the frequency on your kit and keep a battery or crank radio in it.',
      },
    ],
  },
  {
    id: 'people',
    title: 'Add your people',
    minutes: 5,
    summary: 'Who you would want to reach',
    why: 'In an emergency, the first question is whether everyone is okay. With your people here, asking and answering takes one tap.',
    tasks: [
      { key: 'family', type: 'check', label: 'Add the people you would want to reach first', go: { label: 'Open My people', href: '/my-people' }, auto: 'people', sees: 'You have added someone' },
      {
        key: 'contact', at: 'plan.contact', type: 'text', label: 'Out-of-area contact (name and number)',
        ask: 'When local lines are busy, a call or text to someone far away often gets through. That person can tell others how you are. It shows in Emergency and in your plans.',
      },
      { key: 'neighbours', type: 'check', label: 'Add someone who lives close by', info: 'A neighbour, someone in your building, or a friend nearby. They can reach you long before responders do.' },
    ],
  },
  {
    id: 'papers',
    title: 'Secure your documents and cash',
    minutes: 15,
    summary: 'What you need to prove who you are, and to pay',
    why: 'With your documents you can get help, travel and make a claim. With cash you can pay when cards do not work.',
    tasks: [
      { key: 'photos', type: 'check', label: 'Take photos of your key documents', go: { label: 'Open my documents', href: '/keep?kind=doc' }, auto: 'docs', sees: 'You have saved a document', info: 'ID, passport, health card, prescriptions, and your insurance or lease. Photos you save here are locked on this phone.' },
      { key: 'paper', type: 'check', label: 'Put paper copies in a waterproof bag' },
      { key: 'copy', type: 'check', label: 'Keep another copy somewhere else', info: 'With someone you trust in another town, in a safety deposit box, or in online storage. A phone can be lost too.' },
      { key: 'cash', type: 'check', label: 'Set aside some cash in small bills', info: 'Bank machines and cards may not work when the power is out, and people may not have change. Start with what you can spare.' },
    ],
  },
  {
    id: 'bag',
    title: 'Pack a grab-and-go bag',
    minutes: 15,
    summary: 'What you need for a few days away',
    why: 'If you have to leave, you may have minutes. One bag by the door means nothing to think about.',
    tasks: [
      { key: 'food', type: 'check', label: 'Water, and food that needs no cooking' },
      { key: 'medicine', type: 'check', label: 'Medicine for a week, glasses, and anything else you need every day' },
      { key: 'papers', type: 'check', label: 'Copies of your documents, and cash in small bills' },
      { key: 'charger', type: 'check', label: 'Phone charger and power bank' },
      { key: 'light', type: 'check', label: 'Flashlight and spare batteries' },
      { key: 'radio', type: 'check', label: 'Small battery or crank radio' },
      { key: 'aid', type: 'check', label: 'First aid kit' },
      { key: 'clothes', type: 'check', label: 'Change of clothes and sturdy shoes' },
      { key: 'masks', type: 'check', label: 'N95 masks for smoke or dust' },
      { key: 'power', type: 'check', label: 'Backup battery for medical equipment', only: 'power' },
      { key: 'children', type: 'check', label: 'Diapers, formula, a favourite toy', only: 'children' },
      { key: 'pets', type: 'check', label: 'Pet food, leash or carrier, vet records', only: 'pets' },
    ],
  },
  {
    id: 'stay',
    title: 'Stock up to stay home',
    minutes: 15,
    summary: 'Three days without power, water or shops',
    why: 'In many emergencies the safest place is home. A shelf or a box under the bed is enough to start.',
    tasks: [
      { key: 'water', type: 'check', label: 'Water for 3 days: 12 L for each person', info: 'That is 4 L a day, for drinking and washing. Keep it sealed, somewhere cool and dark.' },
      { key: 'food', type: 'check', label: 'Food for 3 days that needs no cooking', info: 'Things you already eat, and a can opener that works by hand.' },
      { key: 'warm', type: 'check', label: 'Light and warmth without power', info: 'A flashlight, blankets and warm clothes. Never use a barbecue, camp stove or generator indoors: the fumes can kill.' },
      { key: 'clean', type: 'check', label: 'Garbage bags, toilet paper and wipes', info: 'For when the water is off.' },
    ],
  },
  {
    id: 'routes',
    title: 'Know two ways out',
    minutes: 20,
    summary: 'Of your building, and of your area',
    why: 'The way you always go may be blocked. Know a second one, and travel it once.',
    tasks: [
      { key: 'building', type: 'check', label: 'Know two ways out of your building', info: 'Walk both. Do not plan on the elevator.' },
      { key: 'main', type: 'text', label: 'Main route out', ask: 'The way you would leave your area. Emergency shows it when you have to go, so you do not have to think.' },
      { key: 'second', type: 'text', label: 'Second route out', ask: 'Emergency shows this one in case the main route is blocked.' },
      { key: 'tried', type: 'check', label: 'I have travelled the second route' },
      { key: 'gas', type: 'check', label: 'Have a way to travel', info: 'With a car, keep it at least half full or half charged. Without one, agree now with someone who could take you.' },
    ],
  },
  {
    id: 'groups',
    title: 'Join or set up your groups',
    minutes: 10,
    summary: 'You are ready. Now get ready together',
    why: 'People who know each other\'s plans find each other sooner, and share what they have.',
    tasks: [
      { key: 'first', type: 'check', label: 'Join a group, or start one', go: { label: 'Join or start a group', href: '/add' }, auto: 'group', sees: 'You are in a group' },
      { key: 'family', type: 'check', label: 'If you live with others, set up a Family group', go: { label: 'Start a Family group', href: '/new-group?kind=Family' }, auto: 'family', sees: 'You have a Family group', info: 'Everyone at home can then share one household plan: where you meet, who you call, and who picks up the kids or pets. If you live alone, tick this and move on.' },
      { key: 'near', type: 'check', label: 'Ask if there is a group where you live, work or study', info: 'Your street, building, school or workplace may have one. If not, you can start it.' },
    ],
  },

  {
    id: 'household',
    title: 'Say who is at home',
    minutes: 2,
    summary: 'Who lives here and who needs extra help',
    why: 'This shapes everything else: your kit, your plan and what the app shows you in an emergency.',
    home: true,
    tasks: [
      { key: 'people', type: 'number', label: 'How many people live here?' },
      { key: 'pets', type: 'choices', label: 'Any pets?', options: ['None', 'Dog', 'Cat', 'Livestock', 'Other'], none: 'None' },
      {
        key: 'needs',
        type: 'choices',
        label: 'Does anyone need extra help?',
        options: ['Mobility', 'Daily medication', 'Powered medical equipment', 'Young children', 'None'],
        none: 'None',
      },
    ],
  },
  {
    id: 'plan',
    title: 'Make your household plan',
    minutes: 5,
    summary: 'Where to meet and who to call',
    why: 'Phones may not work. Agree now on where you will meet and who everyone checks in with.',
    home: true,
    tasks: [
      { key: 'meet', type: 'text', label: 'Meeting place near home', ask: 'Emergency shows this place when you have to get out of the house, and it is in your plans.' },
      { key: 'meetFar', type: 'text', label: 'Meeting place outside your area', ask: 'For when you cannot stay near home. Emergency shows it when you have to leave the area.', info: 'Pick somewhere everyone knows that is unlikely to be affected by the same event, such as a relative\'s home or a library in the next town.' },
      { key: 'contact', type: 'text', label: 'Out-of-area contact (name and number)', ask: 'Everyone at home tells this person how they are, and asks about the others.', info: 'Long-distance calls and texts often get through when local lines are jammed. Choose someone far away who everyone in the household can check in with.' },
      { key: 'pickup', type: 'text', label: "Who picks up the kids or pets if you can't?", ask: 'You may not be able to get there yourself. It is in your plans.' },
    ],
  },
  {
    id: 'kit',
    title: 'Stock your household kit',
    minutes: 15,
    summary: 'For everyone at home, for 72 hours',
    why: 'One list for the whole home. Each person\'s own bag is a step in Getting ready.',
    home: true,
    tasks: 'kit',
  },
  {
    id: 'firesmart',
    title: 'Make your home fire-safe',
    minutes: 30,
    summary: 'The first 1.5 m around your house',
    why: 'Most homes lost to wildfire are lit by embers. Small jobs near the house make the biggest difference.',
    home: true,
    tasks: [
      { key: 'roof', type: 'check', label: 'Clear leaves and needles from roof and gutters' },
      { key: 'wood', type: 'check', label: 'Move firewood and propane 10 m from the house' },
      { key: 'zone', type: 'check', label: 'Nothing that burns within 1.5 m of the walls', info: 'Swap bark mulch for gravel, move planters, brooms, doormats and stacked wood away from the walls, and trim plants that touch the house.' },
      { key: 'vents', type: 'check', label: 'Screen vents and under decks', info: 'Use 3 mm metal mesh over vents and around the open space under decks so embers cannot blow in.' },
    ],
  },
];

export type Answers = Record<string, unknown>;

export function kitItems(household: Answers | undefined): string[] {
  const people = Math.max(1, Number(household?.people) || 1);
  const pets = ((household?.pets as string[]) ?? []).filter((p) => p !== 'None');
  const needs = (household?.needs as string[]) ?? [];
  const items = [
    `Water: ${people * 12} L (4 L per person per day)`,
    'Food that needs no cooking, 3 days',
    'Flashlight and spare batteries',
    'Battery or crank radio',
    'First aid kit',
    'Copies of ID and insurance papers',
    'Cash in small bills',
    'Phone charger and power bank',
    'N95 masks for smoke',
    'Change of clothes and sturdy shoes',
  ];
  if (needs.includes('Daily medication')) items.push('7 days of medication and a list of prescriptions');
  if (needs.includes('Young children')) items.push('Diapers, formula, a favourite toy');
  if (needs.includes('Powered medical equipment')) items.push('Backup battery for medical equipment');
  if (pets.length) items.push('Pet food, leash or carrier, vet records');
  return items;
}

/** One person's own list, in order. */
export const personal = (steps: Step[]) => steps.filter((s) => !s.home);

const HAS: Record<NonNullable<Task['only']>, (household: Answers) => boolean> = {
  pets: (h) => list(h.pets).some((p) => p !== 'None'),
  children: (h) => list(h.needs).includes('Young children'),
  power: (h) => list(h.needs).includes('Powered medical equipment'),
};
const list = (v: unknown) => (Array.isArray(v) ? (v as string[]) : []);

export function tasksFor(step: Step, all: Record<string, Answers>): Task[] {
  if (step.tasks !== 'kit') return step.tasks.filter((t) => !t.only || HAS[t.only](all.household ?? {}));
  return kitItems(all.household).map((label, i) => ({ key: `k${i}`, type: 'check' as const, label }));
}

/** Where a task's answer is kept: its step and key. */
export const keptAt = (step: Step, task: Task): [step: string, key: string] => (task.at ? (task.at.split('.') as [string, string]) : [step.id, task.key]);

const filled = (v: unknown) =>
  Array.isArray(v) ? v.length > 0 : v !== undefined && v !== null && v !== '' && v !== false;

export function progress(step: Step, all: Record<string, Answers>, seen: Seen[] = []) {
  const tasks = tasksFor(step, all);
  const done = tasks.filter((t) => {
    const [s, k] = keptAt(step, t);
    return filled(all[s]?.[k]) || (!!t.auto && seen.includes(t.auto));
  }).length;
  return { done, total: tasks.length, complete: done === tasks.length };
}
