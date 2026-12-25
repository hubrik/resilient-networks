// The one place to go, how far it is, and why this one.
import { bearing, direction, distance, howFar, type Point } from '../lib/core/geo.ts';
import type { Destination } from '../lib/core/goto.ts';
import { Fact } from './EmergencyKit';

const ABOUT = { near: '', far: 'Your meeting place farther away.', shelter: 'You saved it as a shelter or reception centre. Check that it is open.' };

export function GoTo({ to, leaving, here, label, first, big }: { to: Destination | null; /** Getting out of the area, so there is always an answer: the officials’ route. */ leaving: boolean; here: Point | null; label: string; first?: boolean; big?: boolean }) {
  if (!to || (!to.name && !to.not.length && !leaving)) return <Fact first={first} big={big} icon="flag" label={label} value="" />;
  const far = here && to.spot ? howFar(distance(here, to.spot)) : '';
  const note = [
    to.kind && ABOUT[to.kind],
    far && (far === 'here' ? 'You are there.' : `${far} ${direction(bearing(here!, to.spot!))}, in a straight line.`),
    ...to.not.map((n) => `Not “${n.name}”: ${n.why}.`),
  ].filter(Boolean).join(' ');
  return <Fact first={first} big={big} icon="flag" label={to.name ? label : 'Where to go'} value={to.name ?? (leaving ? 'Follow the route officials give' : 'Follow officials')} note={note} />;
}
