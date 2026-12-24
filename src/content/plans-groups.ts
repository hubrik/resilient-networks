// Starter plans for the other kinds of group: relatives and friends, communities, organizations, cities and regions.
// The scenarios and moments are the ones in plans.ts, and so are the rules. A moment with nothing here is not shown to
// that kind of group: an organization has no part in what happens on a hillside at night, and a city group none in a hacked account.
//
// Two things hold in every one of them (checked by tests/plans.test.ts):
// - at an Evacuation Order there are no roles: people leave
// - nobody here gives orders. Police, fire crews and the official emergency program do
//
// Not reviewed by emergency professionals yet. docs/plans.md lists what to check.
import type { Job, Part, Role, Side } from './plans.ts';

type More = Partial<Record<'kin' | 'area' | 'work' | 'civic', Part>>;
const PLACES = { label: 'See my places', href: '/places' };
const BOARD = { label: 'See skills and supplies', href: '/board' };
const PEOPLE = { label: 'See my people', href: '/people' };

export const GROUP_ROLES: Role[] = [
  {
    key: 'liaison', title: 'Link to officials', people: '1 person', away: true, about: 'Speaks with the emergency program and responders',
    steps: ['Call or message the local emergency program. Say who you are and what your group can do.', 'Ask what would help, and what to leave alone.', 'Tell them what people need, by area. Give names only when someone has said yes.', 'Bring back what they said, with the time.'],
  },
  {
    key: 'hall', title: 'Gathering place', people: '2 or more people', about: 'Opens the hall, and looks after everyone who comes',
    steps: ['Check that the building is safe: no smoke, no damage, a clear way out.', 'See what works: power, water, heat, toilets.', 'Greet each person at the door, and ask what they need.', 'Put a board by the door with what is known, and the time.', 'Close it, and send everyone on, if it stops being safe.'],
  },
  {
    key: 'contacts', title: 'Neighbourhood contacts', people: '2 people', away: true, about: 'Hears from each area, and from places that could be missed',
    steps: ['Reach one person in each neighbourhood.', 'Ask how people are, and what they need.', 'Reach care homes, camps, farms and places where visitors stay.', 'Tell the lead which areas nobody has heard from.'],
  },
  {
    key: 'signin', title: 'Volunteer desk', people: '1 or 2 people', about: 'Knows who is helping, and where they are',
    steps: ['Write down each helper, where they are going and when they are due back.', 'Send people in twos, only where officials say it is safe.', 'Check everyone back in.', 'Tell the lead at once if someone is late.', 'Send people home to rest.'],
  },
  {
    key: 'rollcall', title: 'Roll call', people: '1 person for each site', about: 'Knows who was in, and who is out',
    steps: ['Take the list of who is in today, with visitors and contractors.', 'Count everyone at the meeting point.', 'Tell the fire crew who is missing, and where they were last seen.', 'Reach people who were off site, or on their way in.'],
  },
  {
    key: 'assist', title: 'Help getting out', people: '2 people for each person who needs it', about: 'Helps anyone who cannot leave quickly alone',
    steps: ['Go to the people who asked for help ahead of time.', 'Ask each of them how they want to be helped.', 'Do not use a lift during a fire.', 'Cannot get someone out? Tell the fire crew exactly where they are.'],
  },
  {
    key: 'greet', title: 'Meet the fire crew', people: '1 person', about: 'Shows responders the way in',
    steps: ['Wait where the crew will arrive, away from the building.', 'Tell them what is burning, who is missing and what is stored inside.', 'Give them keys and plans of the building, if you have them with you.'],
  },
  {
    key: 'tellstaff', title: 'Tell everyone', people: '1 person', away: true, about: 'Lets staff, volunteers and clients know',
    steps: ['Say if you are open or closed, and when you will next send word.', 'Tell people who are on their way in first.', 'Reach clients or families who depend on you.', 'Use your second way to reach people if the first one is down.'],
  },
  {
    key: 'essential', title: 'Work that cannot stop', people: '1 or 2 people', away: true, about: 'Keeps only the most important work going',
    steps: ['Look at the list of what cannot stop, and how long each could wait.', 'Choose the first one, and who can do it safely today.', 'Do the rest later, or from another place.', 'Tell the lead what will stop, and who that affects.'],
  },
  {
    key: 'computers', title: 'Computers and accounts', people: '1 person', away: true, about: 'Works with whoever looks after your computers',
    steps: ['Call whoever looks after your computers, from a phone that is not affected.', 'List which devices and accounts are affected.', 'Keep a note of what you saw and did, with times.', 'Do not wipe anything until they say so.'],
  },
  {
    key: 'centres', title: 'Places people can go', people: '1 or 2 people', away: true, about: 'Confirms what is open, before anyone is sent there',
    steps: ['Ask each place if it is open, until when, and for how many.', 'Ask about wheelchairs, pets and power for medical equipment.', 'Pass it on with the time you checked.', 'Check again every few hours, and take down what has closed.'],
  },
];

/** Jobs that come up in more than one plan, for the kinds of group in this file. */
export const G = {
  program: { key: 'program', fixed: true, text: 'The official emergency program leads. This group helps, and never posts an Alert or Order of its own.' },
  wordfor: { key: 'wordfor', fixed: true, text: 'Pass on official news word for word, with a link and the time.' },
  askprog: { key: 'askprog', text: 'Ask the emergency program what would help most, before you start anything.' },
  freeline: { key: 'freeline', text: 'Do not call the parents. Ask one person who is with them for news.', why: 'Police, or the child, may be trying to get through.' },
  ownplan: { key: 'ownplan', text: 'Follow your home’s and your neighbourhood’s plan first. The community’s work starts once people are safe.' },
  openhall: { key: 'openhall', text: 'Decide if the gathering place opens, and tell everyone when.', go: PLACES },
  gohome: { key: 'gohome', text: 'Send people home early, first those with children, animals or a long drive.' },
  outdoor: { key: 'outdoor', text: 'Move, shorten or stop outdoor work while the air is smoky.' },
  nextword: { key: 'nextword', text: 'Tell everyone when they will next hear from you, and keep to it.' },
  alarm: { key: 'alarm', fixed: true, text: 'Raise the alarm. Everyone leaves by the nearest safe way out, visitors too.' },
  outside: { key: 'outside', text: 'Go to the meeting point outside, away from the building and the road. If it is not safe there, keep going.', go: PLACES },
  notback: { key: 'notback', fixed: true, text: 'Nobody goes back in until the fire crew says so.' },
  staffsafe: { key: 'staffsafe', text: 'Check that everyone is safe and has somewhere to stay.', go: PEOPLE },
  elsewhere: { key: 'elsewhere', text: 'Start with the work that cannot wait, from another place.' },
  insurer: { key: 'insurer', text: 'Call your insurer before you clean up, and take photos first.' },
  leavework: { key: 'leavework', fixed: true, text: 'Everyone leaves now. Nobody stays to protect the building or finish a job.' },
  leavearea: { key: 'leavearea', fixed: true, text: 'Are you in the area of the Order? Leave now. Only people outside it carry on.' },
  areas: { key: 'areas', text: 'Find out which areas nobody has heard from, and tell the emergency program.' },
  stillout: { key: 'stillout', text: 'Ask each neighbourhood who still needs a bed, a ride or medicine.' },
  onetext: { key: 'onetext', text: 'Send one text to the person you all chose far away. They tell the others.', why: 'Texts may get through when calls do not.' },
  knock: { key: 'knock', text: 'No word from someone who lives alone? Ask a neighbour of theirs to knock.' },
  nearyou: { key: 'nearyou', fixed: true, text: 'Is it near you? Follow your own home’s plan first. Tell us where you are going when you can.' },
  oneasks: { key: 'oneasks', text: 'Not near you? One person asks how they are, by text, and tells everyone else.', why: 'Twenty calls use up their battery and their time.' },
  offerbed: { key: 'offerbed', text: 'Offer a bed, a ride or pet care. Say for how many, and for how long.', go: BOARD },
  noanswer: { key: 'noanswer', text: 'No answer for longer than you agreed? Try a neighbour of theirs. If you think they are in danger, call 911 or the police where they live.' },
  allsafe: { key: 'allsafe', text: 'Tell everyone who is safe, and where they are staying.', go: PEOPLE },
  chores: { key: 'chores', text: 'Take something off their hands: calls, forms, school runs or meals.' },
  weeks: { key: 'weeks', text: 'Keep checking in for the next few weeks. It is often harder later.' },
  takein: { key: 'takein', text: 'Talk about who could take someone in, and for how long.', go: BOARD },
  reachall: { key: 'reachall', text: 'Think of who will not see a post: no phone, no internet, another language, just visiting.' },
} satisfies Record<string, Job>;
export const HALL = ['lead', 'liaison', 'hall', 'contacts', 'news'];
export const SITE = ['lead', 'rollcall', 'tellstaff', 'essential'];
export const CITY = ['lead', 'liaison', 'news', 'contacts', 'centres'];

export function groupParts(J: Record<'beds' | 'stayout' | 'noone' | 'arrived' | 'lead' | 'homefirst' | 'called' | 'ownKids' | 'yards' | 'askPolice' | 'allBack' | 'del' | 'report' | 'stop' | 'noshare' | 'works' | 'scam' | 'meetdaily' | 'notes' | 'share' | 'rest' | 'official' | 'offline' | 'police' | 'fraud' | 'twostep' | 'update' | 'backup' | 'handover' | 'ess', Job>): { parts: Record<string, More>; sides: Record<string, Side[]>; } {
  const none: Part = { jobs: [] };

  return {
    parts: {
      'wildfire.here': {
        area: { jobs: [J.report, G.ownplan] },
        work: { jobs: [
          G.alarm,
          J.report,
          G.outside,
          G.notback,
        ], roles: ['lead', 'rollcall', 'assist', 'firstaid', 'greet'] },
      },
      'wildfire.smoke': {
        area: { jobs: [J.homefirst, G.openhall, J.lead], roles: [...HALL, 'rides'] },
        work: { jobs: [
          G.outdoor,
          { key: 'notin', text: 'Decide who does not need to come in, and tell them today.' },
          { key: 'takewith', text: 'Agree what you would take or shut off if you had to leave, and who does it.' },
        ], roles: SITE },
        civic: { jobs: [G.program, G.askprog, G.wordfor], roles: CITY },
      },
      'wildfire.alert': {
        area: { jobs: [J.homefirst, G.openhall, J.lead], roles: [...HALL, 'rides', 'animals'] },
        work: { jobs: [
          G.gohome,
          { key: 'secure', text: 'Pack the contact list, the backup and what you cannot replace. Shut off only what is quick and safe.' },
          G.nextword,
        ], roles: SITE },
        civic: { jobs: [G.program, G.wordfor, G.reachall], roles: [...CITY, 'rides'] },
      },
      'wildfire.order': {
        area: { jobs: [J.stop, J.noone, J.arrived] },
        work: { jobs: [
          G.leavework,
          J.noone, J.arrived,
        ] },
        civic: { jobs: [
          G.leavearea,
          G.wordfor, J.noone,
        ] },
      },
      'wildfire.out': {
        area: { jobs: [J.arrived, G.areas, J.beds, J.stayout] },
        work: { jobs: [
          G.staffsafe,
          G.elsewhere,
          G.nextword, J.stayout,
          G.insurer,
        ] },
        civic: { jobs: [
          G.wordfor,
          G.stillout,
          J.beds, J.ess, J.stayout,
        ] },
      },
      'child.first': {
        kin: { jobs: [
          { key: 'lookhome', text: 'Live close by? Look around your own place first. The child may be on the way to you.' },
          G.freeline,
          { key: 'tellsaw', text: 'Heard from the child today? Tell the parents or police at once, even if it seems small.' },
        ] },
        area: { jobs: [J.called, J.ownKids, J.yards, { key: 'offerhall', text: 'Offer the family and police a warm room with a toilet and a phone.' }], roles: ['lead', 'family', 'signin', 'hall'] },
        work: { jobs: [
          J.called,
          { key: 'exits', text: 'Put someone at each way out, to watch for the child.' },
          { key: 'inside', text: 'Look through every room, cupboard and vehicle on the site.' },
          { key: 'footage', text: 'Keep any camera footage for police.' },
        ], roles: ['lead', 'family', 'photo'] },
      },
      'child.police': {
        kin: { jobs: [
          G.freeline,
          { key: 'goover', text: 'Ask if someone should come: to stay with the parents, or to look after their other children.' },
          J.noshare,
        ] },
        area: { jobs: [J.askPolice, J.handover], roles: ['lead', 'signin', 'hall'] },
        work: { jobs: [J.askPolice, J.handover], roles: ['lead', 'family'] },
        civic: { jobs: [J.askPolice, G.wordfor, J.noshare] },
      },
      'child.found': {
        kin: { jobs: [{ key: 'tellkin', text: 'Tell the relatives and friends who have been waiting for news.' }, J.del, { key: 'later', text: 'Give the family a quiet day. Offer a meal, and ask what they need later.' }] },
        area: { jobs: [J.allBack, J.del] },
        work: { jobs: [J.allBack, J.del] },
        civic: { jobs: [{ key: 'over', text: 'Post that the search is over, and take down the photo and the name.' }, J.del] },
      },
      'cyber.hour': {
        kin: { jobs: [
          G.onetext,
          G.knock,
        ] },
        area: { jobs: [J.homefirst, G.openhall, J.lead], roles: [...HALL, 'supplies'] },
        work: { jobs: [
          J.works,
          { key: 'notsafe', text: 'Stop anything that is not safe without power, light or phones.' },
          { key: 'onpaper', text: 'Switch to paper: who is here, and what you must keep track of.' },
        ], roles: SITE },
        civic: { jobs: [G.program, G.askprog, G.wordfor], roles: CITY },
      },
      'cyber.day': {
        kin: { jobs: [
          { key: 'sametime', text: 'Agree on a time each day to try again. Keep phones off in between, to save the battery.' },
          { key: 'comestay', text: 'Ask anyone who has no heat, or needs power for medical equipment, to come and stay.', go: BOARD },
        ] },
        area: { jobs: [J.meetdaily, J.notes], roles: [...HALL, 'supplies', 'warm'] },
        work: { jobs: [
          { key: 'tomorrow', text: 'Decide today if you open tomorrow, and tell everyone.' },
          { key: 'cold', text: 'Check food, medicine and anything else that has to stay cold.' },
          G.nextword,
        ], roles: SITE },
        civic: { jobs: [G.wordfor, J.notes, { key: 'risk', text: 'Ask the agencies who know people at higher risk what they still need.' }], roles: [...CITY, 'supplies'] },
      },
      'cyber.days': {
        kin: { jobs: [G.takein, J.scam] },
        area: { jobs: [J.share, J.rest, J.official], roles: [...HALL, 'supplies', 'warm'] },
        work: { jobs: [
          { key: 'paid', text: 'Work out how people will be paid, and tell them.' },
          { key: 'supplier', text: 'Call the suppliers you cannot do without. Ask what they can still deliver.' },
          J.rest, J.scam,
        ], roles: SITE },
        civic: { jobs: [J.official, J.rest, J.scam], roles: [...CITY, 'supplies'] },
      },
      'cyber.stopit': {
        kin: { jobs: [
          { key: 'callback', text: 'A message or call asking for money? Hang up, and call that person on a number you already have.' },
          { key: 'whose', text: 'Tell everyone whose account was hacked, so nobody clicks on what it sends.' },
        ] },
        work: { jobs: [
          J.offline,
          { key: 'workpay', text: 'Asked for a ransom? Talk to police and your insurer before anyone answers.' },
          { key: 'passwords', text: 'Change the passwords for email, banking and admin accounts, from a clean device.' },
        ], roles: ['lead', 'computers', 'tellstaff', 'essential'] },
      },
      'cyber.reportit': {
        work: { jobs: [
          J.police, J.fraud,
          { key: 'privacy', text: 'Could personal details have been taken? Ask the privacy commissioner’s office who you have to tell, and how soon.' },
          { key: 'bank', text: 'Tell your bank and your insurer.' },
        ], roles: ['lead', 'computers', 'tellstaff'] },
      },
      'cyber.recover': {
        work: { jobs: [J.backup, J.twostep, J.update, { key: 'howitgot', text: 'Find out how they got in, and close that way before you go back to normal.' }], roles: ['lead', 'computers'] },
      },
    },
    sides: {
      // A relative’s own home has its own plan. This one is for everyone who is somewhere else.
      wildfire: [{
        id: 'away', title: 'A fire near one of us', icon: 'flame',
        moments: [
          {
            id: 'near', title: 'A fire is near one of us', about: 'Smoke, an Alert or an Order where they live', icon: 'flame', home: none, hood: none,
            kin: { jobs: [
              G.nearyou,
              G.oneasks,
              G.offerbed,
              { key: 'noroad', fixed: true, text: 'Do not drive toward the fire. People who are leaving, and crews, need the road.' },
              G.noanswer,
            ] },
          },
          {
            id: 'safe', title: 'They are out', about: 'Away from the fire', icon: 'shield-checkmark', home: none, hood: none,
            kin: { jobs: [
              G.allsafe,
              J.ess,
              G.chores,
              J.stayout,
              G.weeks,
            ] },
          },
        ],
      }],
    },
  };
}
