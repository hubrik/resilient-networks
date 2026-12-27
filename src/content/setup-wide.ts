// Guided setup for a community and for an organization. Organization follows the order of
// PreparedBC's small business guide (read December 2026). Community is our own draft.
// Both need a review by someone who does this work before release.
import type { SetupStep } from './setup';

const NO_NAMES = 'Write down places and who will reach them, never personal details. Everyone in the group can read this page.';

export const COMMUNITY: SetupStep[] = [
  {
    id: 'team', title: 'Form an organizing team', minutes: 30, summary: 'One person from each part of the community',
    why: 'People listen to someone they already know, so the team should look like the community.',
    tasks: [
      { key: 'parts', type: 'check', label: 'Ask one person from each part of the community', go: 'invite', info: 'Different ages, areas, languages, faiths and clubs.' },
      { key: 'organizers', type: 'check', label: 'Make them organizers in the app', go: 'people', auto: (f) => f.organizers >= 3, sees: 'This group has three organizers', info: 'Tap their name, then “Make an organizer too”.' },
      { key: 'decide', type: 'check', label: 'Agree who decides what' },
      { key: 'monthly', type: 'check', label: 'Meet once a month at first', go: 'meeting', auto: (f) => f.meetings >= 1, sees: 'A meeting is planned' },
    ],
  },
  {
    id: 'link', title: 'Link the neighbourhoods', minutes: 30, summary: 'Which groups exist, and where there are none',
    why: 'Neighbours reach each other first. The community’s job is to make sure every street has someone.',
    tasks: [
      { key: 'groups', type: 'check', label: 'List the neighbourhood groups that exist', yearly: true },
      { key: 'gaps', type: 'check', label: 'Find the areas with none' },
      { key: 'start', type: 'check', label: 'Help one new neighbourhood start', info: 'Show someone there how to start a Neighbourhood group in this app. It has its own steps.' },
    ],
  },
  {
    id: 'program', title: 'Meet the emergency program', minutes: 60, summary: 'What they will do, and what they will not',
    why: 'The time to meet the people in charge is before you need them.',
    tasks: [
      { key: 'local', type: 'check', label: 'Meet your local emergency program', info: 'Your municipality, regional district or First Nation has one.' },
      { key: 'nations', type: 'check', label: 'Meet neighbouring First Nations and communities' },
      { key: 'limits', type: 'check', label: 'Ask what they will do in the first three days, and what they will not' },
      { key: 'contacts', type: 'check', label: 'Swap contacts, and test them', yearly: true },
      { key: 'signup', type: 'check', label: 'Help people sign up for local alerts', yearly: true, like: 'warnings.regional' },
    ],
  },
  {
    id: 'hall', title: 'Choose a gathering place', minutes: 45, summary: 'Where people go when homes are cold or dark',
    why: 'One known place, open and warm, does more than a hundred messages.',
    tasks: [
      { key: 'choose', type: 'check', label: 'Choose a hall or other building', go: 'place', auto: (f) => f.meetingPlaces >= 1, sees: 'A meeting place is saved', info: 'Ask whoever owns it, and ask the emergency program how it fits with official reception centres.' },
      { key: 'works', type: 'check', label: 'Check power, water, heat, toilets and access', yearly: true, info: 'What still works in an outage? Can someone in a wheelchair get in?' },
      { key: 'keys', type: 'check', label: 'Two people can open it, day or night', yearly: true },
    ],
  },
  {
    id: 'missed', title: 'Plan for people who could be missed', minutes: 30, summary: 'Care homes, camps, farms, visitors',
    why: 'Those hardest to reach are the ones most often left out of a plan.',
    tasks: [
      { key: 'places', type: 'check', label: 'List care homes, camps, farms, and places visitors stay', info: NO_NAMES },
      { key: 'reach', type: 'check', label: 'Name someone to reach each one', go: 'todo', yearly: true },
      { key: 'offline', type: 'check', label: 'Plan how to reach people without phones', info: 'Door to door, a notice board, or a neighbour who passes it on.' },
    ],
  },
  {
    id: 'jobs', title: 'Find volunteers for each job', minutes: 45, summary: 'Two people for each job',
    why: 'People want to help. A clear job lets them start at once.',
    tasks: [
      { key: 'check', type: 'text', label: 'Which two people will organize checking on others?', ask: 'With two people, it still gets done when one of them is away.' },
      { key: 'hall', type: 'text', label: 'Which two will run the gathering place?', ask: 'Someone has to open the doors, and know who is inside.' },
      { key: 'news', type: 'text', label: 'Which two will gather and pass on information?', ask: 'With two people to go to, news is checked before it is passed on.' },
      { key: 'supplies', type: 'text', label: 'Which two will look after food and supplies?', ask: 'Food and supplies last longer when someone keeps track of them.' },
      { key: 'training', type: 'check', label: 'Arrange first aid and radio training', yearly: true, info: 'Volunteers are not first responders. Everyone follows official instructions, and nobody takes risks to do a job.' },
    ],
  },
  {
    id: 'news', title: 'Plan for news with no internet', minutes: 20, summary: 'A board, a radio, or people on foot',
    why: 'When phones are out, rumours travel faster than facts.',
    tasks: [
      { key: 'board', type: 'text', label: 'Where is the notice board, and when is it updated?', ask: 'When phones are out, people need to know where to look, and when it is worth going.', plans: 'area', eg: 'e.g. Outside the general store, at 9 am and 5 pm' },
      { key: 'carry', type: 'check', label: 'Agree how news travels without phones', info: 'Radios, runners, or a set time to meet at the hall.' },
      { key: 'post', type: 'check', label: 'Agree who may post news for everyone' },
    ],
  },
  {
    id: 'practice', title: 'Practise together', minutes: 120, summary: 'Two hours at the hall, then talk it through',
    why: 'You find out what does not work while there is still time to fix it.',
    tasks: [
      { key: 'drill', type: 'check', label: 'Run a two-hour exercise at the hall', go: 'practice', auto: (f) => f.drills >= 1, sees: 'You practised in the last year', yearly: true },
      { key: 'review', type: 'check', label: 'Review it together, and write down what to improve', go: 'lessons', yearly: true },
      { key: 'next', type: 'check', label: 'Set the date for the next one', go: 'meeting', yearly: true },
    ],
  },
];

export const ORGANIZATION: SetupStep[] = [
  {
    id: 'lead', title: 'Choose a lead and a stand-in', minutes: 10, summary: 'Who decides, and who if they are away',
    why: 'In the first hour, people need to know whose word counts.',
    tasks: [
      { key: 'two', type: 'check', label: 'Name a lead, and someone who can act for them', go: 'people', auto: (f) => f.organizers >= 2, sees: 'This group has two organizers', info: 'Invite them, then tap their name and choose “Make an organizer too”.' },
      { key: 'told', type: 'check', label: 'Tell everyone who they are', go: 'news', yearly: true },
    ],
  },
  {
    id: 'work', title: 'List the work that must go on', minutes: 45, summary: 'What cannot stop, and who can do it',
    why: 'You cannot protect everything. Decide now what comes first.',
    tasks: [
      { key: 'list', type: 'check', label: 'List what cannot stop, and for how long it could wait' },
      { key: 'fewest', type: 'check', label: 'Work out the fewest people you need' },
      { key: 'cover', type: 'check', label: 'At least two people can do each of those jobs', yearly: true },
    ],
  },
  {
    id: 'risks', title: 'Check for risks where you work', minutes: 45, summary: 'Walk through, and fix what you can',
    why: 'Most injuries come from things that fall, block a door or catch fire. Many are easy to fix.',
    tasks: [
      { key: 'dangers', type: 'choices', label: 'What could happen here?', options: ['Wildfire', 'Smoke', 'Flood', 'Landslide', 'Earthquake', 'Winter storm', 'Extreme heat', 'Long power outage', 'Internet outage', 'Cyber attack'] },
      { key: 'walk', type: 'check', label: 'Walk through and fix hazards', yearly: true },
      { key: 'sites', type: 'check', label: 'Do the same at every other site', only: { of: 'about.sites', is: ['Several'] }, yearly: true },
      { key: 'signup', type: 'check', label: 'Sign up for local alerts', like: 'warnings.regional' },
    ],
  },
  {
    id: 'reach', title: 'Reach everyone', minutes: 30, summary: 'One way to tell everyone, and a backup',
    why: 'People should not have to guess whether to come in.',
    tasks: [
      { key: 'invite', type: 'check', label: 'Invite people to this group', go: 'invite', auto: (f) => f.members >= 3, sees: 'Three people are here', info: 'Joining is each person’s choice, and so is each check-in. Keep another way to reach people who do not join.' },
      { key: 'list', type: 'check', label: 'Keep a contact list on paper: people, clients and suppliers', yearly: true, info: 'Keep it somewhere locked, with a copy away from the building.' },
      { key: 'stay', type: 'check', label: 'Agree how you will tell people to stay home', yearly: true },
      { key: 'volunteers', type: 'check', label: 'Decide who calls the volunteers, and what they should not do', only: { of: 'about.who', is: ['Volunteers', 'Both'] } },
    ],
  },
  {
    id: 'out', title: 'Get people out safely', minutes: 45, summary: 'Exits, a meeting point, and who helps',
    why: 'Everyone leaves faster when they have walked the way once.',
    tasks: [
      { key: 'point', type: 'check', label: 'Choose a meeting point outside', go: 'place', auto: (f) => f.meetingPlaces >= 1, sees: 'A meeting place is saved' },
      { key: 'exits', type: 'check', label: 'Keep exits clear, and show everyone two ways out', yearly: true },
      { key: 'help', type: 'check', label: 'Agree with anyone who needs help how they will get out', info: 'Ask in private, and do not write names here. Everyone in the group can read this page.' },
      { key: 'inside', type: 'check', label: 'Know where to shelter inside', info: 'For smoke, a storm, or danger outside.' },
      { key: 'shutoffs', type: 'check', label: 'Know the shut-offs, and who may use them', info: 'If anyone smells gas, everyone leaves first and calls from outside. Only a licensed gas contractor should turn gas back on.' },
      { key: 'firstaid', type: 'check', label: 'Have first aiders and a kit on every shift', yearly: true, info: 'Your workplace safety regulator sets the minimum.' },
    ],
  },
  {
    id: 'elsewhere', title: 'Plan to keep working elsewhere', minutes: 60, summary: 'If the building is closed',
    why: 'A closed door should not mean a closed organization.',
    tasks: [
      { key: 'backups', type: 'check', label: 'Keep backups away from the building, and test one', yearly: true },
      { key: 'place', type: 'text', label: 'Where else could you work?', ask: 'If the building is closed, people know where to go instead.', plans: 'work' },
      { key: 'suppliers', type: 'check', label: 'Know a second supplier for what you cannot do without' },
      { key: 'pay', type: 'check', label: 'Make sure people can still be paid', only: { of: 'about.who', is: ['Staff', 'Both'] } },
      { key: 'insurance', type: 'check', label: 'Ask your insurer what is covered', yearly: true, info: 'Flood, earthquake, evacuation, and lost income are often separate.' },
    ],
  },
  {
    id: 'supplies', title: 'Stock supplies on site', minutes: 30, summary: 'For the people who are usually there',
    why: 'People may have to stay for hours, or overnight.',
    tasks: [
      { key: 'water', type: 'check', label: 'Water and food for the people usually there', yearly: true },
      { key: 'kit', type: 'check', label: 'First aid kit, lights and a radio', yearly: true },
      { key: 'dates', type: 'check', label: 'Write down use-by dates, and who checks them', go: 'pantry', auto: (f) => f.dated >= 1, sees: 'Your supplies have dates', yearly: true },
    ],
  },
  {
    id: 'practice', title: 'Practise and review', minutes: 45, summary: 'A drill, then what to change',
    why: 'A plan nobody has tried is only a document.',
    tasks: [
      { key: 'drill', type: 'check', label: 'Run a drill', go: 'practice', auto: (f) => f.drills >= 1, sees: 'You practised in the last year', yearly: true },
      { key: 'review', type: 'check', label: 'Talk about what failed, and update the plan', yearly: true },
      { key: 'train', type: 'check', label: 'Show new people what to do', yearly: true },
    ],
  },
];
