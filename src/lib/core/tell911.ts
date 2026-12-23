// What to tell 911 about where you are. GPS works with no signal, so this does too.
// Coordinates, not a three-word address: search and rescue teams in BC advise against those.
import { showPoint, type Point } from './geo.ts';

export type Fix = Point & { /** Radius in metres. */ accuracy: number | null; /** When the phone found it. */ at: number };

/** Older than this, someone in a vehicle or on foot is likely somewhere else. */
const OLD = 2 * 60_000;
/** Wider than this, coordinates alone will not lead anyone to the right place. */
const WIDE = 100;

/** "49.49280 north" and "117.29480 west": a minus sign is easy to miss when read aloud. */
export const sayPoint = (p: Point): [string, string] =>
  [`${Math.abs(p.lat).toFixed(5)} ${p.lat < 0 ? 'south' : 'north'}`, `${Math.abs(p.lon).toFixed(5)} ${p.lon < 0 ? 'west' : 'east'}`];

/** Rounded up, so it never sounds more exact than it is. */
const within = (m: number) => (m < 1000 ? `${Math.max(5, Math.ceil(m / 5) * 5)} metres` : `${Math.ceil(m / 1000)} km`);

/** How far to trust it, in words. */
export function trust(f: Fix, now: number): { text: string; poor: boolean } {
  const mins = Math.floor((now - f.at) / 60_000);
  const old = now - f.at > OLD;
  const wide = f.accuracy === null || f.accuracy > WIDE;
  const near = f.accuracy === null ? 'The phone cannot say how exact this is.' : `Right to within ${within(f.accuracy)}.`;
  return {
    text: [near, old && `Found ${mins} minutes ago, so you may have moved.`, (old || wide) && 'Say a landmark or road too.'].filter(Boolean).join(' '),
    poor: old || wide,
  };
}

/** A first text for 911 by satellite. Rogers asks for a name, a phone number and the location. */
export const textFor911 = (f: Fix | null, name: string, now: number) => [
  'EMERGENCY.',
  f ? `I am at ${showPoint(f)}${f.accuracy === null ? '' : `, within ${within(f.accuracy)}`}${now - f.at > OLD ? `, ${Math.floor((now - f.at) / 60_000)} minutes ago` : ''}.` : 'I am at: ',
  `My name: ${name}`,
  'My phone number: ',
  'What happened: ',
].join('\n');
