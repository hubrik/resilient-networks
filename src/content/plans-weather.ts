// Starter plans for a winter storm and extreme heat. The rules are the ones in plans.ts.
// The emergency guide's own steps come first in each moment, so nothing here repeats them.
//
// Not reviewed by emergency professionals yet. docs/plans.md lists what to check.
import { CITY, G, HALL, SITE } from './plans-groups.ts';
import type { Job, PlanScenario, Role } from './plans.ts';
import type { Go } from './tree.ts';

const PEOPLE: Go = { label: 'See my people', href: '/people' };
const PLACES: Go = { label: 'See my places', href: '/places' };

export const WEATHER_ROLES: Role[] = [
  {
    key: 'checkins', title: 'Check-ins', people: '1 person for every 5 to check on', about: 'Sees how people are, again and again',
    steps: ['Ask people if they want to be checked on, and how: a visit, a call or a text.', 'Start with anyone who is alone, older, ill, pregnant or has a baby.', 'Ask how they feel, how warm or cold it is inside, and what they need.', 'Confused, fainting or very drowsy? Call 911, and stay with them.', 'No answer? Try again, then go in twos. Still worried? Call the police and ask for a wellness check.'],
  },
  {
    key: 'snow', title: 'Snow clearing', people: '2 or more people', needs: 'Shovels, and salt or sand', about: 'Opens the way for people and for help',
    steps: ['Wait until the storm has passed.', 'Clear the way out of homes where people cannot do it themselves.', 'Clear outside vents, exhausts and hydrants.', 'Go slowly, take breaks and stay in twos.', 'Stay off roofs, and far from power lines that are down.'],
  },
];

const checkday: Job = { key: 'checkday', text: 'Agree who checks on whom, how often, and what to do if there is no answer.', go: PEOPLE };
const trips: Job = { key: 'trips', text: 'Put off trips until it has passed.' };
const homework: Job = { key: 'homework', text: 'Decide who can work from home, and tell everyone before they set out.' };
const outbreaks: Job = { key: 'outbreaks', text: 'Outdoor work: go in twos, take breaks somewhere warm, and stop if it gets worse.' };
const warmcentre: Job = { key: 'warmcentre', text: 'Find out which warm places are open, day and night, and tell people.', go: PLACES };
const coolcentre: Job = { key: 'coolcentre', text: 'Find out which cool places are open, and until when, and tell people.', go: PLACES };
const offercool: Job = { key: 'offercool', text: 'Do you have a cool room? Offer it, for the day or the night.' };
const evening: Job = { key: 'evening', text: 'Check again in the evening. Homes are often hottest then.' };
const heatwork: Job = { key: 'heatwork', text: 'Move heavy work to the early morning. Give everyone water, shade and more breaks.' };
const lookout: Job = { key: 'heatsigns', fixed: true, text: 'Confused, fainting, or very hot skin? Call 911, and start cooling them down.', go: { label: 'Call 911', tel: '911' } };

type Shared = Record<'beds' | 'charge' | 'checkin' | 'homefirst' | 'last' | 'lead' | 'livestock' | 'medicine' | 'nocar' | 'notes' | 'official' | 'photos' | 'pickup' | 'power' | 'rest' | 'share' | 'water' | 'works', Job>;

export const weatherPlans = (J: Shared): PlanScenario[] => [
  {
    id: 'winter', title: 'Winter storm', summary: 'Before the snow, through the cold, and digging out', icon: 'snow', from: ['winterStorm', 'winterBc', 'winterPower'], more: { work: ['workWinter'], area: ['hub'], civic: ['hub'] },
    sides: [{
      id: 'winter', title: 'Winter storm', icon: 'snow',
      moments: [
        {
          id: 'coming', title: 'A storm is coming', about: 'There is a warning, and there is still time', icon: 'time', then: ['storm'],
          home: { jobs: [
            { key: 'stockup', text: 'Check that you have food, water, medicine and pet food for at least three days.' },
            { key: 'heatback', text: 'Agree how you will stay warm if the power fails, and where you would go.', go: PLACES },
            { key: 'coalarm', text: 'Test the smoke and carbon monoxide alarms.' },
            J.charge, J.power, trips,
            { key: 'shovel', text: 'Bring in a shovel, salt and dry firewood.' },
            { key: 'animalsin', text: 'Give livestock shelter, feed and water that will not freeze.', only: 'livestock' },
          ] },
          hood: { jobs: [J.homefirst, checkday, { key: 'whoheat', text: 'Find out who has heat without power, and room for others.' }, J.lead], roles: ['lead', 'scribe', 'checkins', 'news'] },
          kin: { jobs: [{ key: 'askready', text: 'Ask whoever lives alone if they have heat, food and medicine for three days.' }, checkday] },
          area: { jobs: [J.homefirst, warmcentre, G.openhall, J.lead], roles: [...HALL, 'checkins'] },
          work: { jobs: [homework, trips, G.nextword], roles: SITE },
          civic: { jobs: [G.program, warmcentre, G.wordfor], roles: [...CITY, 'checkins'] },
        },
        {
          id: 'storm', title: 'During the storm', about: 'Snow, ice or deep cold', icon: 'snow', guide: ['winterHome', 'noheat'], then: ['clear'],
          home: { jobs: [
            { key: 'genout', fixed: true, text: 'Run a generator only outside, at least 6 metres from any building.', why: 'The fumes have no smell, and can kill.' },
            J.pickup, J.water,
            { key: 'reachout', text: 'Text someone once a day that you are all right.', go: PEOPLE },
          ] },
          hood: { jobs: [
            { key: 'staytill', fixed: true, text: 'Go out to help only when it is safe, and go in twos.' },
            { key: 'comewarm', text: 'Have heat? Invite someone who has none.' },
            J.lead,
          ], roles: ['lead', 'scribe', 'checkins', 'news', 'warm', 'supplies'] },
          kin: { jobs: [{ key: 'onceaday', text: 'One person texts each home once a day, and tells the others.' }, G.knock, G.noanswer] },
          area: { jobs: [{ key: 'hallopen', text: 'Open the gathering place only if people can get there safely, and it has heat.', go: PLACES }, J.lead], roles: [...HALL, 'checkins', 'supplies', 'warm'] },
          work: { jobs: [
            { key: 'stayput', text: 'Roads bad? Keep people where they are warm, and do not send them out to drive.' },
            outbreaks, J.works, G.nextword,
          ], roles: SITE },
          civic: { jobs: [warmcentre, G.wordfor, G.reachall], roles: [...CITY, 'checkins', 'supplies'] },
        },
        {
          id: 'clear', title: 'After the storm', about: 'Digging out', icon: 'sunny', then: ['storm'],
          home: { jobs: [
            { key: 'ventsclear', fixed: true, text: 'Clear snow from vents, chimneys and exhaust pipes before you use heat or an engine.' },
            { key: 'icicles', text: 'Watch for snow and ice falling from roofs and trees.' },
            { key: 'pipescheck', text: 'Look for frozen or leaking pipes. Watch for flooding when it melts.' },
            J.photos,
          ] },
          hood: { jobs: [{ key: 'digout', text: 'Dig out people who cannot do it themselves first.' }, J.share, J.rest], roles: ['lead', 'scribe', 'checkins', 'supplies', 'snow'] },
          kin: { jobs: [{ key: 'allwarm', text: 'Ask each home if they have heat, water and a way out.' }, G.offerbed] },
          area: { jobs: [G.areas, J.share, J.official], roles: [...HALL, 'checkins', 'supplies', 'snow'] },
          work: { jobs: [{ key: 'deice', text: 'Clear and salt every way in and out before people come back.' }, G.staffsafe, G.nextword], roles: SITE },
          civic: { jobs: [G.stillout, J.official, G.wordfor], roles: CITY },
        },
      ],
    }],
  },
  {
    id: 'heat', title: 'Extreme heat', summary: 'Cool rooms, and checking on each other', icon: 'sunny', from: ['heatGuide', 'heatChecks', 'heatSmoke'], more: { work: ['workHeat'], civic: ['hub'], area: ['hub'] },
    sides: [{
      id: 'heat', title: 'Extreme heat', icon: 'sunny',
      moments: [
        {
          id: 'ahead', title: 'Hot weather is coming', about: 'In the next few days', icon: 'time', then: ['hot'],
          home: { jobs: [
            { key: 'coolroom', text: 'Choose the coolest room, and set it up for sleeping.' },
            { key: 'coolplace', text: 'No air conditioning? Choose a cooler place to go, and how you will get there.', go: PLACES },
            { key: 'buddy', text: 'Choose someone who checks on you, and someone you check on.', go: PEOPLE },
            { key: 'thermometer', text: 'Put a thermometer where you can read it, in the room you sleep in.' },
            { key: 'askpharm', text: 'Ask a pharmacist, or 8-1-1, if any medicine makes heat riskier for you.', only: 'medicine', go: { label: 'Call 8-1-1', tel: '811' } },
            { key: 'icewater', text: 'Make ice, and fill jugs of water for the fridge.' },
            { key: 'shadeanimals', text: 'Make sure animals have shade and plenty of water.', only: 'livestock' },
          ] },
          hood: { jobs: [checkday, offercool, J.lead], roles: ['lead', 'checkins', 'warm', 'rides'] },
          kin: { jobs: [{ key: 'coolask', text: 'Ask whoever has no air conditioning where they will go. Offer your place.' }, checkday] },
          area: { jobs: [coolcentre, G.openhall, J.lead], roles: [...HALL, 'checkins', 'rides'] },
          work: { jobs: [heatwork, { key: 'heatplan', text: 'Agree who watches for heat illness, and what makes you stop work.' }], roles: ['lead', 'firstaid', 'tellstaff', 'essential'] },
          civic: { jobs: [G.program, coolcentre, G.wordfor], roles: [...CITY, 'checkins', 'rides'] },
        },
        {
          id: 'hot', title: 'Very hot now', about: 'A heat warning, or it is hot inside', icon: 'sunny', guide: ['heatwave'], then: ['longer', 'ahead'],
          home: { jobs: [
            lookout,
            { key: 'wetsleep', text: 'Hot at night? Sleep in the coolest room, under a wet sheet or in a wet shirt.' },
            { key: 'petscool', text: 'Keep pets inside with you, and off hot pavement.', only: 'pets' },
            { key: 'gocool', text: 'Too hot inside, and you have no way to leave? Ask for a ride now.', only: 'nocar' },
            evening,
          ] },
          hood: { jobs: [lookout, offercool, evening, J.lead], roles: ['lead', 'checkins', 'warm', 'rides', 'supplies'] },
          kin: { jobs: [lookout, { key: 'twicecall', text: 'Call or visit people at risk at least twice a day. Ask how hot it is inside.' }, evening, G.knock] },
          area: { jobs: [lookout, coolcentre, evening, J.lead], roles: [...HALL, 'checkins', 'rides', 'supplies', 'warm'] },
          work: { jobs: [lookout, heatwork, { key: 'inpairs', text: 'Nobody works alone in the heat. Watch each other for signs of illness.' }, G.nextword], roles: ['lead', 'firstaid', 'tellstaff', 'essential'] },
          civic: { jobs: [coolcentre, G.wordfor, G.reachall], roles: [...CITY, 'checkins', 'rides', 'supplies'] },
        },
        {
          id: 'longer', title: 'Day after day', about: 'It stays hot, even at night', icon: 'calendar', then: ['hot'],
          home: { jobs: [
            { key: 'moveout', text: 'Still over 31 °C inside at night? Stay somewhere cooler until it passes.', go: PLACES },
            { key: 'harder', text: 'Check on people more often now. Heat gets harder on the body each day.', go: PEOPLE },
            { key: 'smokeheat', text: 'Smoky too? Getting cool matters most for most people. Look for a place with cool, clean air.' },
          ] },
          hood: { jobs: [{ key: 'keepon', text: 'Keep checking until the nights are cool again, even after the warning ends.' }, J.rest, J.share], roles: ['lead', 'checkins', 'warm', 'rides', 'supplies'] },
          kin: { jobs: [{ key: 'bringhome', text: 'Bring someone who cannot cool down to stay with you, or take them somewhere cool.' }, evening] },
          area: { jobs: [coolcentre, J.rest, J.official], roles: [...HALL, 'checkins', 'rides', 'supplies', 'warm'] },
          work: { jobs: [heatwork, { key: 'closeheat', text: 'Cannot keep people cool? Close, or shorten the day.' }, G.nextword], roles: ['lead', 'firstaid', 'tellstaff', 'essential'] },
          civic: { jobs: [coolcentre, J.official, J.rest], roles: [...CITY, 'checkins', 'rides', 'supplies'] },
        },
      ],
    }],
  },
];
