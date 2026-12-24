// Practice scenarios a group runs together. Each moment is read out to the
// group; people follow the Emergency guide on their own phones while the
// organizer tracks check-ins (including people without a phone).

export type Scenario = {
  id: string;
  title: string;
  summary: string;
  tree: string; // where the Emergency guide starts in practice mode
  /** The plan it tries out, so people practise their own jobs and roles. */
  plan?: { id: string; side: string };
  /** `at` is the moment of that plan. Phones follow along by number, so add new moments at the end. */
  moments: { label: string; text: string; ask: string; at?: string }[];
  debrief: string[];
};

export const SCENARIOS: Scenario[] = [
  {
    id: 'wildfire',
    title: 'Wildfire evacuation',
    summary: 'An Alert becomes an Order. Everyone checks in and gets to the meeting point.',
    tree: 'fire',
    plan: { id: 'wildfire', side: 'wildfire' },
    moments: [
      { label: 'Start', text: 'Smoke is visible over the ridge. An Evacuation Alert is issued for your area.', ask: 'Everyone: open Emergency and choose "An Alert: be ready".', at: 'alert' },
      { label: '10 minutes', text: 'The Alert becomes an Evacuation Order. Cell service is down.', ask: 'Turn on airplane mode. Check in with "I\'m safe" and head for the meeting point.', at: 'order' },
      { label: '20 minutes', text: 'Count who has checked in. Who has no word yet?', ask: 'Check-in buddies: reach the people on your list, in person if needed.', at: 'out' },
      { label: '30 minutes', text: 'Everyone is accounted for, or the team knows who to look for.', ask: 'Gather and debrief.' },
    ],
    debrief: ['What slowed us down?', 'Who was hard to reach, and why?', 'What will we change before the next drill?'],
  },
  {
    id: 'fire',
    title: 'Fire close by, no warning',
    summary: 'Flames on the hillside. Gather, count everyone, and see who can do what.',
    tree: 'plan:wildfire.here',
    plan: { id: 'wildfire', side: 'wildfire' },
    moments: [
      { label: 'Start', text: 'Someone sees flames on the hillside. There has been no alert.', ask: 'Do what your plan says for "Fire here now", with whoever is here today. Say out loud who would call 911, but do not call.', at: 'here' },
      { label: '5 minutes', text: 'One home has not answered. The smoke is getting thicker.', ask: 'Who would tell the fire crew about that home? Nobody goes toward smoke or flames.' },
      { label: '10 minutes', text: 'An Evacuation Order is issued.', ask: 'Every role stops. Say how you would leave, and with whom.', at: 'order' },
      { label: '30 minutes', text: 'You are out, and away from the fire.', ask: 'Say who you would tell, and who you have not heard from.', at: 'out' },
    ],
    debrief: ['Did everyone get to the meeting place, and know who was missing?', 'What was nobody free to do?', 'What will we change before the next drill?'],
  },
  {
    id: 'away',
    title: 'A fire near one of us',
    summary: 'For relatives and friends in different places. Works well on a family call.',
    tree: 'fire',
    plan: { id: 'wildfire', side: 'away' },
    moments: [
      { label: 'Start', text: 'Pick one of you. There is a fire near their home, and an Evacuation Alert.', ask: 'That person says what they would do first. Then everyone else says what they would do.', at: 'near' },
      { label: '2 hours', text: 'It is now an Order. Nobody has heard from them.', ask: 'Who tries to reach them, and how? How long do you wait before you do more?' },
      { label: 'That evening', text: 'They are out and safe, with one bag and a pet.', ask: 'Where do they sleep tonight? Who can take what off their hands?', at: 'safe' },
    ],
    debrief: ['Did everyone know who asks and who waits?', 'Who has room, and for how many?', 'What will we change before the next time?'],
  },
  {
    id: 'housefire',
    title: 'House fire drill',
    summary: 'Ten minutes. Get out, meet outside, count everyone. Try it once at night.',
    tree: 'house',
    plan: { id: 'house', side: 'ours' },
    moments: [
      { label: 'Start', text: 'The smoke alarm is ringing.', ask: 'Tell any children that this is only practice. Everyone stays low, goes out, and meets at your spot outside. Do not call 911.', at: 'now' },
      { label: 'Outside', text: 'Your usual door was blocked by smoke.', ask: 'Does everyone know a second way out of the room they sleep in?' },
      { label: 'An hour later', text: 'The fire is out, but you cannot go back in.', ask: 'Where would you sleep tonight, and who would you call first?', at: 'after' },
    ],
    debrief: ['Did everyone hear the alarm?', 'How long did it take until everyone was counted?', 'What will we change before the next drill?'],
  },
  {
    id: 'flood',
    title: 'Flood',
    summary: 'A creek rises overnight. Get ready, leave, and come back safely.',
    tree: 'flood',
    plan: { id: 'flood', side: 'flood' },
    moments: [
      { label: 'Evening', text: 'It has rained for two days on deep snow. The creek is high and there is a flood warning.', ask: 'Say what you would do tonight. Stay away from the real creek.', at: 'watch' },
      { label: 'Night', text: 'Water is over the road, and still rising.', ask: 'Every role stops. Which way would you leave if that road is under water?', at: 'go' },
      { label: 'Two days later', text: 'The water is going down. Some basements are full.', ask: 'Who checks that it is safe to go back, and who needs help first?', at: 'back' },
    ],
    debrief: ['Which homes would be hit first?', 'Is there a way out that does not cross a creek?', 'What will we change before the spring?'],
  },
  {
    id: 'winter',
    title: 'Winter storm',
    summary: 'Two days of snow and no power. Who has heat, and who needs it?',
    tree: 'winter',
    plan: { id: 'winter', side: 'winter' },
    moments: [
      { label: 'The day before', text: 'A storm warning: 40 cm of snow, then -20 °C.', ask: 'Say what you would do today, while the roads are still open.', at: 'coming' },
      { label: 'That night', text: 'The power is out, and it is getting cold inside. The road is closed.', ask: 'Who has heat without power? Who would need to come over?', at: 'storm' },
      { label: 'Two days later', text: 'The storm is over. One home has not answered since yesterday.', ask: 'Who goes to that door, and with whom? What gets dug out first?', at: 'clear' },
    ],
    debrief: ['How would each home stay warm safely?', 'Who would have been missed?', 'What will we change before next winter?'],
  },
  {
    id: 'heat',
    title: 'Extreme heat',
    summary: 'Four hot days. Practise checking on each other.',
    tree: 'heatwave',
    plan: { id: 'heat', side: 'heat' },
    moments: [
      { label: 'Two days before', text: 'A heat warning: 40 °C by the weekend, and warm nights.', ask: 'Which is the coolest room each of you could use? Who has none?', at: 'ahead' },
      { label: 'Day 2, evening', text: 'It is 32 °C inside some homes. One neighbour sounds confused on the phone.', ask: 'Say what you would do for that neighbour, and in what order. Do not call 911 for real.', at: 'hot' },
      { label: 'Day 4', text: 'It has not cooled down at night. Everyone is tired.', ask: 'Who takes over the checking? Who should move somewhere cooler?', at: 'longer' },
    ],
    debrief: ['Who would nobody have checked on?', 'Do we know where it is cool, day and night?', 'What will we change before the summer?'],
  },
  {
    id: 'child',
    title: 'Lost child',
    summary: 'The first minutes. Nobody hides, and nobody calls 911.',
    tree: 'missing',
    plan: { id: 'child', side: 'child' },
    moments: [
      { label: 'Start', text: 'A child who was playing outside is not answering.', ask: 'Tell any children here that this is only practice. Then say who does what first.', at: 'first' },
      { label: '10 minutes', text: '911 has been called, and police are on the way.', ask: 'Say what you would tell police: when and where the child was last seen, and what they were wearing.', at: 'police' },
      { label: '30 minutes', text: 'The child is found, cold but safe.', ask: 'Who needs to hear it, so that everyone stops looking?', at: 'found' },
    ],
    debrief: ['Would everyone have known who was calling and who was looking?', 'Do we have a recent photo of each child?', 'What will we change before the next drill?'],
  },
  {
    id: 'quake',
    title: 'Earthquake',
    summary: 'Strong shaking, damaged homes, phones jammed.',
    tree: 'quake',
    plan: { id: 'quake', side: 'quake' },
    moments: [
      { label: 'Start', text: 'Strong shaking for 40 seconds.', ask: 'Drop, cover and hold on. Then open Emergency.', at: 'check' },
      { label: '5 minutes', text: 'Some homes smell of gas. Phone lines are jammed.', ask: 'Follow the guide. Check in by text or in person.' },
      { label: '20 minutes', text: 'Check on everyone who may need help.', ask: 'Buddies report back. Note anyone hurt or unaccounted for.' },
    ],
    debrief: ['Did everyone know how to shut off gas?', 'Where were our gaps in first aid?', 'What supplies did we wish we had?'],
  },
  {
    id: 'outage',
    title: 'Three-day power and internet outage',
    summary: 'A winter storm, or a cyber attack, takes out power and internet.',
    tree: 'nonet',
    plan: { id: 'cyber', side: 'down' },
    moments: [
      { label: 'Day 1', text: 'Power and internet are out across the region. It is -10°C.', ask: 'Open the Emergency guide and follow it. What still works at your place?', at: 'hour' },
      { label: 'Day 2', text: 'Some people are running low on heat, water or medication.', ask: 'Check in. Use the shared pantry and skills list to match needs.', at: 'day' },
      { label: 'Day 3', text: 'One household relies on powered medical equipment.', ask: 'Decide together how to keep them safe.', at: 'days' },
    ],
    debrief: ['Who would have struggled most?', 'Did the shared supplies last?', 'How did we pass news around with no internet?'],
  },
];
