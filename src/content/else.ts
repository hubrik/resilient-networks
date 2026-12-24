// What follows "Something else" when nobody is hurt or in danger: outages,
// weather, trouble at home, alerts and the rest. Part of the emergency tree
// (tree.ts), and checked with it by scripts/check-content.ts.
//
// The rules in aid.ts hold here too: every action names its sources, every step
// makes sense with no signal, and no local phone numbers.
// After a change, run `npm run first-aid-review` and `npm run assistant-guides`.
// Must be reviewed by local emergency professionals before real use.
import { CALL, NURSE, a, more, q } from './aid.ts';
import type { Go, Node } from './tree';

/** Where the steps come from, besides those in aid.ts. All read on 2026-12-22. */
export const ELSE_SOURCES = {
  outage: { name: 'Government of Canada', title: 'Power outages', url: 'https://www.canada.ca/en/services/policing/emergencies/preparedness/get-prepared/hazards-emergencies/power-outages/how-prepare.html' },
  hydroOut: { name: 'BC Hydro', title: 'What to do during a power outage', url: 'https://www.bchydro.com/safety-outages/power-outages/during-an-outage.html' },
  bcOut: { name: 'PreparedBC', title: 'Get prepared for a power outage', url: 'https://www2.gov.bc.ca/gov/content/safety/emergency-management/preparedbc/know-your-hazards/power-outages' },
  telecom: { name: 'Government of Canada', title: 'Telecommunications in an emergency', url: 'https://ised-isde.canada.ca/site/telecommunications-urgence/en' },
  plan: { name: 'Government of Canada', title: 'Make an emergency plan', url: 'https://www.canada.ca/en/services/policing/emergencies/preparedness/get-prepared/make-plan.html' },
  thunder: { name: 'Government of Canada', title: 'Thunderstorms', url: 'https://www.canada.ca/en/services/policing/emergencies/preparedness/get-prepared/hazards-emergencies/thunderstorms/how-prepare.html' },
  tornado: { name: 'Government of Canada', title: 'Tornadoes', url: 'https://www.canada.ca/en/services/policing/emergencies/preparedness/get-prepared/hazards-emergencies/tornados/how-prepare.html' },
  summer: { name: 'Environment Canada', title: 'Be prepared for summer weather', url: 'https://www.canada.ca/en/environment-climate-change/services/seasonal-weather-hazards/publications/severe-summer.html' },
  bcStorm: { name: 'PreparedBC', title: 'Get prepared for storms and severe weather', url: 'https://www2.gov.bc.ca/gov/content/safety/emergency-management/preparedbc/know-your-hazards/severe-weather/storms' },
  wind: { name: 'US National Weather Service', title: 'High wind safety', url: 'https://www.weather.gov/safety/wind-hazards' },
  winter: { name: 'Government of Canada', title: 'Winter storms', url: 'https://www.canada.ca/en/services/policing/emergencies/preparedness/get-prepared/hazards-emergencies/winter-storms/how-prepare.html' },
  cold: { name: 'Government of Canada', title: 'Extreme cold', url: 'https://www.canada.ca/en/services/policing/emergencies/preparedness/get-prepared/hazards-emergencies/extreme-cold/how-prepare.html' },
  rcWinter: { name: 'Canadian Red Cross', title: 'Winter storms', url: 'https://redcross.ca/how-we-help/emergencies-and-disasters-in-canada/types-of-emergencies/winter-storms' },
  nwsCold: { name: 'US National Weather Service', title: 'During extremely cold weather', url: 'https://www.weather.gov/safety/cold-during' },
  caa: { name: 'CAA', title: 'Winter driving', url: 'https://www.caa.ca/app/uploads/2021/02/winterdrivingbrochure_en.pdf' },
  blizzard: { name: 'Government of Alberta', title: 'Blizzards and extreme cold', url: 'https://www.alberta.ca/blizzards-freezing-rain-ice-storms-and-extreme-cold' },
  heat: { name: 'PreparedBC', title: 'Extreme heat guide', url: 'https://www2.gov.bc.ca/assets/gov/public-safety-and-emergency-services/emergency-preparedness-response-recovery/embc/preparedbc/preparedbc-guides/preparedbc_extreme_heat_guide.pdf' },
  hlHeat: { name: 'HealthLink BC', title: 'Beat the heat', url: 'https://www.healthlinkbc.ca/sites/default/files/documents/beat-the-heat.pdf' },
  pipe: { name: 'City of Toronto', title: 'Pipe leak or burst', url: 'https://www.toronto.ca/services-payments/water-environment/water-sewer-related-emergency/pipe-leak-or-burst/' },
  frozen: { name: 'City of Toronto', title: 'Prevent or thaw frozen pipes', url: 'https://www.toronto.ca/services-payments/water-environment/your-water-pipes-meter/water-related-help-advice/prevent-or-thaw-frozen-pipes/' },
  sewer: { name: 'City of Greater Sudbury', title: 'Safety during a sewer backup', url: 'https://www.greatersudbury.ca/live/water-wastewater-treatment-compliance/wastewater/sewer-backups/sewer-backups-accordion/safety-during-a-sewer-backup/' },
  sewer2: { name: 'City of Calgary', title: 'What are sewage backups?', url: 'https://www.calgary.ca/water/wastewater/sewage-backup.html' },
  water: { name: 'HealthLink BC', title: 'Disinfecting drinking water', url: 'https://www.healthlinkbc.ca/healthlinkbc-files/disinfecting-drinking-water' },
  foodWater: { name: 'Health Canada', title: 'Food and drinking water safety in an emergency', url: 'https://www.canada.ca/en/health-canada/services/food-drinking-water-safe-emergency.html' },
  food: { name: 'City of Toronto', title: 'Power failure and food safety', url: 'https://www.toronto.ca/community-people/health-wellness-care/health-programs-advice/food-safety/food-safety-at-home/power-failure-and-food-safety' },
  pharmacy: { name: 'College of Pharmacists of BC', title: 'Medications during a state of emergency', url: 'https://www.bcpharmacists.org/state-of-emergency' },
  insulin: { name: 'US CDC', title: 'Managing insulin in an emergency', url: 'https://www.cdc.gov/diabetes/articles/managing-insulin-in-emergency.html' },
  drugs: { name: 'US FDA', title: 'Safe drug use after a natural disaster', url: 'https://www.fda.gov/drugs/emergency-preparedness-drugs/safe-drug-use-after-natural-disaster' },
  stranded: { name: 'CAA', title: 'Stranded driver tips', url: 'https://www.caasco.com/-/media/caasco/advocacy/road-safety/stranded-driver/pdf/stranded-driver-tips-gcr-sco-brochure.pdf' },
  roads: { name: 'Government of BC', title: 'In case of emergency while driving', url: 'https://www2.gov.bc.ca/gov/content/transportation/driving-and-cycling/traveller-information/in-case-of-emergency' },
  bcFlood: { name: 'PreparedBC', title: 'Flood preparedness guide', url: 'https://www2.gov.bc.ca/assets/gov/public-safety-and-emergency-services/emergency-preparedness-response-recovery/embc/preparedbc/preparedbc-guides/preparedbc_flood_preparedness_guide_fillable.pdf' },
  alerts: { name: 'Government of BC', title: 'How emergency alerts work', url: 'https://www2.gov.bc.ca/gov/content/safety/public-safety/emergency-alerts/how-alerts-work' },
  alerts2: { name: 'Government of Quebec', title: 'What to do when you get an alert', url: 'https://alerte.gouv.qc.ca/en/a-propos/que-faire' },
  chemical: { name: 'Government of Canada', title: 'Hazardous material releases', url: 'https://www.canada.ca/en/services/policing/emergencies/preparedness/get-prepared/hazards-emergencies/chemical-releases/how-prepare.html' },
  bcSpill: { name: 'PreparedBC', title: 'Get prepared for a hazardous material spill', url: 'https://www2.gov.bc.ca/gov/content/safety/emergency-management/preparedbc/know-your-hazards/hazardous-material-spills' },
  tsunami: { name: 'PreparedBC', title: 'Earthquake and tsunami guide', url: 'https://www2.gov.bc.ca/assets/gov/public-safety-and-emergency-services/emergency-preparedness-response-recovery/embc/preparedbc/preparedbc-guides/earthquake_and_tsunami_guide.pdf' },
  rcTsunami: { name: 'Canadian Red Cross', title: 'How to prepare in case of a tsunami', url: 'https://www.redcross.ca/blog/2018/1/how-to-prepare-in-case-of-a-tsunami' },
  breakin: { name: 'RCMP', title: 'If you think someone broke in (Nanaimo, 2026)', url: 'https://rcmp.ca/en/bc/nanaimo/news/2026/02/4349883' },
  breakin2: { name: 'RCMP', title: 'After a break-in (Coquitlam, 2026)', url: 'https://rcmp.ca/en/bc/coquitlam/news/2026/10/4358128' },
  parcel: { name: 'Government of Canada', title: 'Suspicious packages', url: 'https://www.canada.ca/en/services/policing/emergencies/preparedness/get-prepared/hazards-emergencies/packages/how-prepare.html' },
  crowd: { name: 'Government of Australia', title: 'Demonstrations and unrest', url: 'https://www.smartraveller.gov.au/before-you-go/safety/demonstrations' },
  fraud: { name: 'Canadian Anti-Fraud Centre', title: "What to do if you're a victim of fraud", url: 'https://antifraudcentre-centreantifraude.ca/scams-fraudes/victim-victime-eng.htm' },
  phishing: { name: 'Get Cyber Safe', title: 'If you are a victim of a phishing scam', url: 'https://www.getcybersafe.gc.ca/en/resources/what-do-if-you-are-victim-phishing-scam' },
  illness: { name: 'Government of Canada', title: 'Respiratory infectious diseases: reduce your risk', url: 'https://www.canada.ca/en/public-health/services/diseases/respiratory-infectious-diseases-reduce-spread-personal-protective-measures.html' },
  coping: { name: 'Canadian Red Cross', title: 'Coping with the effects of disaster', url: 'https://cdn.redcross.ca/prodmedia/crc/documents/How-We-Help/Current-Emergency-Responses/Preparing-for-and-Coping-with-Effects-of-Disaster-2018-BC-Resources.pdf' },
  grounding: { name: 'Government of BC', title: 'Grounding activities for children and youth', url: 'https://www2.gov.bc.ca/assets/gov/health/managing-your-health/mental-health-substance-use/child-teen-mental-health/grounding_activities_for_children_youth.pdf' },
} as const;
export type ElseSourceId = keyof typeof ELSE_SOURCES;

const ALERTS: Go = { label: 'See alerts', href: '/alerts' };
const PLAN: Go = { label: 'Open my plan', href: '/step/plan?now=1' };
const PEOPLE: Go = { label: 'See my people', href: '/people' };
const PLACES: Go = { label: 'See my places', href: '/places' };
const RECORDS: Go = { label: 'Open my damage record', href: '/recover?part=record' };

export const ELSE: Record<string, Node> = {
  else: q('What is the problem?', 'help-buoy', [
    { label: 'Someone is missing', icon: 'search', to: 'missing' },
    { label: 'Power, phones or internet are out', icon: 'flash', to: 'outage' },
    { label: 'A storm, heat or cold', icon: 'thunderstorm', to: 'weather' },
    more('else2'),
  ]),
  outage: q('What is out?', 'flash', [
    { label: 'The power', icon: 'flash', to: 'power' },
    { label: 'Phones or internet', icon: 'cloud-offline', to: 'nonet' },
  ], 'If everything is out, start with the power.'),
  else2: q('What is the problem?', 'help-buoy', [
    { label: 'Something is wrong at home', icon: 'home', to: 'homefix' },
    { label: 'Water, food or medicine', icon: 'nutrition', to: 'supplies' },
    { label: 'Stuck, cut off or out of touch', icon: 'car', to: 'stranded' },
    more('else3'),
  ]),
  else3: q('What is the problem?', 'help-buoy', [
    { label: 'I got an emergency alert', icon: 'notifications', to: 'alert' },
    { label: 'A spill or a strange smell', icon: 'flask', to: 'spill' },
    { label: 'Crime, or something suspicious', icon: 'eye', to: 'crime' },
    more('else4'),
  ]),
  else4: q('What is the problem?', 'help-buoy', [
    { label: 'A scam, or a hacked account', icon: 'card', to: 'scam' },
    { label: 'A sickness is spreading', icon: 'medkit', to: 'sickness' },
    { label: 'I feel overwhelmed', icon: 'heart', to: 'overwhelmed' },
    more('other'),
  ]),
  other: a('Stay safe and get information', 'information-circle', ['plan', 'alerts', 'rcmpCall'], [
    ['If anyone is in danger, call 911.', CALL],
    ['Check the latest alert and your radio.', ALERTS],
    ['Follow your household plan.', PLAN],
    ['Ask a neighbour what they know.', PEOPLE],
    ['Search the guides on this phone.', { label: 'Ask the assistant', href: '/ask' }],
  ], { links: [{ label: 'Start again', icon: 'refresh', to: 'start' }] }),

  // Outages.
  powerOk: a('Ride out the outage', 'flashlight', ['outage', 'hydroOut', 'bcOut'], [
    'Check your breakers, and look if the neighbours have power. Report it to your power company.',
    'Use flashlights, not candles.',
    'Turn off heaters, the stove and electronics. Leave one light on, so you know when power is back.',
    'Keep the fridge and freezer closed.',
    'Never run a generator, barbecue or camp stove indoors. Keep a generator 6 metres from any building.',
    ['Check on neighbours who live alone.', PEOPLE],
  ], {
    links: [
      { label: 'It is getting cold inside', icon: 'snow', to: 'noheat' },
      { label: 'Is my food still safe?', icon: 'nutrition', to: 'food' },
    ],
  }),
  nonet: a('You can still do everything here', 'cloud-offline', ['telecom', 'plan'], [
    ['This app works with no internet. Your plan, guides and contacts are on this phone.', PLAN],
    'Text instead of calling. A text can get through when a call cannot. The app sends your messages when a connection returns.',
    'Turn on a battery or crank radio for official news.',
    'Save your battery: dim the screen and close other apps.',
    ['Go to your meeting place if you planned to.', PLACES],
    ['Check on the neighbours on your list.', PEOPLE],
  ], {
    showPlan: true,
    links: [
      { label: 'I need 911 and cannot get through', icon: 'call', to: 'nocall' },
      { label: 'I cannot reach my people', icon: 'people', to: 'reach' },
    ],
  }),

  // Weather.
  weather: q('What is the weather doing?', 'thunderstorm', [
    { label: 'Thunder, lightning or hail', icon: 'thunderstorm', to: 'thunder' },
    { label: 'Strong wind, or a tornado', icon: 'cloudy', to: 'windy' },
    { label: 'Snow, ice or deep cold', icon: 'snow', to: 'winter' },
    { label: 'Very hot', icon: 'sunny', to: 'heatwave' },
  ]),
  thunder: a('Get inside', 'thunderstorm', ['thunder', 'summer'], [
    'Go into a building or a closed vehicle now. Nowhere outside is safe.',
    'Stay away from windows and doors. The basement or a middle room is best.',
    'No bath, shower or running water. Do not touch plugged-in things, metal pipes or a corded phone.',
    'Driving? Pull over, away from trees and poles. Stay in and do not touch metal.',
    'Cannot get inside? Keep away from anything tall, and do not be the highest point.',
    'Wait 30 minutes after the last thunder.',
  ]),
  windy: q('Could it be a tornado?', 'cloudy', [
    { label: 'Yes, or I am not sure', icon: 'alert', to: 'tornado', urgent: true },
    { label: 'No, just strong wind', icon: 'close', to: 'gale' },
  ], 'Signs: a very dark or greenish sky, a funnel-shaped cloud, or a rumbling or whistling sound.'),
  tornado: a('Go to the lowest inside room', 'shield', ['tornado', 'summer'], [
    'Go to the basement, or a small middle room on the lowest floor. Do not use an elevator.',
    'Stay away from windows. Get under something sturdy, and cover your head and neck.',
    'In a mobile home? Go to the nearest sturdy building now.',
    'Driving? Do not try to outrun it. Go to the nearest solid building.',
    'Nowhere to go? Lie flat in a ditch and cover your head. Never go under a bridge.',
    'Stay covered for a minute after it passes. Then stay 10 metres from fallen power lines.',
  ]),
  gale: a('Stay in, away from windows', 'home', ['wind', 'bcStorm', 'summer'], [
    'Stay in a room without outside walls or windows, if you can.',
    'Bring in loose things from outside only if it is safe.',
    'Outside? Keep away from trees, and watch for things blowing or falling.',
    'Driving? Slow down, hold the wheel with both hands, and keep back from tall trucks.',
    ['A power line is down? Stay 10 metres back.', { label: 'What to do near a power line', to: 'lines' }],
  ]),
  winter: q('Where are you?', 'snow', [
    { label: 'At home, with heat', icon: 'home', to: 'winterHome' },
    { label: 'At home, with no heat', icon: 'snow', to: 'noheat' },
    { label: 'Stuck in a vehicle', icon: 'car', to: 'winterCar' },
    { label: 'At home, before the storm', icon: 'time', to: 'plan:winter.coming' },
  ]),
  winterHome: a('Stay in and stay warm', 'home', ['winter', 'cold', 'rcWinter'], [
    'Stay home until it passes, if you can. Bring pets inside.',
    'Keep outside vents and exhausts clear of snow and ice.',
    'Pipes might freeze? Let a tap trickle.',
    'Going out? Dress for the wind, take someone with you, and come in if your fingers or toes go numb.',
    'Shovel slowly and take breaks.',
    ['Check on neighbours if it is safe to go.', PEOPLE],
  ], { links: [{ label: 'Someone is very cold', icon: 'snow', to: 'cold' }] }),
  noheat: a('Keep the warmth in', 'snow', ['nwsCold', 'cold', 'bcOut'], [
    'Stay together in one room, and close off the others.',
    'Close the curtains. Put towels along the bottom of the doors.',
    'Wear loose, warm layers, a hat and mitts. Use blankets. Have warm food and drinks if you can.',
    'Never heat with an oven, barbecue, camp stove or outdoor heater. The fumes can kill.',
    'Let a tap trickle so pipes do not freeze.',
    ['Too cold to stay, or fingers and toes going numb? Go somewhere heated.', PLACES],
  ], { links: [{ label: 'Someone is very cold', icon: 'snow', to: 'cold' }] }),
  winterCar: a('Stay with your vehicle', 'car', ['caa', 'winter', 'blizzard'], [
    ['Call for help. Say where you are. In danger? Call 911.', CALL],
    'Stay inside, unless other traffic could hit you.',
    'Clear snow from the exhaust pipe before you run the engine. Check it often.',
    'Run the engine as little as you can, with a window slightly open on the side away from the wind.',
    'Put a hat on. Keep moving your arms and legs, and stay awake. Do not shovel or push hard.',
    'Turn on the inside light, so people can see you.',
  ], { links: [{ label: 'Someone is very cold', icon: 'snow', to: 'cold' }] }),
  heatwave: a('Keep cool', 'sunny', ['heat', 'hlHeat'], [
    'Stay in the coolest room. Use air conditioning if you have it. A fan alone may not be enough.',
    'Keep windows and curtains closed in the day. Open up in the evening when it is cooler, if the air is not smoky.',
    'Drink water often. Take cool showers or baths, or wear a wet shirt.',
    ['Over 31 °C inside is dangerous. Go somewhere cooler, such as a library or a friend with air conditioning.', PLACES],
    ['Check on people who are older, ill or alone, several times a day.', PEOPLE],
    'Never leave a child or pet in a parked vehicle.',
  ], { links: [{ label: 'Someone feels ill from the heat', icon: 'thermometer', to: 'hot' }] }),

  // At home.
  homefix: q('What is wrong?', 'home', [
    { label: 'No heat', icon: 'snow', to: 'noheat' },
    { label: 'A burst or frozen pipe', icon: 'water', to: 'pipes' },
    { label: 'Sewage is backing up', icon: 'warning', to: 'sewage' },
    { label: 'Fire, gas smell or an alarm', icon: 'flame', to: 'burning' },
  ]),
  pipes: q('Is water leaking?', 'water', [
    { label: 'Yes', icon: 'water', to: 'burst' },
    { label: 'No, the pipe is frozen', icon: 'snow', to: 'frozen' },
  ]),
  burst: a('Shut off the water', 'water', ['pipe', 'sewer'], [
    'Turn off the main water valve. It is usually where the pipe enters the home, near the meter.',
    'Water near outlets, wires or the electrical panel? Stay out of it, and call your power company.',
    'Cannot turn it off? Call your town or water provider.',
    'Renting? Tell your landlord. If you own it, call a plumber.',
    ['Take photos of the damage before you clean up, and call your insurer.', RECORDS],
  ]),
  frozen: a('Thaw it slowly', 'snow', ['frozen'], [
    'Find your main water valve first. If the pipe splits, turn it off.',
    'Open the cold tap, so water can run as the ice melts.',
    'Warm the pipe with a hair dryer, a heating pad or warm towels.',
    'Never use a torch, a propane heater or any flame.',
    'Stay with it. It can take 1 to 6 hours.',
    'Still no water? Call a plumber, or your landlord.',
  ], { links: [{ label: 'It is leaking', icon: 'water', to: 'burst' }] }),
  sewage: a('Stop using water', 'warning', ['sewer', 'sewer2'], [
    'Do not flush, or use sinks, showers or drains.',
    'Keep everyone out. It can make you sick. Wear gloves, boots and a mask if you must go in.',
    'Water near outlets, wires or the furnace? Stay out, and call your power or gas company.',
    'Call your town, or your landlord if you rent. You may need a plumber.',
    ['Take photos of the damage, and call your insurer.', RECORDS],
  ]),

  // Water, food and medicine.
  supplies: q('What do you need?', 'nutrition', [
    { label: 'Safe drinking water', icon: 'water', to: 'tapwater' },
    { label: 'To know if my food is safe', icon: 'nutrition', to: 'food' },
    { label: 'Medicine', icon: 'medical', to: 'meds' },
  ]),
  tapwater: a('Make water safe', 'water', ['water', 'foodWater'], [
    'Use bottled water first, if you have it.',
    'Or boil it for at least 1 minute. Higher than 2,000 metres, boil it for 2.',
    'Cannot boil? Add 2 drops of plain, unscented 5.25% household bleach to each litre. Stir, and wait 30 minutes.',
    'Cloudy or very cold water needs 4 drops for each litre, and 1 to 2 hours.',
    'Fuel or chemicals in it? Do not use it. Boiling and bleach will not help.',
    'Use safe water to drink, cook, make ice or baby formula, brush teeth and fill pet bowls.',
  ], { note: 'If officials say to boil your water, or you are not sure it is clean.' }),
  food: a('Check your food', 'nutrition', ['foodWater', 'food'], [
    'Keep the doors closed. A fridge stays cold for about 4 hours.',
    'A full freezer stays frozen for about 48 hours. Half full, about 24.',
    'Fridge off for longer? Throw out meat, fish, eggs, milk, leftovers and cut fruit.',
    'Throw out food that was at room temperature for 2 hours or more.',
    'Frozen food with ice crystals, or still fridge cold, can be frozen again.',
    'Never taste food to check it. If in doubt, throw it out.',
  ]),
  meds: a('Get the medicine you need', 'medical', ['pharmacy', 'insulin', 'drugs'], [
    'Go to any open pharmacy. Ask the pharmacist for an emergency supply.',
    ['No pharmacy open? Call 8-1-1 for advice.', NURSE],
    ['Could someone die without it? Call 911, or go to the nearest hospital.', CALL],
    'Keep insulin cool and out of the sun, but do not let it freeze.',
    'If it got warm and they need it to live, use it until you can replace it. Check blood sugar often.',
    'Throw out medicine that is wet or touched flood water, and replace it soon.',
  ], { note: 'For medicine that is lost, running low, or needs a fridge, such as insulin.', links: [{ label: 'Medical equipment needs power', icon: 'battery-charging', to: 'powerMed' }] }),

  // Stuck, cut off, or out of touch.
  stranded: q('Which is closest?', 'car', [
    { label: 'My vehicle broke down', icon: 'build', to: 'breakdown' },
    { label: 'Stuck in snow', icon: 'snow', to: 'winterCar' },
    { label: 'The road is closed or flooded', icon: 'trail-sign', to: 'road' },
    { label: 'I cannot reach my people', icon: 'people', to: 'reach' },
  ]),
  breakdown: a('Get clear of traffic', 'build', ['stranded'], [
    'Pull well off the road if you can. Turn on your flashers.',
    ['Stopped in a traffic lane? Keep seatbelts on and call 911.', CALL],
    'Get out only if there is a safer place away from the road. Use the side away from traffic.',
    'Do not push the vehicle, or stand in front of it or behind it.',
    'Note signs and landmarks. Call roadside help, then a friend.',
    'Waiting inside? Lock the doors, open a window a crack, and do not run the engine for long.',
  ]),
  road: a('Turn around', 'trail-sign', ['roads', 'bcFlood'], [
    'Never cross a flooded road.',
    'Water rising around your vehicle? Leave it, and go to higher ground.',
    ['Check official road reports and the radio for another way.', ALERTS],
    'Keep emergency routes clear for responders.',
    ['Snow slide ahead, and you cannot turn around? Stay in with your seatbelt on, and call 911.', CALL],
    ['Text someone where you are and which way you are going.', PEOPLE],
  ]),
  reach: a('Find your people', 'people', ['telecom', 'plan'], [
    ['See who has checked in.', PEOPLE],
    'Text instead of calling. If you call, keep it short.',
    'Ask one person who lives far away to pass messages between you.',
    ['Go to the meeting place in your plan, if it is safe.', PLACES],
  ], { links: [{ label: 'I think someone is missing', icon: 'search', to: 'missing' }] }),

  // Alerts and spills.
  alert: q('What does it tell you to do?', 'notifications', [
    { label: 'Leave', icon: 'exit', to: 'order', urgent: true },
    { label: 'Stay inside', icon: 'home', to: 'shelter' },
    { label: 'Get to high ground: tsunami', icon: 'boat', to: 'tsunami' },
    more('alertOther'),
  ], 'Read the whole message, and check which area it names. Alerts can reach phones outside that area.'),
  alertOther: a('Do what the alert says', 'notifications', ['alerts', 'alerts2'], [
    'Stop what you are doing and read all of it.',
    'Check if you are in the area it names.',
    'If you are, do what it says right away.',
    ['Check it with your local government or the radio.', ALERTS],
    ['Told to boil water?', { label: 'Make water safe', to: 'tapwater' }],
    ['Make sure your neighbours know.', PEOPLE],
  ]),
  shelter: a('Stay inside and seal up', 'home', ['chemical', 'bcSpill'], [
    'Go inside and stay there. Close all doors and windows.',
    'Turn off the furnace, air conditioner, fans and dryer. Close the fireplace damper.',
    'Go to an inside room, far from windows and doors.',
    'Seal gaps with tape, plastic or wet towels.',
    'Listen to the radio. Text instead of calling, unless someone is in danger.',
    'Stay in until officials say you can leave.',
  ], { note: 'For when officials say to shelter in place, or there is a chemical in the air outside.' }),
  spill: q('Where is it?', 'flask', [
    { label: 'Close to me, outside', icon: 'walk', to: 'spillAway' },
    { label: 'In this building', icon: 'home', to: 'spillAway' },
    { label: 'Outside, and I am indoors', icon: 'cloud', to: 'shelter' },
    { label: 'It smells like rotten eggs', icon: 'flame', to: 'gas' },
  ]),
  spillAway: a('Get away from it', 'walk', ['chemical', 'hlChem'], [
    'Move away as fast as you can. If it is in the building, get out.',
    'Do not touch it or walk through it.',
    ['Call 911 once you are clear.', CALL],
    ['On your skin or clothes?', { label: 'How to rinse it off', to: 'burnChem' }],
    ['Told to stay inside?', { label: 'How to seal up', to: 'shelter' }],
    'Do not go back until officials say it is safe.',
  ], { links: [{ label: 'Someone breathed it in', icon: 'cloud', to: 'fumes' }] }),
  tsunami: a('Go to high ground now', 'trending-up', ['tsunami', 'rcTsunami'], [
    'Leave the coast now, on foot if you can. Go as high or as far inland as possible.',
    'Do not wait for an alert if the ground shook for 20 seconds or more, the sea pulls back, or you hear a roar.',
    'Cannot reach high ground? Go to the third floor or higher of a building.',
    'Never go to the shore to watch.',
    'Stay up there. Waves can come for hours, and the first may not be the biggest.',
    'Go back only when officials say it is all clear.',
  ], { showPlan: true }),

  // Crime, scams, sickness and stress.
  crime: q('Which is closest?', 'eye', [
    { label: 'Someone broke in', icon: 'home', to: 'breakin' },
    { label: 'A suspicious package', icon: 'cube', to: 'parcel' },
    { label: 'An angry crowd or protest', icon: 'megaphone', to: 'crowd' },
    { label: 'Someone is threatening me', icon: 'hand-left', to: 'threat' },
  ]),
  breakin: a('Stay out and call', 'home', ['breakin', 'breakin2'], [
    'They could still be inside. Do not go in.',
    ['Go to a neighbour or your vehicle, and call 911.', CALL],
    'Do not look around or face anyone yourself.',
    'When police say you can go in, do not touch or move anything.',
    ['List what is missing or broken, and take photos. Get the police file number and call your insurer.', RECORDS],
  ], { links: [{ label: 'They are in here with me', icon: 'alert', to: 'attack' }] }),
  parcel: a('Leave it alone', 'cube', ['parcel'], [
    'Do not touch, shake or smell it.',
    'Get everyone out of the room and keep them away.',
    ['Call 911 from a safe place.', CALL],
    'Touched it? Wash your hands with soap and water.',
    'Something spilled from it? Close the door. Take off clothes it touched and seal them in a plastic bag.',
    'Wait somewhere safe for responders.',
  ]),
  crowd: a('Leave when it is safe', 'megaphone', ['crowd'], [
    'Move away from it as soon as you safely can.',
    'Do not join in, even if you agree with them.',
    'Do not take photos or videos.',
    'Change your plans, and keep away until it is over.',
    ['Someone is hurt or in danger? Call 911.', CALL],
  ]),
  scam: a('Stop it from spreading', 'card', ['fraud', 'phishing'], [
    'Stop. Send no more money, and do not reply.',
    'Call your bank or card company right away.',
    'Change the passwords that were used, and turn on two-step sign-in.',
    'Keep every message and receipt. Report it to police and get a file number.',
    ['Report it to the Canadian Anti-Fraud Centre.', { label: 'How to report', url: 'https://antifraudcentre-centreantifraude.ca/scams-fraudes/victim-victime-eng.htm' }],
    'Someone offers to get your money back for a fee? That is often a second scam.',
  ]),
  sickness: a('Keep it from spreading', 'medkit', ['illness'], [
    'Sick? Stay home, and away from others in the home if you can.',
    'Wear a mask that fits well when you are near others.',
    'Let in fresh air. Open a window or run an air purifier.',
    'Wash your hands for 20 seconds, often. Clean things that many people touch.',
    'Have one healthy person care for whoever is sick.',
    ['For advice, call 8-1-1. If someone struggles to breathe, call 911.', NURSE],
  ], { links: [{ label: 'Someone is very ill', icon: 'pulse', to: 'hurt' }] }),
  overwhelmed: a('Take it one step at a time', 'heart', ['grounding', 'coping', 'suicide'], [
    'Put your feet flat on the ground. Take 10 slow breaths, and count each one.',
    'Drink some water. Eat and rest when you can.',
    ['Be with someone, or text them.', PEOPLE],
    'Pick one small thing to do next. Leave the rest for later.',
    'Children with you? Hold them, tell them what is happening in simple words, and what you will do next.',
    ['Too much to carry? Call or text 9-8-8, day or night.', { label: 'Call 9-8-8', tel: '988' }],
  ], { note: 'Feeling scared, angry or numb is normal in an emergency.' }),
};
