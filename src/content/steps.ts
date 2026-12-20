// Guided preparation path. This is the general version that works anywhere.
// Region packs (regions.ts) add local wording, how-to notes and links on top.

export type Link = { label: string; url: string };
/** Optional help for a task: a short how-to and a link, opened from the (i) button. */
export type Help = { info?: string; link?: Link };

export type Task = Help &
  (
    | { key: string; type: 'check'; label: string }
    | { key: string; type: 'text'; label: string }
    | { key: string; type: 'number'; label: string }
    | { key: string; type: 'choices'; label: string; options: string[]; none?: string }
  );

export type Step = {
  id: string;
  title: string;
  minutes: number;
  summary: string;
  why: string;
  /** Optional link shown with the step's introduction. */
  link?: Link;
  /** 'kit' means the tasks are built from the household's answers. */
  tasks: Task[] | 'kit';
};

export const STEPS: Step[] = [
  {
    id: 'household',
    title: 'Your household',
    minutes: 2,
    summary: 'Who lives here and who needs extra help',
    why: 'This shapes everything else: your kit, your plan and what the app shows you in an emergency.',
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
    id: 'warnings',
    title: 'Get the warnings',
    minutes: 3,
    summary: 'So you hear about danger early',
    why: 'Warnings can come fast and cell signal can drop. Have more than one way to hear them.',
    tasks: [
      {
        key: 'regional', type: 'check', label: "Sign up for your local government's emergency alerts",
        info: 'Most local governments send evacuation alerts and orders by text, phone call or app. Search for your town or district name plus "emergency alerts" and register every phone in the house.',
      },
      {
        key: 'eibc', type: 'check', label: 'Save your official emergency information page',
        info: 'Find the government page that posts verified emergency updates for your area and add it to your home screen, so you are not relying on social media.',
      },
      {
        key: 'radio', type: 'check', label: 'Know your local radio station for updates',
        info: 'Radio keeps working when cell towers and internet are down. Write the frequency on your kit and keep a battery or crank radio in it.',
      },
      {
        key: 'offline', type: 'check', label: "Download this area's offline maps and guides",
        info: 'In your maps app, search for your area and choose "Download offline map". This app already keeps its guides on your phone.',
      },
    ],
  },
  {
    id: 'kit',
    title: 'Grab-and-go kit',
    minutes: 15,
    summary: 'Enough for 72 hours, in one bag',
    why: 'If you are told to leave, you may have minutes. One bag by the door means nothing to think about.',
    tasks: 'kit',
  },
  {
    id: 'plan',
    title: 'Household plan',
    minutes: 5,
    summary: 'Where to meet and who to call',
    why: 'Phones may not work. Agree now on where you will meet and who everyone checks in with.',
    tasks: [
      { key: 'meet', type: 'text', label: 'Meeting place near home' },
      { key: 'meetFar', type: 'text', label: 'Meeting place outside your area', info: 'Pick somewhere everyone knows that is unlikely to be affected by the same event, such as a relative\'s home or a library in the next town.' },
      { key: 'contact', type: 'text', label: 'Out-of-area contact (name and number)', info: 'Long-distance calls and texts often get through when local lines are jammed. Choose someone far away who everyone in the household can check in with.' },
      { key: 'pickup', type: 'text', label: "Who picks up the kids or pets if you can't?" },
    ],
  },
  {
    id: 'routes',
    title: 'Two ways out',
    minutes: 20,
    summary: 'Know your routes before you need them',
    why: 'Many communities have one main road. Know a second way, and travel it once.',
    tasks: [
      { key: 'main', type: 'text', label: 'Main route out' },
      { key: 'second', type: 'text', label: 'Second route out' },
      { key: 'tried', type: 'check', label: 'I have driven or walked the second route' },
      { key: 'gas', type: 'check', label: 'Keep the gas tank at least half full in fire season' },
    ],
  },
  {
    id: 'firesmart',
    title: 'Fire-safe home',
    minutes: 30,
    summary: 'The first 1.5 m around your house',
    why: 'Most homes lost to wildfire are lit by embers. Small jobs near the house make the biggest difference.',
    tasks: [
      { key: 'roof', type: 'check', label: 'Clear leaves and needles from roof and gutters' },
      { key: 'wood', type: 'check', label: 'Move firewood and propane 10 m from the house' },
      { key: 'zone', type: 'check', label: 'Nothing that burns within 1.5 m of the walls', info: 'Swap bark mulch for gravel, move planters, brooms, doormats and stacked wood away from the walls, and trim plants that touch the house.' },
      { key: 'vents', type: 'check', label: 'Screen vents and under decks', info: 'Use 3 mm metal mesh over vents and around the open space under decks so embers cannot blow in.' },
    ],
  },
  {
    id: 'people',
    title: 'Your people',
    minutes: 10,
    summary: 'The first help is usually next door',
    why: 'In a disaster, neighbours reach you long before responders do. Add them in My people so check-ins happen by themselves.',
    tasks: [
      { key: 'family', type: 'check', label: 'Add family and your out-of-area contact to My people' },
      { key: 'neighbours', type: 'check', label: 'Add at least 3 neighbours' },
      { key: 'whoNeeds', type: 'check', label: 'Know who nearby may need help leaving' },
      { key: 'buddy', type: 'check', label: 'Agree who checks on whom' },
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

export function tasksFor(step: Step, all: Record<string, Answers>): Task[] {
  if (step.tasks !== 'kit') return step.tasks;
  return kitItems(all.household).map((label, i) => ({ key: `k${i}`, type: 'check' as const, label }));
}

const filled = (v: unknown) =>
  Array.isArray(v) ? v.length > 0 : v !== undefined && v !== null && v !== '' && v !== false;

export function progress(step: Step, all: Record<string, Answers>) {
  const tasks = tasksFor(step, all);
  const a = all[step.id] ?? {};
  const done = tasks.filter((t) => filled(a[t.key])).length;
  return { done, total: tasks.length, complete: done === tasks.length };
}
