// "Bring your neighbourhood together": a guided organizer project that turns
// one motivated person into the start of a neighbourhood resilience network.
import type { Step } from './steps';

export const ORGANIZE: Step[] = [
  {
    id: 'org-team',
    title: 'Find two co-organizers',
    minutes: 15,
    summary: 'You do not have to do this alone',
    why: 'A small team keeps things going when someone is busy or away, and each of you knows different neighbours.',
    tasks: [
      { key: 'names', type: 'text', label: 'Who will help? (names)' },
      { key: 'asked', type: 'check', label: 'I asked them and they said yes' },
    ],
  },
  {
    id: 'org-map',
    title: 'Map your neighbourhood',
    minutes: 20,
    summary: 'Which homes, and who may need help',
    why: 'Knowing who lives where, and who may need help leaving, is what responders wish every street had.',
    tasks: [
      { key: 'area', type: 'text', label: 'Which homes or streets are included?' },
      { key: 'homes', type: 'check', label: 'List every home and who lives there' },
      { key: 'vulnerable', type: 'check', label: 'Note who may need help (with their permission)' },
    ],
  },
  {
    id: 'org-meet',
    title: 'Host a first get-together',
    minutes: 60,
    summary: 'Food, a short talk, and everyone signs up',
    why: 'People prepare when their neighbours do. A relaxed gathering does more than any flyer.',
    tasks: [
      { key: 'when', type: 'text', label: 'When and where?' },
      { key: 'invite', type: 'check', label: 'Invite every home on your map' },
      { key: 'signup', type: 'check', label: 'Everyone joins the group in the app or on a sign-up sheet' },
      { key: 'next', type: 'check', label: 'Set the date for the next meeting' },
    ],
  },
  {
    id: 'org-tree',
    title: 'Decide who checks on whom',
    minutes: 20,
    summary: 'Everyone checks on 2 or 3 others',
    why: 'In an emergency, a simple list means nobody is forgotten, even with no phone signal.',
    tasks: [
      { key: 'pairs', type: 'check', label: 'Each person has 2 or 3 neighbours they check on' },
      { key: 'muster', type: 'text', label: 'Neighbourhood meeting point' },
      { key: 'contacts', type: 'check', label: 'Everyone has an out-of-area contact saved' },
      { key: 'nophone', type: 'check', label: 'Neighbours without a smartphone have a paper plan card and a buddy who checks on them in person' },
    ],
  },
  {
    id: 'org-skills',
    title: 'Share skills and tools',
    minutes: 30,
    summary: 'First aid, generators, chainsaws, spare rooms',
    why: 'Most of what a street needs in the first days is already on the street. Write it down before you need it.',
    tasks: [
      { key: 'medical', type: 'check', label: 'Who has first aid or medical training' },
      { key: 'tools', type: 'check', label: 'Generators, chainsaws, pumps, ladders' },
      { key: 'radio', type: 'check', label: 'Radios, including anyone with a ham licence' },
      { key: 'space', type: 'check', label: 'Who could host people or animals' },
      { key: 'vehicles', type: 'check', label: 'Trucks, trailers and who can drive others out' },
    ],
  },
  {
    id: 'org-pantry',
    title: 'Pool food and supplies',
    minutes: 45,
    summary: 'A shared pantry and water, rotated so nothing goes to waste',
    why: 'A shared store means families who could not afford a full kit are still covered, and it costs everyone less.',
    tasks: [
      { key: 'where', type: 'text', label: 'Where will the shared supplies be kept?' },
      { key: 'keys', type: 'text', label: 'Who holds keys or access?' },
      { key: 'water', type: 'check', label: 'Water for everyone for 3 days' },
      { key: 'food', type: 'check', label: 'Food that needs no cooking, with special diets covered' },
      { key: 'rotate', type: 'check', label: 'A rotation schedule (for example, donate to the food bank each spring and restock)' },
    ],
  },
  {
    id: 'org-practice',
    title: 'Practice together',
    minutes: 45,
    summary: 'A 30-minute drill, then talk it through',
    why: 'Practice turns a plan into a habit. Afterwards, fix what did not work and celebrate what did.',
    tasks: [
      { key: 'drill', type: 'check', label: 'Run a check-in drill using the app with phones on airplane mode' },
      { key: 'scenario', type: 'check', label: 'Talk through a wildfire evacuation scenario' },
      { key: 'review', type: 'check', label: 'Write down what to improve' },
      { key: 'yearly', type: 'check', label: 'Put the next drill on the calendar' },
    ],
  },
];
