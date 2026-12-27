// Guided setup for a group: one list of steps for each kind of group. Progress
// belongs to the group (see lib/core/setup.ts), and every member can read it,
// so nothing here may ask for the names of people who need help.
//
// Step and task keys are saved and shared between phones. Do not rename them.
import type { Facts, SetupRows } from '../lib/core/setup.ts';
import { sideOf } from '../lib/core/plans.ts';
import { FAMILY, FRIENDS, RELATIVES } from './setup-close.ts';
import { CITY, REGION } from './setup-civic.ts';
import { COMMUNITY, ORGANIZATION } from './setup-wide.ts';
import type { Who } from './plans';
import type { Help } from './steps';

/** Where a task gets done in the app. `:g` is the group. */
export const GO = {
  people: { label: 'See who is here', href: '/everyone?group=:g' },
  invite: { label: 'Invite people', href: '/invite?group=:g' },
  paper: { label: 'Add someone', href: '/paper?group=:g' },
  todo: { label: 'Open To do', href: '/todo?group=:g' },
  place: { label: 'Add a place', href: '/new-place?group=:g' },
  meeting: { label: 'Open Meetings', href: '/meetings?group=:g' },
  skills: { label: 'Add skills and tools', href: '/board?group=:g&tab=skill' },
  pantry: { label: 'Open the pantry', href: '/board?group=:g&tab=pantry' },
  lessons: { label: 'Write what you learned', href: '/lessons?group=:g' },
  practice: { label: 'Practise', href: '/practice?group=:g' },
  offers: { label: 'Add an offer', href: '/board?group=:g&tab=need' },
  buddies: { label: 'Open Buddies', href: '/board?group=:g&tab=buddy' },
  settings: { label: 'Open group settings', href: '/group-settings?group=:g' },
  group: { label: 'Open People', href: '/group-part?group=:g&part=people' },
  news: { label: 'Write to everyone', href: '/write-post?group=:g' },
  room: { label: 'Open the organizers’ room', href: '/room?group=:g' },
  trip: { label: 'Set a check-in time', href: '/timer' },
  plan: { label: 'Open your household plan', href: '/step/plan' },
  kit: { label: 'Open the household kit list', href: '/step/kit' },
  firesmart: { label: 'See what to do', href: '/step/firesmart' },
} as const;
/** The household's own pages. Only the family that lives here uses them, not a second one. */
export const AT_HOME: (keyof typeof GO)[] = ['plan', 'kit', 'firesmart'];
/** Where members do not see each other, these pages are not there. */
const SHARED_ONLY: (keyof typeof GO)[] = ['meeting', 'skills', 'pantry', 'offers', 'buddies', 'lessons'];
export const canGo = (go: keyof typeof GO, g: { broadcast: number }) => !g.broadcast || !SHARED_ONLY.includes(go);

export type SetupTask = Help & {
  key: string; label: string; type: 'check' | 'text' | 'choices'; options?: string[];
  /** Why a written answer is asked for. It stands under the question. */
  ask?: string;
  /** An example of an answer, shown until there is one. */
  eg?: string;
  /** The answer is also one of the basics in the Plans of these groups. */
  plans?: Who;
  /** The answer is also at the top of the group's page. */
  top?: boolean;
  go?: keyof typeof GO;
  /** Ticks itself when this is true. `sees` says what the app saw. */
  auto?: (f: Facts) => boolean; sees?: string;
  /** Comes back a year after it was done. */
  yearly?: boolean;
  /** Only for groups that gave one of these answers, to a question or another task. */
  only?: { of: string; is: string[] };
  /** Uses the regional link and note from this personal step ("warnings.regional"). */
  like?: string;
};
/** Who reads a written answer, and where. */
export const readBy = (task: SetupTask, kind: string) =>
  `Everyone in the group can read this: here, ${task.top ? 'at the top of the group’s page, ' : task.plans && task.plans === sideOf(kind) ? 'in Plans, ' : ''}and on the printed plan.`;
/** Asked when a group starts, and only where the answer changes the steps. */
export type Question = { key: string; label: string; options: string[]; many?: boolean; /** Asked on the setup page instead. */ later?: boolean };
/** The title stands alone on Home and on buttons, so it says what to do: “Form a planning team”, not “A planning team”. */
export type SetupStep = { id: string; title: string; minutes: number; summary: string; why: string; tasks: SetupTask[] };

const ON_PAPER = 'Keep the names on paper or in the organizers’ room, not here: everyone in the group can read this page. Ask each person first, and tell them who will see it.';

const BUILDING = { of: 'map.place', is: ['One building', 'Both'] };

const NEIGHBOURHOOD: SetupStep[] = [
  {
    id: 'team', title: 'Find two co-organizers', minutes: 15, summary: 'You do not have to do this alone',
    why: 'A small team keeps things going when someone is busy or away, and each of you knows different neighbours.',
    tasks: [
      { key: 'ask', type: 'check', label: 'Ask two people to organize with you', go: 'invite' },
      { key: 'organizers', type: 'check', label: 'Make them organizers in the app', go: 'people', auto: (f) => f.organizers >= 3, sees: 'This group has three organizers', info: 'Tap their name, then "Make an organizer too". They see these same steps and can carry on where you stop.' },
      { key: 'split', type: 'check', label: 'Share out the first few jobs', go: 'todo' },
    ],
  },
  {
    id: 'map', title: 'Map the homes', minutes: 30, summary: 'Which homes, and who may need help',
    why: 'Knowing who lives where, and who may need help leaving, is what responders wish every street had.',
    tasks: [
      { key: 'place', type: 'choices', label: 'What is it like here?', options: ['Houses', 'One building', 'Both'], info: 'This fits the steps to where you live. A building adds exits, shut-offs and shared rooms.' },
      { key: 'area', type: 'text', label: 'Which homes or streets are included?', ask: 'So everyone knows whether their home is in, and no home is left between two groups.', plans: 'hood', eg: 'e.g. Both sides of Cedar Street, from 1st to 4th' },
      { key: 'homes', type: 'check', label: 'List every home', yearly: true, info: 'A sketch on paper is enough: each home, and how to reach the people in it.' },
      { key: 'help', type: 'check', label: 'Ask who may need help', go: 'room', yearly: true, info: ON_PAPER },
      { key: 'exits', type: 'check', label: 'Know every exit and stairway, and who cannot use stairs', only: BUILDING, info: `Plan on the elevators being out. ${ON_PAPER}` },
      { key: 'shutoffs', type: 'check', label: 'Know where water, power and gas shut off, and who may do it', only: BUILDING, info: 'If anyone smells gas, everyone leaves first and calls from outside. Only a licensed gas contractor should turn gas back on.' },
      { key: 'rooms', type: 'text', label: 'Which shared rooms could we use?', ask: 'If homes are too cold, too hot or without power, people need somewhere to go inside.', eg: 'e.g. The lounge on the ground floor, and the laundry room', only: BUILDING },
    ],
  },
  {
    id: 'risks', title: 'Know the risks and alerts', minutes: 20, summary: 'What could happen here, and how you will hear',
    why: 'A street that knows its main dangers, and gets the warning early, has more time to help each other.',
    tasks: [
      { key: 'dangers', type: 'choices', label: 'What could happen here?', options: ['Wildfire', 'Smoke', 'Flood', 'Landslide', 'Earthquake', 'Winter storm', 'Extreme heat', 'Long power outage'] },
      { key: 'program', type: 'check', label: 'Ask the local emergency program how alerts will arrive', info: 'Your municipality, regional district or First Nation has one. Ask what they will do for your street in the first three days, and what they will not.' },
      { key: 'signup', type: 'check', label: 'Help everyone sign up for local alerts', yearly: true, like: 'warnings.regional' },
      { key: 'fire', type: 'check', label: 'Ask about a wildfire assessment for the neighbourhood', like: 'firesmart.assessment', info: 'Many fire services and regional districts will walk the street with you and say what to clear first. Not at risk of wildfire? Choose "Not for us".' },
    ],
  },
  {
    id: 'meet', title: 'Host a first get-together', minutes: 60, summary: 'Food, a short talk, and everyone joins',
    why: 'People prepare when their neighbours do. A relaxed gathering does more than any flyer.',
    tasks: [
      { key: 'date', type: 'check', label: 'Pick a date and a place', go: 'meeting', auto: (f) => f.meetings >= 1, sees: 'A meeting is planned' },
      { key: 'invite', type: 'check', label: 'Invite every home on your list', info: 'Knock on doors. A note under the door is a good second try.' },
      { key: 'join', type: 'check', label: 'Everyone joins, in the app or on paper', go: 'invite', info: 'Print the poster from Invite people, or let people scan the code on your phone. Add anyone without a smartphone yourself.' },
      { key: 'held', type: 'check', label: 'Hold the get-together', auto: (f) => f.met >= 1, sees: 'Your meeting has taken place' },
      { key: 'next', type: 'check', label: 'Set the date for the next one', go: 'meeting', auto: (f) => f.meetings >= 2, sees: 'A second meeting is planned' },
    ],
  },
  {
    id: 'tree', title: 'Decide who checks on whom', minutes: 20, summary: 'So nobody is forgotten',
    why: 'In an emergency, two or three names each means everyone is looked for, even with no phone signal.',
    tasks: [
      { key: 'pairs', type: 'check', label: 'Everyone knows the two or three neighbours they check on', go: 'people', yearly: true, info: 'The app suggests who checks on whom at the bottom of that page.' },
      { key: 'buddy', type: 'check', label: 'Everyone without a smartphone has a buddy and a paper plan card', go: 'paper', yearly: true },
      { key: 'near', type: 'check', label: 'Choose a meeting spot nearby', go: 'place', auto: (f) => f.meetingPlaces >= 1, sees: 'A meeting place is saved', info: 'Somewhere everyone passes, like the mailboxes. Check on your own household first, then go there if it is safe.' },
      { key: 'far', type: 'check', label: 'Choose one farther away, in case you cannot stay', go: 'place', auto: (f) => f.meetingPlaces >= 2, sees: 'Two meeting places are saved' },
      { key: 'contacts', type: 'check', label: 'Every home has the contact list on paper', yearly: true },
    ],
  },
  {
    id: 'skills', title: 'List skills, tools and jobs', minutes: 30, summary: 'What you already have, and who does what',
    why: 'Most of what a street needs in the first days is already on the street. Write it down before you need it.',
    tasks: [
      { key: 'list', type: 'check', label: 'List skills and tools together', go: 'skills', auto: (f) => f.skills >= 3, sees: 'Your list has three or more', info: 'First aid, generators, chainsaws, radios, trucks, spare rooms, languages.' },
      { key: 'people', type: 'text', label: 'Who will organize checking on people?', ask: 'Someone has to start it. Agree now, so that nobody waits for somebody else.' },
      { key: 'utilities', type: 'text', label: 'Who will look at water, power and gas?', ask: 'One leak can harm every home. Choose people who know where things shut off.' },
      { key: 'info', type: 'text', label: 'Who will gather and pass on information?', ask: 'With one person to go to, news is checked before it is passed on.' },
      { key: 'cleanup', type: 'text', label: 'Who will lead fixing and cleaning up?', ask: 'Work goes faster, and more safely, when one person keeps track of who is doing what.', info: 'Volunteers are not first responders. Everyone follows official instructions, and nobody takes risks to do a job.' },
    ],
  },
  {
    id: 'pantry', title: 'Pool food and supplies', minutes: 45, summary: 'Shared, and rotated so nothing goes to waste',
    why: 'A shared store means families who could not afford a full kit are still covered, and it costs everyone less.',
    tasks: [
      { key: 'where', type: 'text', label: 'Where will the shared supplies be kept?', ask: 'People can only use what they can find, perhaps in the dark and with no phone signal.' },
      { key: 'keys', type: 'text', label: 'Who can open it?', ask: 'If only one person has the key and they are away, nobody can get in. Two or three is safer.' },
      { key: 'water', type: 'check', label: 'Water for everyone for 3 days', yearly: true, info: 'Four litres for each person for each day.' },
      { key: 'food', type: 'check', label: 'Food that needs no cooking, with special diets covered', yearly: true },
      { key: 'dates', type: 'check', label: 'Write down what you have, with use-by dates', go: 'pantry', auto: (f) => f.dated >= 1, sees: 'Your pantry has dates', info: 'The app reminds you before things expire. Give them to the food bank and restock.' },
    ],
  },
  {
    id: 'practice', title: 'Practise and keep going', minutes: 45, summary: 'A short drill, then talk it through',
    why: 'Practice turns a plan into a habit. Afterwards, fix what did not work and celebrate what did.',
    tasks: [
      { key: 'drill', type: 'check', label: 'Run a practice together', go: 'practice', auto: (f) => f.drills >= 1, sees: 'You practised in the last year', yearly: true },
      { key: 'airplane', type: 'check', label: 'Try a check-in with half the phones in airplane mode', yearly: true, info: 'Their answers wait on their phones. Watch them arrive when airplane mode goes off.' },
      { key: 'talk', type: 'check', label: 'Talk through your most likely danger', yearly: true },
      { key: 'review', type: 'check', label: 'Write down what to improve', go: 'lessons', yearly: true },
      { key: 'welcome', type: 'check', label: 'Welcome neighbours who moved in', yearly: true },
    ],
  },
];

export type Setup = { title: string; steps: SetupStep[]; questions?: Question[] };
const STREET = 'One street or building';
export const SEVERAL = 'Several communities';
export const SETUPS: Record<string, Setup | undefined> = {
  Family: { title: 'Get your family ready', steps: FAMILY, questions: [{ key: 'about.has', label: 'Who is at home?', options: ['Children', 'Pets', 'Someone who needs extra help'], many: true }] },
  'Extended family': { title: 'Get your relatives ready', steps: RELATIVES },
  Friends: { title: 'Look out for each other', steps: FRIENDS },
  Neighbourhood: { title: 'Organize your neighbourhood', steps: NEIGHBOURHOOD, questions: [{ key: 'map.place', label: 'What is it like here?', options: ['Houses', 'One building', 'Both'] }] },
  Community: { title: 'Organize your community', steps: COMMUNITY, questions: [{ key: 'about.steps', label: 'What does this group cover?', options: ['A whole community', STREET], later: true }] },
  Organization: { title: 'Get your organization ready', steps: ORGANIZATION, questions: [
    { key: 'about.who', label: 'Who works here?', options: ['Staff', 'Volunteers', 'Both'] },
    { key: 'about.sites', label: 'How many sites?', options: ['One', 'Several'] },
  ] },
  'City or region': { title: 'Get your city ready', steps: CITY, questions: [{ key: 'about.area', label: 'What does this group cover?', options: ['One city or town', SEVERAL], later: true }] },
};
const said = (rows: SetupRows, key: string, answer: string) => Array.isArray(rows[key]?.v) && (rows[key].v as string[]).includes(answer);
/** The steps that fit a group. A community group that is really one street can use the neighbourhood's, and a region has its own. */
export function setupOf(g: { kind: string } | null, rows: SetupRows): Setup | undefined {
  if (g?.kind === 'Community' && usesStreet(rows)) return { ...SETUPS.Neighbourhood!, questions: SETUPS.Community!.questions };
  if (g?.kind === 'City or region' && said(rows, 'about.area', SEVERAL)) return { ...SETUPS[g.kind]!, title: 'Get your region ready', steps: REGION };
  return g ? SETUPS[g.kind] : undefined;
}
const usesStreet = (rows: SetupRows) => said(rows, 'about.steps', STREET);
export const AS_STREET = { 'about.steps': [STREET] };
