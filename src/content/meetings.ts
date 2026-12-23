// Kinds of meeting, each with a plan that can be used as it is.
// The first get-together is the 45-minute plan in docs/launch-kit/first-meeting.md.
import type { Part, Repeat } from '../lib/core/meetings.ts';

export type MeetingType = { id: string; label: string; about: string; title: string; parts: Part[]; repeat?: Repeat; bring?: string[]; online?: boolean; /** Group kinds it suits. All, when left out. */ only?: string[] };
const HOME = ['Family', 'Extended family', 'Friends'];

export const MEETING_TYPES: MeetingType[] = [
  {
    id: 'first', label: 'First get-together', about: '45 minutes: everyone joins, finds a buddy and practices once', title: 'First get-together',
    only: ['Neighbourhood', 'Community', 'Organization', 'Friends'],
    parts: [
      { t: 'Welcome', m: 5, how: 'Why we are here: in a big emergency, neighbours reach each other first. The app does not replace 911 or official alerts.' },
      { t: 'Join together', m: 10, go: 'join', how: 'Install the app and scan the code. One person sits with anyone who is stuck. Say what is shared and what is not.' },
      { t: 'Your people', m: 5, how: 'Everyone adds three people from their contacts, including one far away.' },
      { t: 'Buddies', m: 8, how: 'Who would need a knock on the door? Pair each person without a smartphone with a buddy, if they agree.' },
      { t: 'Wildfire practice', m: 12, go: 'practice', how: 'Say clearly that this is a test. Read each moment aloud.' },
      { t: 'What we learned', m: 5, how: 'One thing to fix, who will do it, and the date of the next practice.' },
    ],
  },
  {
    id: 'plan', label: 'Planning meeting', about: '60 minutes: work through your next steps', title: 'Planning meeting',
    parts: [
      { t: 'Hello, and what we did since last time', m: 10 },
      { t: 'Our next step', m: 30, how: 'Open the group’s next setup step and do it together.' },
      { t: 'Who will do what', m: 15, how: 'Give each job one name and a date.' },
      { t: 'Next date', m: 5 },
    ],
  },
  {
    id: 'plans', label: 'Make our emergency plan', about: '45 minutes: go through one scenario and make it yours', title: 'Make our emergency plan',
    parts: [
      { t: 'Choose one scenario', m: 5, go: 'plans', how: 'Start with what is most likely here. The starter plan is ready to use, so you are only making it fit.' },
      { t: 'Read it aloud', m: 10, how: 'One moment at a time. Stop where someone says “that would not work here”.' },
      { t: 'What needs doing, and in what order?', m: 15, how: 'Leave out names: nobody knows who will be there. Move what matters most to the top.' },
      { t: 'What if only three of us are there?', m: 5, how: 'What gets done, and what is left? Change the order if that looks wrong.' },
      { t: 'One gap to fix', m: 5, how: 'Open “Check my plans”. Pick one gap, who will fix it, and by when.' },
      { t: 'When do we practise it?', m: 5 },
    ],
  },
  {
    id: 'practice', label: 'Practice', about: '40 minutes: try a scenario together, then talk about it', title: 'Practice together',
    parts: [
      { t: 'What we are practicing', m: 5, how: 'Say clearly that this is a test. If something real happens, stop and call 911.' },
      { t: 'Run the scenario', m: 20, go: 'practice', how: 'One organizer reads each moment aloud. Everyone says what they would do.' },
      { t: 'What went well, and what did not', m: 10 },
      { t: 'One thing to fix', m: 5, how: 'Who will do it, and by when?' },
    ],
  },
  {
    id: 'work', label: 'Work party', about: '3 hours: get something done outside or in the hall', title: 'Work party', only: ['Neighbourhood', 'Community', 'Organization', 'Friends', 'Extended family'],
    bring: ['Gloves', 'Water', 'Tools'],
    parts: [
      { t: 'Safety, and who does what', m: 15, how: 'Where is the first aid kit? Who can drive someone to help?' },
      { t: 'First half', m: 75 }, { t: 'Break and food', m: 20 }, { t: 'Second half', m: 60 }, { t: 'Tidy up, and thanks', m: 10 },
    ],
  },
  {
    id: 'call', label: 'Family call', about: '30 minutes, by phone or video', title: 'Family call', only: HOME, repeat: 'year', online: true,
    parts: [
      { t: 'How is everyone?', m: 10 },
      { t: 'Who calls whom, and where we meet', m: 10, how: 'Read the plan aloud. Has a phone number, address or medicine changed?' },
      { t: 'One thing to do before next time', m: 5 }, { t: 'Next date', m: 5 },
    ],
  },
  { id: 'own', label: 'Your own', about: 'Start with an empty plan', title: '', parts: [] },
];
export const typesFor = (kind: string) => MEETING_TYPES.filter((t) => !t.only || t.only.includes(kind));
