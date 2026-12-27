// Guided setup for people who are close: a family, relatives in several homes, and friends.
// Adapted from PreparedBC's "Make your plan" (read December 2026). Friends is our own draft.
import type { SetupStep } from './setup';

const GAS = 'If anyone smells gas, everyone leaves first and calls from outside. Only a licensed gas contractor should turn gas back on.';

export const FAMILY: SetupStep[] = [
  {
    id: 'home', title: 'Invite everyone at home', minutes: 10, summary: 'So each of you has the plan and can check in',
    why: 'Once everyone is here, one tap tells the whole family that you are okay.',
    tasks: [
      { key: 'invite', type: 'check', label: 'Invite everyone at home who has a phone', go: 'invite', auto: (f) => f.members >= 2, sees: 'Someone has joined' },
      { key: 'paper', type: 'check', label: 'Add children, and anyone without a phone', go: 'paper', info: 'You check in for them.' },
      { key: 'together', type: 'check', label: 'Turn on “We live together”', go: 'settings', info: 'You then share one household plan and one kit list. Each person turns it on, on their own phone.' },
    ],
  },
  {
    id: 'dangers', title: 'Learn what could happen here', minutes: 10, summary: 'The main dangers, and how you will hear',
    why: 'Your plan is easier to make, and to remember, when it is about something real.',
    tasks: [
      { key: 'main', type: 'choices', label: 'What could happen where you live?', options: ['Wildfire', 'Smoke', 'Flood', 'Landslide', 'Earthquake', 'Winter storm', 'Extreme heat', 'Long power outage'] },
      { key: 'signup', type: 'check', label: 'Sign every phone up for local alerts', like: 'warnings.regional' },
      { key: 'trust', type: 'check', label: 'Agree which sources you trust', info: 'Pick one official page and one radio station. Then nobody has to act on a rumour.' },
      { key: 'fire', type: 'check', label: 'Make your home safer from wildfire', go: 'firesmart', only: { of: 'dangers.main', is: ['Wildfire'] }, info: 'Embers light most of the homes that are lost. Small jobs close to the walls help most. In an apartment, clear what can burn off the balcony.' },
    ],
  },
  {
    id: 'where', title: 'Choose where you meet', minutes: 15, summary: 'If you cannot go home, or cannot call',
    why: 'If you are apart when something happens, everyone already knows where to go.',
    tasks: [
      { key: 'near', type: 'check', label: 'Choose a spot near home', go: 'place', auto: (f) => f.meetingPlaces >= 1, sees: 'A meeting place is saved', info: 'Just outside, such as a neighbour’s driveway or the mailboxes.' },
      { key: 'far', type: 'check', label: 'Choose one outside your neighbourhood', go: 'place', auto: (f) => f.meetingPlaces >= 2, sees: 'Two meeting places are saved', info: 'A friend’s home, a library or a school, in case you cannot get back to your street.' },
      { key: 'out', type: 'check', label: 'Everyone knows two ways out of the area' },
    ],
  },
  {
    id: 'reach', title: 'Agree how to reach each other', minutes: 10, summary: 'When calls do not go through',
    why: 'Local calls often fail when everyone is calling. A text, or someone far away, may still get through.',
    tasks: [
      { key: 'contact', type: 'check', label: 'Choose a contact far away that everyone knows', go: 'plan', info: 'Each of you tells that person you are okay, and asks about the others.' },
      { key: 'text', type: 'check', label: 'Agree to text before calling', info: 'A text can get through when a call cannot, and it leaves the lines free for emergencies.' },
      { key: 'numbers', type: 'check', label: 'Put phone numbers on paper, in every bag and wallet', yearly: true },
    ],
  },
  {
    id: 'care', title: 'Plan for children, pets and extra help', minutes: 15, summary: 'Whoever cannot manage alone',
    why: 'The people and animals who depend on you need a plan for when you cannot get to them.',
    tasks: [
      { key: 'pickup', type: 'check', label: 'Decide who else can pick up the children, and tell the school', go: 'plan', only: { of: 'about.has', is: ['Children'] }, yearly: true, info: 'Ask the school or daycare where children go if the building is closed, and who they will let children leave with.' },
      { key: 'pets', type: 'check', label: 'Decide who takes the pets, and where they can stay', only: { of: 'about.has', is: ['Pets'] }, info: 'Not every shelter takes animals. Ask a friend outside your area now.' },
      { key: 'medicine', type: 'check', label: 'Check medicines and equipment, and what runs on power', only: { of: 'about.has', is: ['Someone who needs extra help'] }, yearly: true, info: 'Keep a week of medicine where you can grab it, with a list of what it is. Ask the supplier about backup power.' },
      { key: 'keys', type: 'check', label: 'Leave a spare key with someone you trust', yearly: true },
    ],
  },
  {
    id: 'bags', title: 'Pack bags and share out jobs', minutes: 30, summary: 'Who grabs what, and who shuts off what',
    why: 'With jobs decided ahead of time, nobody does everything and nothing is forgotten.',
    tasks: [
      { key: 'bags', type: 'check', label: 'Pack a bag for each person', go: 'kit', yearly: true, info: 'Each person’s own bag list is in Getting ready, on their phone. The household kit list is for what you share.' },
      { key: 'jobs', type: 'check', label: 'Decide who grabs what', go: 'todo' },
      { key: 'shutoffs', type: 'check', label: 'Everyone old enough can shut off water and power, and knows where the gas valve is', info: GAS },
      { key: 'papers', type: 'check', label: 'Keep copies of ID and insurance somewhere safe', yearly: true },
    ],
  },
  {
    id: 'leave', title: 'Practise leaving', minutes: 20, summary: 'Ten minutes to get out the door',
    why: 'The first try always shows what is missing. Better on a quiet evening than on the real day.',
    tasks: [
      { key: 'drill', type: 'check', label: 'Practise: ten minutes to get out the door', go: 'practice', auto: (f) => f.drills >= 1, sees: 'You practised in the last year', yearly: true },
      { key: 'walk', type: 'check', label: 'Walk to your meeting spot together' },
      { key: 'fix', type: 'check', label: 'Write down what to fix', go: 'lessons', yearly: true },
    ],
  },
];

export const RELATIVES: SetupStep[] = [
  {
    id: 'homes', title: 'Invite one person from each home', minutes: 10, summary: 'So every home is in, without chasing everyone',
    why: 'This group is for relatives who live in different homes. One adult can answer for a whole home. That is enough to know that everyone is okay.',
    tasks: [
      { key: 'invite', type: 'check', label: 'Invite one adult from each relative’s home', go: 'invite', auto: (f) => f.members >= 3, sees: 'Three people are here' },
      { key: 'second', type: 'check', label: 'Name a second organizer', go: 'people', auto: (f) => f.organizers >= 2, sees: 'This group has two organizers', info: 'Tap their name, then “Make an organizer too”.' },
      { key: 'paper', type: 'check', label: 'Add relatives without a smartphone', go: 'paper', info: 'Give each a buddy who checks on them by phone or in person.' },
    ],
  },
  {
    id: 'needs', title: 'Find out who may need help', minutes: 15, summary: 'Which homes, and who would need a hand',
    why: 'Knowing this ahead of time means the first call goes to the right person.',
    tasks: [
      { key: 'list', type: 'check', label: 'List each home, and which town it is in', info: 'On paper is fine. No need for exact addresses here.' },
      { key: 'ask', type: 'check', label: 'Ask who would need help', yearly: true, info: 'Ask each person what you may tell the others. Everyone in the group can read this page, so keep details out of it.' },
    ],
  },
  {
    id: 'far', title: 'Choose a contact far away', minutes: 5, summary: 'One person everyone reports to',
    why: 'If phones are down where you are, someone in another area can pass on the news.',
    tasks: [
      { key: 'contact', type: 'check', label: 'Choose one relative in another area, and a backup' },
      { key: 'saved', type: 'check', label: 'Everyone has both numbers, in the phone and on paper', yearly: true },
    ],
  },
  {
    id: 'checkin', title: 'Agree how to check in', minutes: 10, summary: 'One check-in here instead of twenty calls',
    why: 'A shared habit stops the worry, and keeps phone lines free for people who need them.',
    tasks: [
      { key: 'here', type: 'check', label: 'Agree to check in here first', info: 'Tap “I’m safe” once and everyone sees it, even if it arrives later.' },
      { key: 'wait', type: 'text', label: 'How long do you wait before worrying?', ask: 'So one missed message does not frighten anyone, and a real silence is noticed.', plans: 'kin', eg: 'e.g. Until the next morning, then we call' },
      { key: 'follow', type: 'text', label: 'Who follows up with someone who has not answered?', ask: 'Otherwise everyone thinks that someone else is calling.' },
    ],
  },
  {
    id: 'stay', title: 'Line up a place to stay', minutes: 10, summary: 'Who could take someone in',
    why: 'Most people who have to leave home go to family. Settle it now and nobody has to ask on the worst day.',
    tasks: [
      { key: 'host', type: 'check', label: 'Offer what you can: beds, how many people, pets or not', go: 'offers', auto: (f) => f.offers >= 1, sees: 'Someone has offered something' },
      { key: 'travel', type: 'check', label: 'Know how long it takes to reach each home, and a second way there' },
    ],
  },
  {
    id: 'older', title: 'Plan care for older relatives', minutes: 20, summary: 'Keys, medicines and care homes',
    why: 'Older relatives are often the ones most at risk, and the least likely to ask.',
    tasks: [
      { key: 'keys', type: 'check', label: 'Three people have a key', info: 'Do not write here who has one. Tell the people who need to know.' },
      { key: 'medicine', type: 'check', label: 'Someone knows their medicines and equipment', yearly: true },
      { key: 'home', type: 'check', label: 'Ask the care home about its emergency plan', yearly: true, info: 'Where would residents go, how will they tell you, and can you pick someone up?' },
    ],
  },
  {
    id: 'test', title: 'Test a check-in together', minutes: 15, summary: 'Try it once, then once a year',
    why: 'A test shows whose app is not set up yet, while it does not matter.',
    tasks: [
      { key: 'ask', type: 'check', label: 'Check on everyone, as a test', go: 'group', auto: (f) => f.asked >= 1, sees: 'You checked on everyone in the last year', yearly: true, info: 'Tell people first that it is a test. Then tap “Check on everyone” on the group’s page.' },
      { key: 'call', type: 'check', label: 'Plan a yearly family call', go: 'meeting', auto: (f) => f.meetings >= 1, sees: 'It is planned' },
      { key: 'copies', type: 'check', label: 'Keep copies of photos and papers in a second home', yearly: true },
    ],
  },
];

export const FRIENDS: SetupStep[] = [
  {
    id: 'invite', title: 'Invite your friends', minutes: 5, summary: 'The friends you would call first',
    why: 'A few people who will really answer are worth more than a long list.',
    tasks: [
      { key: 'first', type: 'check', label: 'Invite the friends you would call first', go: 'invite', auto: (f) => f.members >= 3, sees: 'Three people are here' },
      { key: 'second', type: 'check', label: 'Name a second organizer', go: 'people', auto: (f) => f.organizers >= 2, sees: 'This group has two organizers', info: 'Tap their name, then “Make an organizer too”.' },
    ],
  },
  {
    id: 'agree', title: 'Agree how to check in', minutes: 10, summary: 'So silence means something',
    why: 'When everyone means the same thing by “I’m safe”, nobody has to guess.',
    tasks: [
      { key: 'safe', type: 'text', label: 'What does “I’m safe” mean for you?', ask: 'So nobody has to guess what is behind those words.', info: 'For example: I am not hurt, I have somewhere to sleep, and I do not need anything today.' },
      { key: 'wait', type: 'text', label: 'How long do you wait before worrying?', ask: 'So one missed message does not frighten anyone, and a real silence is noticed.', plans: 'kin', eg: 'e.g. Until the next morning, then we call' },
      { key: 'calls', type: 'check', label: 'Decide who calls whom' },
    ],
  },
  {
    id: 'pairs', title: 'Pair up as buddies', minutes: 5, summary: 'Most of all, anyone who lives alone',
    why: 'A buddy notices when you go quiet.',
    tasks: [{ key: 'match', type: 'check', label: 'Match anyone who lives alone with a buddy', go: 'buddies', auto: (f) => f.matches >= 1, sees: 'Two of you are buddies' }],
  },
  {
    id: 'offer', title: 'Offer what you have', minutes: 10, summary: 'A room, a car, tools, first aid',
    why: 'It is easier to ask for help when it has already been offered.',
    tasks: [{ key: 'list', type: 'check', label: 'Each add something you could share', go: 'offers', auto: (f) => f.offers + f.skills >= 3, sees: 'Three things are on offer' }],
  },
  {
    id: 'trips', title: 'Look out for each other on trips', minutes: 5, summary: 'On a hike, a drive or a night out',
    why: 'You use this one all year, so it is second nature in an emergency.',
    tasks: [{ key: 'timer', type: 'check', label: 'Try a timed check-in on your next hike or drive', go: 'trip', info: 'Say when you will be back. If you have not checked in by then, the people you chose are told.' }],
  },
  {
    id: 'test', title: 'Test your check-in', minutes: 5, summary: 'Try it once, then once a year',
    why: 'A test shows whose app is not set up yet, while it does not matter.',
    tasks: [
      { key: 'ask', type: 'check', label: 'Check on everyone, as a test', go: 'group', auto: (f) => f.asked >= 1, sees: 'You checked on everyone in the last year', yearly: true, info: 'Tell people first that it is a test. Then tap “Check on everyone” on the group’s page.' },
      { key: 'again', type: 'check', label: 'Pick a date to do it again', go: 'meeting', yearly: true },
    ],
  },
];
