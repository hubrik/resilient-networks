// What someone is to me. A person can be several things at once, so the types sit in one line of text, with my own words after them.
import type { Circle } from '../../content/recover';

/** Each type, with where it sorts someone and what ticking it turns on. */
export const TYPES: { label: string; circle: Circle; key?: boolean; check?: boolean }[] = [
  { label: 'Lives with me', circle: 'household', key: true },
  { label: 'Family', circle: 'family', key: true },
  { label: 'Extended family', circle: 'family' },
  { label: 'Friend', circle: 'family' },
  { label: 'Neighbour', circle: 'neighbours' },
  { label: 'Out-of-area contact', circle: 'family', key: true },
  { label: 'Someone I check on', circle: 'neighbours', check: true },
  { label: 'Local resource', circle: 'resources' },
];

/** The closest one wins: a friend who lives with me is household, and a neighbour who is also a local resource is still one of my people. */
const CLOSEST: Circle[] = ['household', 'family', 'neighbours', 'resources'];
export const circleOf = (types: string[]): Circle =>
  CLOSEST.find((c) => TYPES.some((x) => x.circle === c && types.includes(x.label))) ?? 'family';

/** People sorted by hand before types did it get the type that says the same. */
const SAYS: Partial<Record<Circle, string>> = { household: 'Lives with me', neighbours: 'Neighbour', resources: 'Local resource' };

export function readRole(role: string, circle: Circle): { types: string[]; own: string } {
  const types: string[] = [];
  const own: string[] = [];
  for (const part of role.split(',').map((x) => x.trim()).filter(Boolean)) {
    const known = TYPES.find((x) => x.label.toLowerCase() === part.toLowerCase());
    if (!known) own.push(part);
    else if (!types.includes(known.label)) types.push(known.label);
  }
  const says = SAYS[circle];
  if (says && !TYPES.some((x) => x.circle === circle && types.includes(x.label))) types.push(says);
  return { types, own: own.join(', ') };
}

export const writeRole = (types: string[], own: string) =>
  [...TYPES.filter((x) => types.includes(x.label)).map((x) => x.label), own.trim()].filter(Boolean).join(', ');
