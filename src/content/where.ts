// The wildfire steps for someone who is not at home. Each version is written ahead of time, and the phone
// only picks one. What is in tree.ts and plans.ts is for someone at home, or when nobody knows.
// Driving and being caught in a vehicle follow the Government of Alberta (PLAN_SOURCES.vehicle). The rest is
// our own wording, for the local emergency program and a fire chief to check.
import type { Where } from '../lib/core/where.ts';
import { ALERTS, CALL, KIT, PEOPLE, PLACES, type Go, type Step } from './tree.ts';

export type Version = {
  /** Where the guide's own title would be wrong: someone who is away may not be the one who has to leave. */
  title?: string;
  /** In place of the guide's own steps. */
  steps: Step[];
  /** The plan's own jobs that only make sense at home, or that these steps replace. They stay one tap away. */
  drop: string[];
};
export type Elsewhere = Exclude<Where, 'home'>;
const ESS: Go = { label: 'Register online', url: 'https://ess.gov.bc.ca/' };
const v = (steps: (string | [string, Go])[], drop: string[] = [], title?: string): Version => ({ title, steps: steps.map((s) => (typeof s === 'string' ? { text: s } : { text: s[0], go: s[1] })), drop });

const REACH: [string, Go] = ['Someone may be at home? Call and tell them to leave now.', PEOPLE];
const MISSING: [string, Go] = ['Cannot reach them? Call 911 and say who may be there.', CALL];
const ANIMALS = 'Pets or livestock left behind? Tell officials where they are.';
const CAUGHT: [string, Go] = ['Cannot get out? Call 911. Stay in the vehicle, and do not try to escape on foot.', CALL];
const REGISTER: [string, Go] = ['Register with Emergency Support Services when you arrive.', ESS];

export const VERSIONS: Record<string, Record<Elsewhere, Version>> = {
  'plan:wildfire.here': {
    close: v(['Get away from where you are, with everyone who is with you. Do not go home for things.'], ['outnow']),
    // “The fire is here” can mean here, or at home. The first is the one that cannot wait.
    away: v([
      'Is it close to you? Move away from it now, with everyone who is with you.',
      'Is it near your home? Do not go there.',
      REACH, MISSING,
      ['Tell your groups you are away, so nobody searches for you.', PEOPLE],
    ], ['outnow', 'awayfrom', 'tell']),
    road: v([
      'Turn away from the fire, if you can do it safely.',
      'Close windows and vents. Drive slowly, with low beams on.',
      CAUGHT,
      'If you must stop, stop off the road, away from trees and flames.',
    ], ['outnow', 'awayfrom']),
  },
  ready: {
    close: v([
      ['Go home and get ready only if there is no Order there, the road is open, and you see no flames.', ALERTS],
      ['Put your kit, medication and pets in the car, facing out.', KIT],
      'Close all windows and doors.',
      ['Check on the neighbours on your list.', PEOPLE],
      ['Keep listening for an Order. If it comes, do not go home first.', ALERTS],
    ]),
    away: v([
      'Is the Alert where you are? Get ready to leave from there.',
      ['Find out if anyone is at your home, or any pet.', PEOPLE],
      ['Ask someone nearby to help them get ready, or to bring them to you.', PEOPLE],
      ['Thinking of going home? Only if there is no Order, someone there needs you, the road is open, and you can leave again quickly.', ALERTS],
      ['Agree where you will all meet, outside the Alert area.', PLACES],
      ['Keep listening for an Order. If it comes, do not go there.', ALERTS],
    ], ['pets', 'medicine', 'power', 'papers', 'nocar', 'route'], 'Evacuation Alert'),
    road: v([
      'Stop somewhere safe, off the road.',
      ['Check if there is an Order, or a closed road, ahead of you.', ALERTS],
      'Then tap Change above, and say if you are close to home or away from home.',
    ], ['pets', 'livestock', 'help', 'medicine', 'power', 'papers', 'nocar', 'route']),
  },
  order: {
    close: v([
      ['Leave from where you are, by the route officials give. Do not go home first.', ALERTS],
      REACH, MISSING, ANIMALS,
      ['Tell your people where you are going.', PEOPLE],
      REGISTER,
    ], ['gates', 'tell']),
    away: v([
      ['Is the Order where you are? Leave now, by the route officials give.', ALERTS],
      'Is it at your home? Do not go back, for anything.',
      REACH, MISSING, ANIMALS,
      ['Tell your people you are away, and agree where to meet.', PEOPLE],
    ], ['gates', 'tell'], 'Evacuation Order'),
    road: v([
      ['Follow the official route out. Do not turn back.', ALERTS],
      'Close windows and vents. Drive slowly, with low beams on.',
      CAUGHT, REACH, MISSING, REGISTER,
    ], ['gates']),
  },
};
/** The version of a screen for where someone is. None at home, when it is not known, or when it makes no difference. */
export const versionAt = (id: string, where: Where | null): Version | null => (where && where !== 'home' && Object.hasOwn(VERSIONS, id) ? VERSIONS[id][where] : null);
export const asksWhere = (id: string) => Object.hasOwn(VERSIONS, id);
