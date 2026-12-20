// Practice scenarios a group runs together. Each moment is read out to the
// group; people follow the Emergency guide on their own phones while the
// organizer tracks check-ins (including people without a phone).

export type Scenario = {
  id: string;
  title: string;
  summary: string;
  tree: string; // where the Emergency guide starts in practice mode
  moments: { label: string; text: string; ask: string }[];
  debrief: string[];
};

export const SCENARIOS: Scenario[] = [
  {
    id: 'wildfire',
    title: 'Wildfire evacuation',
    summary: 'An Alert becomes an Order. Everyone checks in and gets to the meeting point.',
    tree: 'fire',
    moments: [
      { label: 'Start', text: 'Smoke is visible over the ridge. An Evacuation Alert is issued for your area.', ask: 'Everyone: open Emergency and choose "An Alert: be ready".' },
      { label: '10 minutes', text: 'The Alert becomes an Evacuation Order. Cell service is down.', ask: 'Turn on airplane mode. Check in with "I\'m safe" and head for the meeting point.' },
      { label: '20 minutes', text: 'Count who has checked in. Who has no word yet?', ask: 'Check-in buddies: reach the people on your list, in person if needed.' },
      { label: '30 minutes', text: 'Everyone is accounted for, or the team knows who to look for.', ask: 'Gather and debrief.' },
    ],
    debrief: ['What slowed us down?', 'Who was hard to reach, and why?', 'What will we change before the next drill?'],
  },
  {
    id: 'quake',
    title: 'Earthquake',
    summary: 'Strong shaking, damaged homes, phones jammed.',
    tree: 'quake',
    moments: [
      { label: 'Start', text: 'Strong shaking for 40 seconds.', ask: 'Drop, cover and hold on. Then open Emergency.' },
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
    moments: [
      { label: 'Day 1', text: 'Power and internet are out across the region. It is -10°C.', ask: 'Open Emergency, choose "Something else", then "Phones and internet are down".' },
      { label: 'Day 2', text: 'Some people are running low on heat, water or medication.', ask: 'Check in. Use the shared pantry and skills list to match needs.' },
      { label: 'Day 3', text: 'One household relies on powered medical equipment.', ask: 'Decide together how to keep them safe.' },
    ],
    debrief: ['Who would have struggled most?', 'Did the shared supplies last?', 'How did we pass news around with no internet?'],
  },
];
