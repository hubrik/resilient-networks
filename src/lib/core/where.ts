// Where someone is compared with their home, from the phone's own position. Pure, and never leaves the phone.
import { distance, valid, type Point } from './geo.ts';

/** On the road is only ever said by the person. The phone does not guess it. */
export type Where = 'home' | 'close' | 'away' | 'road';
/** Starting values, to be tried on real phones. */
export const AT_HOME = 150;
export const CLOSE = 2000;
/** A position older than this may be from somewhere else. */
export const RECENT = 5 * 60_000;

const at = (m: number): Where => (m <= AT_HOME ? 'home' : m <= CLOSE ? 'close' : 'away');
/**
 * Null when the phone cannot tell, so the app asks. `within` is how many metres off the position may be: an
 * iPhone set to approximate location can be 5 km off or more, which does not tell home from away.
 */
export function whereAmI(here: Point | null, within: number | null, homes: Point[]): Where | null {
  const own = homes.filter(valid);
  if (!here || !valid(here) || within === null || !own.length) return null;
  const far = Math.min(...own.map((h) => distance(here, h)));
  const [least, most] = [at(Math.max(0, far - within)), at(far + within)];
  // Indoors a phone is often this far off, so a small doubt goes by the most likely answer.
  return least === most || within <= AT_HOME ? at(far) : null;
}
