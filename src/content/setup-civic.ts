// Guided setup for a city and for a region. Our own draft: it needs a review by an emergency program before release.
// In these groups members do not see each other, but everyone can read the steps, so nothing here asks for personal
// details. Names and numbers belong in the organizers' room.
import type { SetupStep } from './setup';

const IN_ROOM = 'Everyone in the group can read this page. Keep names and phone numbers in the organizers’ room.';

export const CITY: SetupStep[] = [
  {
    id: 'lead', title: 'Decide who runs this', minutes: 30, summary: 'The local government or residents, and what for',
    why: 'People trust a group when they know who is behind it, and what it will and will not do.',
    tasks: [
      { key: 'who', type: 'choices', label: 'Who runs this group?', options: ['The local government', 'Residents', 'Both together'] },
      { key: 'program', type: 'check', label: 'Meet the emergency program, and name one contact there', go: 'room', yearly: true, info: IN_ROOM },
      { key: 'purpose', type: 'text', label: 'What is this group for, and what is it not for?', ask: 'So people know what to count on this group for, and where else to turn. It never replaces official alerts or 911, so say that too.', top: true, eg: 'e.g. For local news, and for helping neighbourhoods prepare. Not for emergencies: call 911, and follow official alerts.' },
    ],
  },
  {
    id: 'team', title: 'Form a planning team', minutes: 60, summary: 'Fire, health, schools, First Nations and more',
    why: 'A plan made without the people it is about leaves them out when it matters.',
    tasks: [
      { key: 'ask', type: 'check', label: 'Invite the people who should plan with you', go: 'invite', info: 'Fire, health, schools, social services, utilities, First Nations and disability groups. Ask each how they want to take part.' },
      { key: 'organizers', type: 'check', label: 'Make them organizers in the app', go: 'people', auto: (f) => f.organizers >= 3, sees: 'This group has three organizers', info: 'Tap their name, then “Make an organizer too”.' },
      { key: 'standins', type: 'check', label: 'Name a stand-in for each of them', go: 'room', yearly: true, info: IN_ROOM },
      { key: 'room', type: 'check', label: 'Let them into the organizers’ room', go: 'room', info: 'A private place for drafts and planning notes. Members cannot read it.' },
    ],
  },
  {
    id: 'risks', title: 'List the risks here', minutes: 45, summary: 'What could happen, and the three to plan for',
    why: 'A plan for everything is a plan for nothing. Three real dangers are enough to start.',
    tasks: [
      { key: 'official', type: 'check', label: 'Read the official risk assessment', info: 'Ask the emergency program for it.' },
      { key: 'residents', type: 'check', label: 'Ask residents what they have seen happen', info: 'Older residents, farmers and road crews often know which places flood first.' },
      { key: 'dangers', type: 'choices', label: 'Which three will you plan for first?', options: ['Wildfire', 'Smoke', 'Flood', 'Landslide', 'Earthquake', 'Winter storm', 'Extreme heat', 'Long power outage', 'Water shortage', 'Chemical spill'] },
    ],
  },
  {
    id: 'hoods', title: 'Map neighbourhoods and gaps', minutes: 45, summary: 'Which areas have a group, and which have none',
    why: 'Neighbours reach each other first. The city’s job is to make sure every area has someone.',
    tasks: [
      { key: 'list', type: 'check', label: 'List the neighbourhood and community groups', yearly: true },
      { key: 'gaps', type: 'text', label: 'Which areas have none?', ask: 'These are the areas where nobody would be checking on people. The next task is to help two of them start.' },
      { key: 'start', type: 'check', label: 'Pick two areas, and help each one start', info: 'Show someone there how to start a Neighbourhood group in this app. It has its own steps.' },
    ],
  },
  {
    id: 'places', title: 'Choose places people can go', minutes: 45, summary: 'Reception centres, cool rooms, clean air, water',
    why: 'People go where they already know to go. Tell them before they need it.',
    tasks: [
      { key: 'save', type: 'check', label: 'Save the places on the map', go: 'place', auto: (f) => f.places >= 3, sees: 'Three places are saved', info: 'Reception centres, cooling and clean-air rooms, water, and open areas to meet. Ask the emergency program first which ones it would open.' },
      { key: 'confirm', type: 'check', label: 'Decide who confirms that each one is open', go: 'room', yearly: true, info: IN_ROOM },
      { key: 'access', type: 'check', label: 'Check that people can get in with a wheelchair, and with pets', yearly: true },
    ],
  },
  {
    id: 'news', title: 'Plan how news goes out', minutes: 45, summary: 'Who writes, who approves, and in which languages',
    why: 'In the first hour there is no time to agree on wording. Agree now.',
    tasks: [
      { key: 'who', type: 'check', label: 'Agree who may post, and who approves it', go: 'room', yearly: true, info: 'Keep a post in the organizers’ room until it is approved.' },
      { key: 'wording', type: 'check', label: 'Write the first messages ahead of time', go: 'news', info: 'Never write evacuation orders here. People see those in Official alerts, in the agency’s own words.' },
      { key: 'languages', type: 'text', label: 'Which languages do people here read?', ask: 'So that news and alerts go out in words people can read.' },
      { key: 'offline', type: 'check', label: 'Plan for no internet', info: 'Radio, notice boards, and people who carry news to each area.' },
      { key: 'signup', type: 'check', label: 'Tell people how to sign up for local alerts', go: 'news', yearly: true, like: 'warnings.regional' },
    ],
  },
  {
    id: 'risk', title: 'Plan for people at higher risk', minutes: 60, summary: 'Through the agencies that already know them',
    why: 'Older people, and people who rely on power or medicine, are often the first to be in danger.',
    tasks: [
      { key: 'agencies', type: 'check', label: 'Meet the agencies that already know them', yearly: true, info: 'Home care, health clinics, shelters and disability groups. They keep the names, so you do not need a list of your own.' },
      { key: 'transport', type: 'check', label: 'Plan transport for people who cannot drive', yearly: true },
      { key: 'power', type: 'check', label: 'Plan for medicine, and for equipment that needs power', yearly: true },
    ],
  },
  {
    id: 'exercise', title: 'Run an exercise and review it', minutes: 120, summary: 'Around a table first, then with neighbourhoods',
    why: 'It costs little to find a mistake at a table, and a lot to find it on the day.',
    tasks: [
      { key: 'table', type: 'check', label: 'Talk through one danger around a table', yearly: true },
      { key: 'drill', type: 'check', label: 'Run a practice with neighbourhoods', go: 'practice', auto: (f) => f.drills >= 1, sees: 'You practised in the last year', yearly: true },
      { key: 'publish', type: 'check', label: 'Tell everyone what will change', go: 'news', yearly: true },
    ],
  },
];

export const REGION: SetupStep[] = [
  {
    id: 'who', title: 'Decide who is part of it', minutes: 60, summary: 'Local governments and First Nations',
    why: 'Each community decides for itself. Ask how they want to take part before deciding anything for them.',
    tasks: [
      { key: 'list', type: 'check', label: 'List the local governments and First Nations', yearly: true },
      { key: 'ask', type: 'check', label: 'Ask each how they want to take part' },
      { key: 'host', type: 'text', label: 'Who hosts the group?', ask: 'Someone has to call the meetings and keep the list. Everyone should know who to ask.' },
    ],
  },
  {
    id: 'contacts', title: 'Name a contact for each community', minutes: 45, summary: 'A name, a stand-in, and tested numbers',
    why: 'On the day, one call to the right person is worth more than a long list.',
    tasks: [
      { key: 'names', type: 'check', label: 'Get a name and a stand-in for each community', go: 'room', yearly: true, info: IN_ROOM },
      { key: 'organizers', type: 'check', label: 'Invite them, and make them organizers', go: 'invite', auto: (f) => f.organizers >= 3, sees: 'This group has three organizers' },
      { key: 'test', type: 'check', label: 'Test every number', yearly: true },
    ],
  },
  {
    id: 'risks', title: 'List the risks you share', minutes: 45, summary: 'What crosses from one community to the next',
    why: 'Fires, floods and closed roads do not stop at a boundary.',
    tasks: [
      { key: 'dangers', type: 'choices', label: 'What could hit several communities at once?', options: ['Wildfire', 'Smoke', 'Flood', 'Landslide', 'Earthquake', 'Winter storm', 'Extreme heat', 'Long power outage', 'Highway closure'] },
      { key: 'oneroad', type: 'text', label: 'Which communities have only one road in?', ask: 'If that road closes, they are cut off. They need supplies, and a plan for help, before the others do.' },
    ],
  },
  {
    id: 'lend', title: 'List help you can lend', minutes: 60, summary: 'What each place has, and what it would need',
    why: 'It is easier to ask for help when both sides agreed on it beforehand.',
    tasks: [
      { key: 'have', type: 'check', label: 'List what each community can lend', yearly: true, info: 'People, pumps, generators, buses, halls.' },
      { key: 'need', type: 'check', label: 'List what each would need' },
      { key: 'agreements', type: 'check', label: 'Find the agreements that already exist', info: 'Ask each local government about mutual aid. Know who can say yes, and who pays.' },
    ],
  },
  {
    id: 'routes', title: 'Agree on routes and host towns', minutes: 60, summary: 'Ways out, and where people can stay',
    why: 'When a whole town has to leave, everyone needs to know where the others can take them in.',
    tasks: [
      { key: 'routes', type: 'text', label: 'What are the main routes, and the other ways out?', ask: 'When a road is closed, everyone needs the same second choice.' },
      { key: 'hosts', type: 'text', label: 'Which towns can host people, and how many?', ask: 'So people know where they would be welcome, before a whole town has to leave.' },
      { key: 'places', type: 'check', label: 'Save the reception centres and other places', go: 'place', auto: (f) => f.places >= 1, sees: 'Places are saved' },
      { key: 'transport', type: 'check', label: 'Plan transport for people without cars', yearly: true },
    ],
  },
  {
    id: 'message', title: 'Agree on one clear message', minutes: 45, summary: 'Who speaks for what',
    why: 'Two communities saying different things is how rumours start.',
    tasks: [
      { key: 'who', type: 'check', label: 'Agree who speaks for what', yearly: true },
      { key: 'wording', type: 'check', label: 'Write shared wording ahead of time', go: 'news', info: 'Keep it in the organizers’ room until everyone agrees. Never write evacuation orders here.' },
      { key: 'pass', type: 'check', label: 'Agree how each community passes it on' },
    ],
  },
  {
    id: 'backup', title: 'Set up backup ways to talk', minutes: 60, summary: 'Radio, satellite, and people with messages',
    why: 'One cut cable can take a whole valley offline.',
    tasks: [
      { key: 'ways', type: 'choices', label: 'What can you use with no internet or phones?', options: ['Amateur radio', 'Two-way radios', 'Satellite phone', 'Satellite internet', 'Local radio station', 'People carrying messages'] },
      { key: 'when', type: 'text', label: 'When do you start using it, and at what times do you listen?', ask: 'A radio only helps when someone at the other end is listening at the same time.' },
      { key: 'test', type: 'check', label: 'Test it with the internet off', yearly: true },
    ],
  },
  {
    id: 'exercise', title: 'Run an exercise and review it', minutes: 180, summary: 'One exercise across three communities or more',
    why: 'Help between communities only works if they have tried it together.',
    tasks: [
      { key: 'drill', type: 'check', label: 'Run one exercise with at least three communities', go: 'practice', auto: (f) => f.drills >= 1, sees: 'You practised in the last year', yearly: true },
      { key: 'share', type: 'check', label: 'Share what you learned', go: 'news', yearly: true },
    ],
  },
];
