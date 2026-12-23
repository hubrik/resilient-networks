// Trip details that go with a timed check-in, and the words to read out if someone is overdue.
// What police and searchers ask for: docs/vital-info.md.
import type { Shown } from './sheet.ts';

export type TripKey = 'route' | 'vehicle' | 'wearing' | 'looks' | 'gear' | 'health';
export type Trip = Partial<Record<TripKey, string>>;
export const TRIP_FIELDS: { key: TripKey; label: string; said: string; hint: string; max: number }[] = [
  { key: 'route', label: 'Route, and where you will turn around', said: 'Planned route', hint: 'e.g. Pulpit Rock trail from Johnstone Road, up to the flagpole', max: 300 },
  { key: 'vehicle', label: 'Vehicle, plate, and where it is parked', said: 'Vehicle', hint: 'e.g. Blue Subaru, AB1 23C, at the trailhead', max: 200 },
  { key: 'wearing', label: 'Clothing', said: 'Wearing', hint: 'e.g. Red jacket, black pants, grey hat', max: 200 },
  { key: 'looks', label: 'What you look like', said: 'Description', hint: 'Age, height, build and hair', max: 200 },
  { key: 'gear', label: 'Who is with you, and what you carry', said: 'With them', hint: 'e.g. Alone with a dog. Headlamp, no tent', max: 200 },
  { key: 'health', label: 'Medical needs a searcher should know', said: 'Medical', hint: 'e.g. Needs insulin by 6 pm', max: 200 },
];
/** Keeps only known, filled-in lines, whether typed here or sent by another phone. Null when there are none. */
export function tripOf(x: unknown): Trip | null {
  if (!x || typeof x !== 'object') return null;
  const out: Trip = {};
  for (const f of TRIP_FIELDS) {
    const v = (x as Record<string, unknown>)[f.key];
    if (typeof v === 'string' && v.trim()) out[f.key] = v.trim().slice(0, f.max);
  }
  return Object.keys(out).length ? out : null;
}
export const readTrip = (json: string): Trip | null => {
  try {
    return tripOf(JSON.parse(json || 'null'));
  } catch {
    return null;
  }
};
export const tripLines = (t: Trip | null): [string, string][] => (t ? TRIP_FIELDS.filter((f) => t[f.key]).map((f) => [f.said, t[f.key]!]) : []);

/** What to say to police, in the order they ask. Lines nobody filled in are left as questions, so the caller can think of an answer. */
export function overdueWords(x: { name: string; due: string; started: string; note: string; heard: string; trip: Trip | null; sheet?: Shown | null }): [string, string][] {
  const t = x.trip ?? {};
  const s = x.sheet;
  const me = s?.people.find((p) => p.name.trim().toLowerCase() === x.name.trim().toLowerCase());
  const looks = t.looks || [me?.age && `${me.age} years old`, s?.looks].filter(Boolean).join(', ');
  return [
    ['Start with', `I want to report a missing person. ${x.name} is overdue. They planned to check in by ${x.due}, and have not.`],
    ['Last heard from', x.heard || `They started this check-in ${x.started}.`],
    ['Where they were going', [x.note, t.route].filter(Boolean).join('. ') || 'I do not know. (Think: where do they usually go?)'],
    ['How they travelled', t.vehicle || s?.vehicle || 'I do not know. (Is their car at home?)'],
    ['Description', looks || 'Give their age, height, build and hair.'],
    ['Clothing', t.wearing || 'I do not know. (What do they usually wear outside?)'],
    ...(t.gear ? [['With them', t.gear] as [string, string]] : []),
    ['Medical needs', [t.health, me?.help?.join(', '), me?.note].filter(Boolean).join('. ') || 'Say what you know about their health and medication.'],
  ];
}
