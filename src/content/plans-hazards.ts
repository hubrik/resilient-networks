// Starter plans for a house fire, a flood and an earthquake. The rules are the ones in plans.ts.
// The emergency guide's own steps come first in each moment, so nothing here repeats them.
//
// Not reviewed by emergency professionals yet. docs/plans.md lists what to check.
import { CITY, G, HALL, SITE } from './plans-groups.ts';
import type { Job, PlanScenario, Role } from './plans.ts';

export const HAZARD_ROLES: Role[] = [
  {
    key: 'sandbags', title: 'Sandbags', people: '4 or more people', needs: 'Gloves, boots and shovels', about: 'Protects homes while there is still time',
    steps: ['Ask the local government where to get bags and sand.', 'Work well back from moving water. One person only watches the water.', 'Start with homes where people cannot do it themselves.', 'Fill bags halfway. Overlap them like bricks.', 'Stop and leave if water comes near, or there is an Order.'],
  },
];

const licensed: Job = { key: 'licensed', fixed: true, text: 'Do not turn power or gas back on yourself. A licensed electrician or gas fitter checks it first.' };
const receipts: Job = { key: 'receipts', text: 'Keep receipts for cleaning, clothes, meals and a place to stay.' };
const nodamaged: Job = { key: 'nodamaged', fixed: true, text: 'Do not go into a damaged building. If someone may be inside, tell 911 where.' };
const askneed: Job = { key: 'askneed', text: 'Ask the family what they need before you bring anything.' };
const onehelper: Job = { key: 'onehelper', text: 'Choose one person to collect offers, so the family is asked only once.' };
const stayback: Job = { key: 'stayback', fixed: true, text: 'Do not go in. Tell the fire crew if someone may be inside.' };
const beside: Job = { key: 'beside', text: 'Live close to it? Get your own people and pets out first.' };
const clearroad: Job = { key: 'clearroad', text: 'Keep the road and any hydrant clear for fire trucks.' };
const takeinfamily: Job = { key: 'warmplace', text: 'Offer the family a warm place, a phone, and shoes or a coat.' };
const banks: Job = { key: 'banks', fixed: true, text: 'Stay well back from creeks and rivers. Banks can give way.' };
const raise: Job = { key: 'raise', text: 'Move stock, records and computers up high.' };
const floodroad: Job = { key: 'floodroad', fixed: true, text: 'Do not drive there while roads may be flooded.' };
const inspect: Job = { key: 'inspect', fixed: true, text: 'Nobody goes back into a damaged building until someone qualified has checked it.' };

type Shared = Record<'arrived' | 'beds' | 'called' | 'checkin' | 'count' | 'early' | 'ess' | 'gather' | 'help' | 'homefirst' | 'kidsWith' | 'last' | 'lead' | 'livestock' | 'medicine' | 'meetdaily' | 'nocar' | 'noone' | 'notes' | 'official' | 'papers' | 'photos' | 'pickup' | 'rest' | 'share' | 'signup' | 'stayout' | 'stop' | 'tell' | 'water' | 'works', Job>;

export const hazardPlans = (J: Shared): PlanScenario[] => [
  {
    id: 'house', title: 'House fire', summary: 'Everyone out, everyone counted, and the days after', icon: 'home', from: ['homeFire', 'fireAfter'], more: { work: ['workplan'] },
    sides: [{
      id: 'ours', title: 'Our own building', icon: 'home',
      moments: [
        {
          id: 'now', title: 'Fire now', about: 'Flames, smoke or an alarm', icon: 'flame', urgent: true, guide: ['house'], then: ['after'],
          home: { jobs: [
            { key: 'headcount', fixed: true, text: 'Tell the fire crew at once who is missing, and where they may be.' },
            { key: 'petsin', fixed: true, text: 'Pet still inside? Tell the fire crew where. Do not go back.' },
            { key: 'nextdoor', text: 'Warn the neighbours, once everyone is out.' },
            { key: 'warmup', text: 'Wait somewhere warm, such as with a neighbour. Tell the fire crew where you are.' },
          ] },
          hood: { jobs: [] },
          work: { jobs: [G.alarm, G.outside, G.notback], roles: ['lead', 'rollcall', 'assist', 'firstaid', 'greet'] },
        },
        {
          id: 'after', title: 'After the fire', about: 'The fire is out', icon: 'shield-checkmark',
          home: { jobs: [
            { key: 'notyet', fixed: true, text: 'Do not go in until the fire department says you can.' },
            J.tell, J.ess, G.insurer, licensed,
            { key: 'hotfood', text: 'Throw out food and medicine that got hot or smoky. Ask a pharmacist to replace the medicine.' },
            receipts,
            { key: 'whotell', text: 'Tell school, work, your bank, and your landlord if you rent.' },
          ] },
          hood: { jobs: [] },
          work: { jobs: [G.staffsafe, G.nextword, G.elsewhere, G.insurer, licensed], roles: SITE },
        },
      ],
    }, {
      id: 'near', title: 'Someone else’s home', about: 'A home near you, or of someone you know', icon: 'people',
      moments: [
        {
          id: 'close', title: 'A home nearby is on fire', about: 'You can see it, or someone tells you', icon: 'flame', urgent: true, call911: true, then: ['since'],
          home: { jobs: [J.called, beside, stayback, clearroad, takeinfamily] },
          hood: { jobs: [J.called, beside, stayback, clearroad, takeinfamily, J.lead], roles: ['lead', 'scribe', 'traffic', 'firstaid'] },
        },
        {
          id: 'since', title: 'The days after', about: 'The family needs a place, and time', icon: 'heart',
          home: { jobs: [askneed, J.beds, { key: 'meals', text: 'Offer something small and regular: meals, school runs, laundry.' }] },
          hood: { jobs: [askneed, onehelper, J.beds] },
          kin: { jobs: [askneed, G.takein, G.chores, G.weeks] },
          area: { jobs: [askneed, onehelper, J.beds, { key: 'money', text: 'Collecting money? Ask the family first, and have two people look after it.' }] },
          work: { jobs: [{ key: 'colleague', text: 'One of your own people? Ask what they need, and give them time off.' }, askneed, onehelper] },
          civic: { jobs: [{ key: 'pointhelp', text: 'Make sure the family knows about Emergency Support Services and the Red Cross.' }] },
        },
      ],
    }],
  },
  {
    id: 'flood', title: 'Flood', summary: 'From rising creeks to a safe way back', icon: 'water', from: ['flood', 'floodAfter', 'ess'], more: { work: ['workFlood'], area: ['hub'], civic: ['hub'] },
    sides: [{
      id: 'flood', title: 'Flood', icon: 'water',
      moments: [
        {
          id: 'watch', title: 'Water may rise', about: 'Heavy rain, fast snowmelt or a flood warning', icon: 'rainy', guide: ['floodReady'], then: ['go'],
          home: { jobs: [
            J.signup, banks,
            { key: 'carsup', text: 'Park on higher ground, away from the water.' },
            { key: 'bags', text: 'Ask your local government where to get sandbags. Protecting your own home is up to you.' },
            { key: 'drains', text: 'Block floor drains and basement toilets with sandbags, to keep sewage out.' },
            J.livestock, J.help, J.medicine, J.nocar, J.papers, J.early,
          ] },
          hood: { jobs: [J.homefirst, banks, J.checkin, J.lead], roles: ['lead', 'scribe', 'doors', 'sandbags', 'news', 'rides', 'animals'] },
          kin: { jobs: [G.nearyou, G.oneasks, G.offerbed] },
          area: { jobs: [J.homefirst, banks, G.openhall, J.lead], roles: [...HALL, 'sandbags', 'rides', 'animals'] },
          work: { jobs: [raise, G.gohome, G.nextword], roles: SITE },
          civic: { jobs: [G.program, G.askprog, G.wordfor], roles: CITY },
        },
        {
          id: 'go', title: 'Water is rising: go', about: 'Water is close, or there is an Order', icon: 'trending-up', urgent: true, guide: ['floodGo'], then: ['back'],
          home: { jobs: [
            J.kidsWith, J.pickup,
            { key: 'shallow', fixed: true, text: 'Road under water? Turn around, even if it looks shallow.', why: 'About 30 cm of moving water can carry a car away.' },
            { key: 'upstairs', fixed: true, text: 'Cannot get out? Go to the highest floor and call 911.', go: { label: 'Call 911', tel: '911' } },
          ] },
          hood: { jobs: [J.stop, J.noone, J.arrived] },
          kin: { jobs: [G.nearyou, floodroad, G.oneasks, G.noanswer] },
          area: { jobs: [J.stop, J.noone, J.arrived] },
          work: { jobs: [G.leavework, J.noone, J.arrived] },
          civic: { jobs: [G.leavearea, G.wordfor, J.noone] },
        },
        {
          id: 'back', title: 'After the water', about: 'It has stopped rising', icon: 'shield-checkmark', then: ['go'],
          home: { jobs: [
            J.arrived, J.stayout,
            { key: 'wetinside', fixed: true, text: 'Water still in the building, or walls bent? Stay out.' },
            licensed, J.ess, G.insurer,
            { key: 'tapsafe', text: 'Ask officials if the tap or well water is safe before you drink it.' },
            { key: 'dryout', text: 'Wear boots, gloves and a mask to clean. Throw out what cannot dry in two days.' },
            receipts,
          ] },
          hood: { jobs: [J.arrived, J.count, J.noone, J.beds, J.stayout, { key: 'cleanup', text: 'Once officials say it is safe, clean up together. Start with people who cannot do it alone.' }] },
          kin: { jobs: [G.allsafe, J.ess, G.chores, G.weeks] },
          area: { jobs: [J.arrived, G.areas, J.beds, J.stayout] },
          work: { jobs: [G.staffsafe, J.stayout, licensed, G.insurer, G.elsewhere, G.nextword] },
          civic: { jobs: [G.wordfor, G.stillout, J.beds, J.ess, J.stayout] },
        },
      ],
    }],
  },
  {
    id: 'quake', title: 'Earthquake', summary: 'After the shaking, and the days that follow', icon: 'pulse', from: ['quake', 'quakeAfter', 'quakeGas'], more: { hood: ['quakeHood'], kin: ['texting'], work: ['workplan'], area: ['hub'], civic: ['hub'] },
    sides: [{
      id: 'quake', title: 'Earthquake', icon: 'pulse',
      moments: [
        {
          id: 'check', title: 'The shaking stopped', about: 'The first minutes', icon: 'time', guide: ['quakeStay'], then: ['unsafe', 'days'],
          home: { jobs: [
            { key: 'coast', fixed: true, text: 'By the ocean? Go to high ground now. Do not wait for a warning.' },
            { key: 'gasnose', fixed: true, text: 'Smell or hear gas? Get everyone out, and call 911 from outside. If not, leave the gas on unless officials say to turn it off.' },
            J.kidsWith, J.pickup, J.water,
            { key: 'helpsign', text: 'Need help and cannot call? Put a big HELP sign in a window.' },
          ] },
          hood: { jobs: [
            J.homefirst, J.gather, J.checkin, nodamaged,
            { key: 'gasoff', text: 'Turn off gas only where you smell or hear it. A licensed gas fitter turns it back on.' },
            J.lead,
          ], roles: ['lead', 'scribe', 'doors', 'firstaid', 'warm', 'supplies', 'news'] },
          kin: { jobs: [G.nearyou, G.onetext, G.knock] },
          area: { jobs: [J.homefirst, nodamaged, G.openhall, J.lead], roles: [...HALL, 'firstaid', 'supplies'] },
          work: { jobs: [
            { key: 'afterquake', text: 'Count everyone, visitors too. Leave if the building is damaged or smells of gas.' },
            inspect,
            { key: 'textfamily', text: 'Let everyone text their family. Then decide who goes home, and how.' },
          ], roles: ['lead', 'rollcall', 'assist', 'firstaid', 'tellstaff'] },
          civic: { jobs: [G.program, G.askprog, G.wordfor], roles: CITY },
        },
        {
          id: 'unsafe', title: 'Our building is not safe', about: 'Badly damaged, or a smell of gas', icon: 'exit', urgent: true, guide: ['quakeOut'], then: ['days'],
          home: { jobs: [
            J.kidsWith, nodamaged,
            { key: 'doornote', text: 'Leave a note where you can do it safely: who is out, and where you went.' },
            J.tell, J.ess,
          ] },
          hood: { jobs: [nodamaged, J.noone, J.beds] },
          kin: { jobs: [G.offerbed, G.noanswer] },
          area: { jobs: [nodamaged, G.openhall, J.beds] },
          work: { jobs: [G.outside, inspect, G.elsewhere] },
          civic: { jobs: [G.stillout, J.beds, J.ess] },
        },
        {
          id: 'days', title: 'The days after', about: 'Aftershocks, and services that may be down', icon: 'calendar',
          home: { jobs: [
            { key: 'again', fixed: true, text: 'It may shake again. Each time: drop, cover and hold on.' },
            J.last, licensed, J.photos,
          ] },
          hood: { jobs: [J.meetdaily, J.notes, J.share, J.rest, J.official], roles: ['lead', 'scribe', 'doors', 'warm', 'supplies', 'news'] },
          kin: { jobs: [G.allsafe, G.offerbed, G.weeks] },
          area: { jobs: [J.meetdaily, J.notes, J.share, J.rest, J.official], roles: [...HALL, 'supplies', 'warm'] },
          work: { jobs: [J.works, inspect, G.elsewhere, G.insurer, G.nextword], roles: SITE },
          civic: { jobs: [J.official, J.notes, G.stillout, J.rest], roles: [...CITY, 'supplies'] },
        },
      ],
    }],
  },
];
