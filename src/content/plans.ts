// Starter plans: what has to be done in each scenario, before anyone has changed anything.
// A plan never has names in it. Nobody knows who will be there, so a home shares out its
// jobs, and a neighbourhood fills its roles, when it happens.
//
// Rules (checked by scripts/check-content.ts):
// - the emergency guide's own steps come from tree.ts and are never copied or reworded here
// - a job key means the same job, in the same words, wherever it is used. Later the same job in two plans shows once
// - keys will be saved and shared between phones. Do not rename them
// - a role has at most 5 steps, and no job or step sends anyone toward danger
//
// Not reviewed by emergency professionals yet. docs/plans.md lists what to check.
import { GROUP_ROLES, groupParts } from './plans-groups.ts';
import { HAZARD_ROLES, hazardPlans } from './plans-hazards.ts';
import { WEATHER_ROLES, weatherPlans } from './plans-weather.ts';
import type { Go, IconName } from './tree.ts';

export const PLAN_SOURCES = {
  bcReport: { name: 'BC Wildfire Service', title: 'How to report a wildfire', url: 'https://www2.gov.bc.ca/gov/content/safety/wildfire-status/contact-channels' },
  bcLeave: { name: 'Government of BC', title: 'Preparing for wildfire evacuation', url: 'https://news.gov.bc.ca/factsheets/preparing-for-wildfire-evacuation' },
  vehicle: { name: 'Government of Alberta', title: 'Wildfire preparedness', url: 'https://www.alberta.ca/wildfire-preparedness' },
  ess: { name: 'Government of BC', title: 'Support services during an emergency', url: 'https://www2.gov.bc.ca/gov/content/safety/emergency-management/preparedbc/evacuation-recovery/ess-how' },
  bcSmoke: { name: 'PreparedBC', title: 'Stay safe during a wildfire', url: 'https://www2.gov.bc.ca/gov/content/safety/emergency-preparedness-response-recovery/preparedbc/know-your-hazards/wildfires/during-wildfire' },
  lostChild: { name: 'MissingKids.ca', title: 'Lost child: immediate steps', url: 'https://missingkids.ca/en/how-can-we-help/lost-child/immediate-steps/' },
  ncmec: { name: 'US National Center for Missing & Exploited Children', title: 'Is your child missing?', url: 'https://www.missingkids.org/missingchild' },
  hacked: { name: 'Get Cyber Safe', title: 'Recovering a hacked account', url: 'https://www.getcybersafe.gc.ca/en/blogs/recovering-hacked-account' },
  ransom: { name: 'Canadian Centre for Cyber Security', title: 'Ransomware: how to prevent and recover', url: 'https://cyber.gc.ca/en/guidance/ransomware-how-prevent-and-recover-itsap00099' },
  cybercrime: { name: 'Canadian Centre for Cyber Security', title: 'Have you been a victim of cybercrime?', url: 'https://cyber.gc.ca/en/guidance/have-you-been-victim-cybercrime' },
  outage: { name: 'Government of Canada', title: 'Power outages', url: 'https://www.canada.ca/en/services/policing/emergencies/preparedness/get-prepared/hazards-emergencies/power-outages/how-prepare.html' },
  work: { name: 'WorkSafeBC', title: 'Review wildfire evacuation plans', url: 'https://www.worksafebc.com/en/about-us/news-events/news-releases/2026/August/worksafebc-urges-employers-to-review-wildfire-evacuation-plans' },
  workplan: { name: 'Canadian Centre for Occupational Health and Safety', title: 'Emergency response planning', url: 'https://www.ccohs.ca/oshanswers/hsprograms/planning.html' },
  hub: { name: 'City of Vancouver', title: 'Role cards for community hubs', url: 'https://vancouver.ca/files/cov/resilient-vancouver-role-lanyards.pdf' },
  privacy: { name: 'Privacy Commissioner of Canada', title: 'Reporting a privacy breach', url: 'https://priv.gc.ca/en/privacy-topics/business-privacy/safeguards-and-breaches/privacy-breaches/respond-to-a-privacy-breach-at-your-business/gd_pb_201810/' },
  scamcall: { name: 'Canadian Anti-Fraud Centre', title: 'Emergency scams', url: 'https://antifraudcentre-centreantifraude.ca/scams-fraudes/emergency-urgence-eng.htm' },
  texting: { name: 'Canadian Telecommunications Association', title: 'Using your mobile phone in an emergency', url: 'https://canadatelecoms.ca/consumer_resource/using-your-mobile-phone-in-an-emergency/' },
  homeFire: { name: 'Government of BC', title: 'Home fire escape planning', url: 'https://www2.gov.bc.ca/gov/content/safety/public-safety/fire-safety/fire-safety-education/fire-safety-toolkits/home-fire-escape-planning-toolkit' },
  fireAfter: { name: 'Government of BC', title: 'What to do after a fire', url: 'https://www2.gov.bc.ca/assets/gov/public-safety-and-emergency-services/public-safety/fire-safety/fire-prevention-and-education/ofc_what_to_do_after_a_fire.pdf' },
  flood: { name: 'PreparedBC', title: 'Flood preparedness guide', url: 'https://www2.gov.bc.ca/assets/gov/public-safety-and-emergency-services/emergency-preparedness-response-recovery/embc/preparedbc/preparedbc-guides/preparedbc_flood_preparedness_guide_fillable.pdf' },
  floodAfter: { name: 'PreparedBC', title: 'Recovering after a flood', url: 'https://www2.gov.bc.ca/gov/content/safety/emergency-management/preparedbc/know-your-hazards/floods/after-flood' },
  workFlood: { name: 'Canadian Centre for Occupational Health and Safety', title: 'Floods', url: 'https://www.ccohs.ca/oshanswers/safety_haz/weather/weather-floods.html' },
  quake: { name: 'PreparedBC', title: 'Earthquake and tsunami guide', url: 'https://www2.gov.bc.ca/assets/gov/public-safety-and-emergency-services/emergency-preparedness-response-recovery/embc/preparedbc/preparedbc-guides/earthquake_and_tsunami_guide.pdf' },
  quakeAfter: { name: 'Government of Canada', title: 'After an earthquake', url: 'https://www.preparez-vous.gc.ca/cnt/hzd/rthqks-ftr-en.aspx' },
  quakeGas: { name: 'ShakeOut BC', title: 'Natural gas safety', url: 'https://www.shakeoutbc.ca/wp-content/uploads/2021/07/ShakeOutBC_FactSheet_Natural_Gas_Safety.pdf' },
  quakeHood: { name: 'City of Nanaimo', title: 'In it together: neighbourhood guide', url: 'https://www.nanaimo.ca/docs/services/emergency-services/in_it_together_neighbourhood_preparedness_guide_web_final_2015.pdf' },
  winterStorm: { name: 'Government of Canada', title: 'Winter storms', url: 'https://www.canada.ca/en/services/policing/emergencies/preparedness/get-prepared/hazards-emergencies/winter-storms/how-prepare.html' },
  winterBc: { name: 'Government of BC', title: 'Prepare for winter weather (2026)', url: 'https://news.gov.bc.ca/releases/2026PSSG0077-001158' },
  winterPower: { name: 'PreparedBC', title: 'Get prepared for a power outage', url: 'https://www2.gov.bc.ca/gov/content/safety/emergency-management/preparedbc/know-your-hazards/power-outages' },
  workWinter: { name: 'WorkSafeBC', title: 'Prepare for winter weather', url: 'https://www.worksafebc.com/en/about-us/news-events/news-releases/2025/January/worksafebc-advises-employers-to-be-prepared-for-winter-weather-as-temperatures-fall-in-bc' },
  heatGuide: { name: 'PreparedBC', title: 'Extreme heat guide', url: 'https://www2.gov.bc.ca/assets/gov/public-safety-and-emergency-services/emergency-preparedness-response-recovery/embc/preparedbc/preparedbc-guides/preparedbc_extreme_heat_guide.pdf' },
  heatChecks: { name: 'Vancouver Coastal Health', title: 'Heat check-in framework for organizations', url: 'https://www.fraserhealth.ca/-/media/Project/FraserHealth/FraserHealth/Health-Topics/Sun-and-heat-safety/Heat_Check_In_Framework_for_Organizations.pdf' },
  heatSmoke: { name: 'Health Canada', title: 'Wildfire smoke with extreme heat', url: 'https://www.canada.ca/en/health-canada/services/publications/healthy-living/combine-wildfire-smoke-heat.html' },
  workHeat: { name: 'WorkSafeBC', title: 'Heat stress', url: 'https://www.worksafebc.com/en/health-safety/hazards-exposures/heat-stress' },
} as const;
export type PlanSource = keyof typeof PLAN_SOURCES;

/** Only for homes with someone or something like this. A home that has not said sees them all. */
export type Fit = 'children' | 'pets' | 'livestock' | 'help' | 'medicine' | 'power' | 'nocar';
export type Job = { key: string; text: string; why?: string; go?: Go; only?: Fit;
  /** Keeps people safe, so a group can move it but not reword it or leave it out. */
  fixed?: boolean;
  /** About someone who is somewhere else, so it goes away once they are with you. */
  apart?: boolean };
export type Role = {
  key: string; title: string; about: string; steps: string[];
  /** How many people it takes, in words. */
  people: string;
  /** Someone who is not there can do it. */
  away?: boolean;
  /** What to know or have before taking it. */
  needs?: string;
  /** Left out when a group said it has none of these. */
  only?: Fit[];
};
/** What one group does in one moment. `roles` are in order of need. */
export type Part = { jobs: Job[]; roles?: string[] };
export type Moment = {
  id: string; title: string; about: string; icon: IconName; urgent?: boolean;
  /** Screens of the emergency guide that belong to this moment. They always come first. */
  guide?: string[];
  /** Where it may go from here, in the emergency screens. Moments of the same plan. */
  then?: string[];
  /** Shows a large button to call 911 in the emergency screens. Only for a moment with no guide of its own. */
  call911?: boolean;
  /** Gets a screen of its own there, with its guide one tap away, because the guide covers only part of it. */
  page?: boolean;
  home: Part; hood: Part;
  /** The other kinds of group (plans-groups.ts). */
  kin?: Part; area?: Part; work?: Part; civic?: Part;
};
export type Side = { id: string; title: string; about?: string; icon: IconName; moments: Moment[] };
/** Who a plan is for: a home, neighbours, relatives and friends, a community, an organization, or a city or region. */
export type Who = 'home' | 'hood' | 'kin' | 'area' | 'work' | 'civic';
export const WHO: Who[] = ['home', 'hood', 'kin', 'area', 'work', 'civic'];
const NOTHING: Part = { jobs: [] };
/** What one kind of group does in a moment. Nothing, when the moment is not theirs. */
export const partOf = (m: Moment, who: Who): Part => m[who] ?? NOTHING;
export type PlanScenario = {
  id: string; title: string; summary: string; icon: IconName;
  /** More than one when the name means two different things, so the app asks which. */
  sides: Side[];
  from: PlanSource[];
  /** Where the parts for other kinds of group come from. */
  more: Partial<Record<Who, PlanSource[]>>;
};

const PEOPLE: Go = { label: 'See my people', href: '/people' };
const PLACES: Go = { label: 'See my places', href: '/places' };
const KIT: Go = { label: 'Open my kit list', href: '/step/kit?now=1' };
const RECORD: Go = { label: 'Open my damage record', href: '/recover?part=record' };

// Jobs that come up in more than one moment or plan.
const J = {
  tell: { key: 'tell', text: 'Tell your people you are safe, and where you are going.', go: PEOPLE },
  kidsWith: { key: 'kidswith', text: 'Say out loud who has the children, and tell anyone who is away.', why: 'Each parent may think the other one has them.', only: 'children' },
  pickup: { key: 'pickup', text: 'Children at school or daycare? Follow its pickup plan.', why: 'It may move the children somewhere safe, or keep the road clear.', only: 'children', apart: true },
  pets: { key: 'pets', text: 'Bring pets inside now, with a leash or carrier ready.', why: 'A frightened animal hides when you need to leave.', go: { label: 'See my pets', href: '/pets' }, only: 'pets' },
  livestock: { key: 'livestock', text: 'Arrange where livestock will go, and move them early.', why: 'Trailers take time, and roads fill up.', only: 'livestock' },
  help: { key: 'help', text: 'Start early with anyone who needs more time or help to leave.', only: 'help' },
  medicine: { key: 'medicine', text: 'Pack daily medication, and a list of what each person takes.', only: 'medicine' },
  power: { key: 'power', text: 'Charge medical equipment and its backup battery.', why: 'Power often fails in an emergency.', only: 'power' },
  nocar: { key: 'nocar', text: 'No car? Agree now who will take you, and who you ask if they are away.', only: 'nocar' },
  charge: { key: 'charge', text: 'Charge phones, lights and battery packs.' },
  route: { key: 'route', text: 'Agree which way you will go, and where you will meet.', go: PLACES },
  arrived: { key: 'arrived', text: 'Say you are out and safe.', why: 'So nobody goes back to look for you.', go: PEOPLE },
  stayout: { key: 'stayout', fixed: true, text: 'Do not go back until officials say it is safe.' },
  noone: { key: 'noone', fixed: true, text: 'Not sure someone got out? Tell 911 or a responder. Do not go back to look.' },
  photos: { key: 'photos', text: 'Take photos of any damage before you clean up.', go: RECORD },
  gather: { key: 'gather', text: 'Go to the meeting place, if the way there is safe. Bring your people and pets.', why: 'So everyone can be counted.', go: PLACES },
  checkin: { key: 'checkin', text: 'Say who is with you, and who is away.', why: 'It keeps people from searching a home that is empty.', go: PEOPLE },
  lead: { key: 'lead', text: 'Choose who leads. If nobody has been chosen, the first person ready starts.' },
  called: { key: 'called', fixed: true, text: 'Make sure someone has called 911.', go: { label: 'Call 911', tel: '911' } },
  ownKids: { key: 'ownkids', text: 'Make sure your own children are with an adult.' },
  yards: { key: 'yards', text: 'Everyone checks their own yard, shed and vehicles.' },
  askPolice: { key: 'askpolice', fixed: true, text: 'Do what police ask. They may want people to stop searching.' },
  allBack: { key: 'allback', text: 'Tell everyone the search is over, and check that everyone who searched is back.' },
  del: { key: 'delete', text: 'Delete the photo, and take down any posts.' },
  report: { key: 'report', fixed: true, text: 'Call 911 if people or buildings are in danger. For a wildfire in BC, call *5555 on a cell, or 1-800-663-5555.', go: { label: 'Report a wildfire', tel: '18006635555' } },
  noshare: { key: 'noshare', text: 'Share a photo only if the family or police ask you to.' },
  works: { key: 'works', text: 'Check what works: power, water, heat, phones, bank cards.' },
  scam: { key: 'scam', text: 'Be careful with messages about the outage. Scams follow the news.' },
  meetdaily: { key: 'meetdaily', text: 'Meet at the same time and place each day, to share news.', go: PLACES },
  notes: { key: 'notes', text: 'Put up a paper notice where everyone passes.' },
  share: { key: 'share', text: 'Share what is running low, and what there is plenty of.' },
  rest: { key: 'rest', text: 'Change who has each role, so people can rest.' },
  official: { key: 'official', text: 'Tell your local emergency program what people here need.' },
  offline: { key: 'offline', text: 'Take the device off the internet: turn off Wi-Fi and unplug the cable. Leave it on.', why: 'It stops the attack from spreading, and keeps evidence.' },
  police: { key: 'police', text: 'Report it to your local police, and keep the file number.' },
  fraud: { key: 'fraud', text: 'Report it to the Canadian Anti-Fraud Centre: 1-888-495-8501.', go: { label: 'Call the Anti-Fraud Centre', tel: '18884958501' } },
  twostep: { key: 'twostep', text: 'Turn on two-step sign-in, and give every account its own password.' },
  update: { key: 'update', text: 'Install every update.' },
  backup: { key: 'backup', text: 'Have the device cleaned before you bring files back from a backup.' },
  handover: { key: 'handover', text: 'The lead tells police which places have been checked, and when.' },
  ess: { key: 'ess', text: 'Need a place to stay, food or clothing? Register with Emergency Support Services.', go: { label: 'Register online', url: 'https://ess.gov.bc.ca/' } },
  beds: { key: 'beds', text: 'Offer or ask for beds, rides and pet care.' },
  homefirst: { key: 'homefirst', text: 'Get your own home ready first. Then say you can help.' },
  stop: { key: 'stop', fixed: true, text: 'Every role stops now. Leave with your own people.', why: 'No job for the group is worth staying for.' },
  signup: { key: 'signup', text: 'Make sure every phone gets the local alerts.', go: { label: 'See alerts', href: '/alerts' } },
  kitcheck: { key: 'kitcheck', text: 'Check your kit, and put it by the door.', go: KIT },
  papers: { key: 'papers', text: 'Pack ID, insurance papers and the photos you cannot replace.', go: { label: 'Open my records', href: '/records' } },
  early: { key: 'early', fixed: true, text: 'Need more time, or uneasy? Leave now. You do not have to wait for an Order.' },
  whohere: { key: 'whohere', text: 'Find out who is here, who is away, and who has a spare key for them.' },
  count: { key: 'count', text: 'See who has not answered, and try to reach them.', go: PEOPLE },
  water: { key: 'water', text: 'Fill clean containers with water while the taps run.' },
  last: { key: 'last', text: 'Work out how long your water, food, fuel and medication will last.' },
} satisfies Record<string, Job>;

/** Everyone who takes a role says yes first. */
export const ROLES: Role[] = [
  {
    key: 'lead', title: 'Lead', people: '1 person', about: 'Sees the whole picture and shares out the roles',
    steps: ['Find out what is happening, and who is here.', 'Give out the roles, from the top of the list.', 'Stay in one place, so people can find you.', 'If it is not safe to stay, tell everyone to leave. Every role stops.', 'When responders arrive, tell them who is missing and what has been checked.'],
  },
  {
    key: 'scribe', title: 'Scribe', people: '1 person', about: 'Knows who is here, who is away and who is missing',
    steps: ['Write down everyone who arrives, with guests, children and pets.', 'Mark who has said they are away.', 'Try to reach anyone you have no word from.', 'Tell the lead who is still missing.', 'Write down who leaves, and where they are going.'],
  },
  {
    key: 'sweepers', title: 'Sweepers', people: '2 people for each area', about: 'Knock on doors, only where it is still safe',
    steps: ['Go in twos, and take one area. Start with homes nobody has heard from.', 'Knock and call out. Do not go into a building that is on fire or full of smoke.', 'Send people to the meeting place.', 'Turn back if you see flames, feel heat or meet thick smoke.', 'Tell the lead which homes you reached, and which you did not.'],
  },
  {
    key: 'firstaid', title: 'First aid', people: '1 or 2 people', needs: 'First aid training', about: 'Looks after anyone who is hurt',
    steps: ['Set up at the meeting place, with the first aid kit.', 'Ask who is hurt, short of breath or needs medicine.', 'Call 911 for anything serious.', 'Tell the lead who needs to leave first.'],
  },
  {
    key: 'traffic', title: 'Traffic', people: '1 or 2 people', needs: 'A bright vest and a flashlight', about: 'Keeps the way in and out clear',
    steps: ['Stand where drivers see you early, and well off the road.', 'Ask people to park clear of the road and of hydrants.', 'Show fire crews the way in.', 'Leave as soon as smoke or fire comes near.'],
  },
  {
    key: 'lookout', title: 'Lookout', people: '1 person', about: 'Watches the fire from a safe distance',
    steps: ['Watch from a safe place, with a clear way out behind you.', 'Tell the lead if the fire, wind or smoke changes.', 'Leave if it moves toward you. Do not wait to be told.'],
  },
  {
    key: 'doors', title: 'Door knocking', people: '2 people for each area', about: 'Makes sure every home has heard',
    steps: ['Go in twos, and take one area.', 'Ask at each door: have you heard, are you all right, do you need anything?', 'Pass on what people need. Do not write private details where others can read them.', 'Tell the lead which homes did not answer.', 'Stop when there is an Evacuation Order, or it no longer feels safe.'],
  },
  {
    key: 'news', title: 'News', people: '1 person', away: true, about: 'Follows official news and passes it on',
    steps: ['Watch the official page, and listen to the radio.', 'Pass on only what officials have said, with the time.', 'Tell the lead at once if there is an Order.', 'Answer rumours with what is known.'],
  },
  {
    key: 'rides', title: 'Rides', people: '1 person', away: true, only: ['nocar'], about: 'Matches people who need a seat with a car',
    steps: ['Ask who needs a ride, and who has room.', 'Match them, and make sure both have said yes.', 'Think of wheelchairs, car seats and pets.', 'Tell the lead about anyone still without a ride.'],
  },
  {
    key: 'animals', title: 'Animals', people: '1 or 2 people', only: ['pets', 'livestock'], about: 'Helps pets and livestock leave early',
    steps: ['Ask who has animals to move, and who has a trailer or carrier.', 'Move large animals early, before an Order.', 'Nobody goes back for an animal after an Order. Tell officials where it is.'],
  },
  {
    key: 'family', title: 'With the family', people: '1 person', about: 'Stays beside the parents or caregivers',
    steps: ['Stay with them. Keep their phone free and charged.', 'Help them tell police when and where the child was last seen, and what they were wearing.', 'Bring all news to them first.', 'Make sure someone they trust has their other children.'],
  },
  {
    key: 'search', title: 'Search nearby', people: '2 people for each area', about: 'Looks close by until police take over',
    steps: ['Your own children stay with an adult you trust.', 'Go in twos, and take one area close to where the child was last seen.', 'Call their name, then stop and listen.', 'Look where a child could hide, crawl in or get stuck. Ask before going onto private land.', 'Tell the lead what you have checked. Once police arrive, do what they ask.'],
  },
  {
    key: 'photo', title: 'Photo and description', people: '1 person', away: true, about: 'Gives everyone the same facts',
    steps: ['Ask the family for a recent photo, and for a yes before you share it.', 'Write down height, hair, clothes, and where and when they were last seen.', 'Give it to police and the people searching first.', 'When the child is found, ask everyone to delete the photo.'],
  },
  {
    key: 'warm', title: 'Warm or cool room', people: '1 or 2 people', about: 'Opens a safe room for anyone who needs it',
    steps: ['Open a room with safe heat, or one that stays cool.', 'Never run a generator, barbecue or camp stove indoors.', 'Tell everyone where it is and when it is open.', 'Keep track of who is there.'],
  },
  {
    key: 'supplies', title: 'Water and food', people: '1 or 2 people', about: 'Shares out what the street has',
    steps: ['Find out what people have, and what is running low.', 'Use food from the fridge first, while it is still safe.', 'Think of babies, special diets and pets.', 'Tell the lead what will run out first.'],
  },
  ...GROUP_ROLES,
  ...HAZARD_ROLES,
  ...WEATHER_ROLES,
];
export const roleOf = (key: string) => ROLES.find((r) => r.key === key);

const FIRE_ROLES = ['lead', 'scribe', 'sweepers', 'firstaid', 'traffic', 'lookout'];
const TIME_ROLES = ['lead', 'scribe', 'doors', 'news', 'rides', 'animals'];
const OUT_ROLES = ['lead', 'scribe', 'doors', 'warm', 'supplies', 'news'];

const STARTERS: PlanScenario[] = [
  {
    id: 'wildfire', title: 'Wildfire', summary: 'From smoke in the air to leaving home', icon: 'flame', from: ['bcReport', 'bcLeave', 'bcSmoke', 'vehicle', 'ess'], more: { work: ['work', 'workplan'], area: ['hub'], civic: ['hub'] },
    sides: [{
      id: 'wildfire', title: 'Wildfire', icon: 'flame',
      moments: [
        {
          id: 'here', title: 'Fire here now', about: 'You can see flames, or it is close', icon: 'flame', urgent: true, then: ['out'], call911: true,
          home: { jobs: [
            { key: 'outnow', fixed: true, text: 'Get everyone out, with pets if you can reach them. Do not pack.' },
            J.report,
            { key: 'awayfrom', text: 'Move away from the fire. If your neighbourhood has a meeting place and the way is safe, go there first.', go: PLACES },
            J.kidsWith, J.tell,
          ] },
          hood: { jobs: [
            J.report,
            { key: 'warn', text: 'Warn everyone near you: shout, knock on the way past, use the signal you agreed.' },
            J.gather, J.checkin, J.lead,
          ], roles: FIRE_ROLES },
        },
        {
          id: 'smoke', title: 'Smoke nearby', about: 'No alert yet', icon: 'cloud', guide: ['smoke'], then: ['alert', 'here'],
          home: { jobs: [
            J.signup,
            J.kitcheck,
            J.route, J.nocar, J.charge, J.livestock, J.help, J.power,
          ] },
          hood: { jobs: [
            J.homefirst,
            J.whohere,
            { key: 'cleanair', text: 'Offer a room with clean air to people with asthma or heart trouble.' },
            J.lead,
          ], roles: TIME_ROLES },
        },
        {
          id: 'alert', title: 'Alert: be ready', about: 'You may have to leave on short notice', icon: 'notifications', guide: ['ready'], then: ['order', 'here'],
          home: { jobs: [
            J.kidsWith, J.pickup, J.medicine, J.pets, J.livestock, J.help, J.power, J.nocar,
            J.papers,
            J.route,
            J.early,
          ] },
          hood: { jobs: [J.homefirst, J.checkin, J.lead], roles: TIME_ROLES },
        },
        {
          id: 'order', title: 'Order: go now', about: 'Officials have told you to leave', icon: 'exit', urgent: true, guide: ['order'], then: ['out', 'here'],
          home: { jobs: [J.kidsWith, J.pickup, { key: 'gates', text: 'Close and latch gates, but do not lock them.', only: 'livestock' }, J.tell] },
          hood: { jobs: [J.stop, J.noone, J.arrived] },
        },
        {
          id: 'out', title: 'Once you are out', about: 'Away from the danger', icon: 'shield-checkmark',
          home: { jobs: [
            J.arrived,
            J.ess,
            J.stayout, J.noone, J.photos,
          ] },
          hood: { jobs: [
            J.arrived,
            J.count,
            J.noone,
            J.beds,
            J.stayout,
          ] },
        },
      ],
    }],
  },
  {
    id: 'child', title: 'Lost child', summary: 'The first minutes, and who does what', icon: 'search', from: ['lostChild', 'ncmec'], more: { area: ['hub'] },
    sides: [{
      id: 'child', title: 'Our child', icon: 'search',
      moments: [
        {
          id: 'first', title: 'First minutes', about: 'You have just noticed', icon: 'search', urgent: true, guide: ['missing'], then: ['police', 'found'],
          home: { jobs: [
            { key: 'together', text: 'Two of you? One calls while the other looks.' },
            { key: 'hiding', text: 'At home, look in closets, under beds, in laundry, large appliances and every vehicle.' },
            { key: 'listen', text: 'Outside, call their name, then stop and listen.' },
            { key: 'draws', text: 'Check water and roads first, then anything they love.' },
            { key: 'spot', text: 'One person waits at home or at your meeting spot, in case they come back.' },
          ] },
          hood: { jobs: [
            J.called, J.ownKids, J.lead, J.yards,
          ], roles: ['lead', 'family', 'search', 'photo'] },
        },
        {
          id: 'police', title: 'Police are called', about: 'Help is on the way', icon: 'call', then: ['found'],
          home: { jobs: [
            { key: 'free', text: 'Keep the phone you called from free and charged.' },
            { key: 'facts', text: 'Write down when and where you last saw them, their clothes, and any health needs.' },
            { key: 'askphoto', text: 'Ask police before you share a photo widely.' },
            { key: 'notouch', text: 'Leave their room and things as they are, until police have looked.' },
            { key: 'kidtips', text: 'For support from a caseworker, call MissingKids.ca at 1-866-543-8477.', go: { label: 'Call MissingKids.ca', tel: '18665438477' } },
          ] },
          hood: { jobs: [
            J.askPolice,
            J.handover,
          ], roles: ['lead', 'family', 'photo'] },
        },
        {
          id: 'found', title: 'Found', about: 'The child is back', icon: 'heart',
          home: { jobs: [
            { key: 'check', text: 'Check if they are hurt, cold or thirsty. Call 911 if they need care.', go: { label: 'Call 911', tel: '911' } },
            { key: 'tellpolice', text: 'Tell police at once, so the search can stop.' },
            { key: 'thank', text: 'Tell everyone who helped, and ask them to delete the photo.' },
            { key: 'calm', text: 'Stay calm with your child. Ask what happened later, gently.' },
          ] },
          hood: { jobs: [
            J.allBack, J.del,
          ] },
        },
      ],
    }, {
      // A neighbourhood's own plan is already about this, so only a home has to choose.
      id: 'other', title: 'Someone else’s child', about: 'A child nearby is missing, and you want to help', icon: 'people',
      moments: [
        {
          id: 'hear', title: 'You hear about it', about: 'A child nearby is missing', icon: 'search', urgent: true, then: ['search', 'over'],
          home: { jobs: [
            J.called, J.ownKids, J.yards,
            { key: 'askhelp', text: 'Ask the family, or whoever leads, where to look. Do not set off alone.' },
            { key: 'saw', text: 'Seen the child, or something that could help? Tell police or the family at once.' },
          ] },
          hood: { jobs: [] },
        },
        {
          id: 'search', title: 'While people search', about: 'Police may be there', icon: 'walk', then: ['over'],
          home: { jobs: [
            J.askPolice,
            { key: 'intwos', text: 'Go in twos, and tell the lead which places you have checked.' },
            J.noshare,
            { key: 'offer', text: 'Offer the family something small: food, a phone charger, care for their other children.' },
          ] },
          hood: { jobs: [] },
        },
        {
          id: 'over', title: 'Afterwards', about: 'The child is back, or the search has ended', icon: 'heart',
          home: { jobs: [
            { key: 'sayback', text: 'Tell the lead you are back, so nobody looks for you.' },
            J.del,
            { key: 'talkkids', text: 'Talk with your own children about it, simply and calmly.' },
          ] },
          hood: { jobs: [] },
        },
      ],
    }],
  },
  {
    id: 'cyber', title: 'Cyber attack or long outage', summary: 'Services go down, or someone gets into your accounts', icon: 'cloud-offline', from: ['outage', 'hacked', 'ransom', 'cybercrime'], more: { kin: ['texting', 'scamcall'], work: ['workplan', 'privacy'], area: ['hub'], civic: ['hub'] },
    sides: [
      {
        id: 'down', title: 'Services are down', about: 'Power, phones, internet or bank cards', icon: 'cloud-offline',
        moments: [
          {
            id: 'hour', title: 'First hour', about: 'Find out what still works', icon: 'time', guide: ['nonet', 'powerOk'], then: ['day'],
            home: { jobs: [
              J.works,
              J.power, J.pickup,
              { key: 'cash', text: 'Find out how much cash you have. Cards may not work.' },
            ] },
            hood: { jobs: [J.homefirst, J.checkin, J.lead], roles: OUT_ROLES },
          },
          {
            id: 'day', title: 'First day', about: 'Settle in, and look out for each other', icon: 'sunny', guide: ['food'], page: true, then: ['days'],
            home: { jobs: [
              J.water,
              { key: 'oneroom', text: 'Keep everyone in one room, to save heat and light.' },
              { key: 'daily', text: 'Count the days of medication you have left.', only: 'medicine' },
              { key: 'time', text: 'Agree when and where you will meet, in case you cannot call.', go: PLACES },
            ] },
            hood: { jobs: [
              J.meetdaily,
              J.notes,
            ], roles: OUT_ROLES },
          },
          {
            id: 'days', title: 'Days after', about: 'It is taking longer', icon: 'calendar',
            home: { jobs: [
              J.last,
              { key: 'goto', text: 'Decide what would make you leave, and where you would go.', go: PLACES },
              J.scam,
              { key: 'accounts', text: 'When services return, look over your bank account.' },
            ] },
            hood: { jobs: [
              J.share,
              J.rest,
              J.official,
            ], roles: OUT_ROLES },
          },
        ],
      },
      {
        id: 'hacked', title: 'Our accounts or devices', about: 'A hacked account, a scam or a locked computer', icon: 'lock-open',
        moments: [
          {
            id: 'stopit', title: 'Stop it', about: 'Limit the damage', icon: 'hand-left', urgent: true, guide: ['scam'], then: ['reportit'],
            home: { jobs: [
              J.offline,
              { key: 'other', text: 'Use a different device to change passwords. Start with your email.', why: 'Your email can reset all the others.' },
              { key: 'nopay', text: 'Asked for a ransom? Talk to police before you decide. Paying may not get your files back.' },
            ] },
            hood: { jobs: [] },
          },
          {
            id: 'reportit', title: 'Report it', about: 'The same day, if you can', icon: 'megaphone', then: ['recover'],
            home: { jobs: [
              J.police,
              J.fraud,
              { key: 'credit', text: 'Ask Equifax and TransUnion to put a fraud alert on your credit file.' },
              { key: 'sin', text: 'Passport or Social Insurance Number exposed? Tell Service Canada.' },
              { key: 'friends', text: 'Warn people who may get messages from your account.' },
            ] },
            hood: { jobs: [] },
          },
          {
            id: 'recover', title: 'Recover', about: 'Get back in, safely', icon: 'refresh',
            home: { jobs: [
              { key: 'getback', text: 'Locked out? Use the account’s own recovery page, or contact the company.' },
              J.twostep,
              J.backup,
              J.update,
              { key: 'watch', text: 'Look over your bank and card statements for a few months.' },
            ] },
            hood: { jobs: [] },
          },
        ],
      },
    ],
  },
];
const MORE = groupParts(J);
const [FIRST, ...REST] = STARTERS.map((p) => ({
  ...p, sides: [...p.sides.map((s) => ({ ...s, moments: s.moments.map((m) => ({ ...m, ...MORE.parts[`${p.id}.${m.id}`] })) })), ...(MORE.sides[p.id] ?? [])],
}));
export const PLANS: PlanScenario[] = [FIRST, ...hazardPlans(J), ...weatherPlans(J), ...REST];
export const planOf = (id: string) => PLANS.find((p) => p.id === id);
export const sourcesOf = (p: PlanScenario, who: Who) => [...p.from, ...(p.more[who] ?? [])];
