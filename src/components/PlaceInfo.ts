// The kinds of place, and how one reads in a line.
import type Ionicons from '@expo/vector-icons/Ionicons';
import type { Item } from '../db';
import { bearing, direction, distance, howFar, type Point } from '../lib/core/geo.ts';

export const TYPES: [string, string, keyof typeof Ionicons.glyphMap][] = [
  ['meet', 'Meeting place', 'flag-outline'],
  ['shelter', 'Shelter or reception centre', 'home-outline'],
  ['water', 'Water', 'water-outline'],
  ['route', 'Road or route', 'trail-sign-outline'],
  ['hazard', 'Danger: stay away', 'warning-outline'],
];
export const typeName = (k?: string) => TYPES.find(([t]) => t === k)?.[1] ?? 'Place';
export const typeIcon = (k?: string) => TYPES.find(([t]) => t === k)?.[2] ?? 'location-outline';

/** "120 m north", or null until the phone knows where it is. */
export function away(here: Point | null, i: Item): string | null {
  if (!here) return null;
  const p = i.data as Point;
  const far = howFar(distance(here, p));
  return far === 'here' ? 'you are here' : `${far} ${direction(bearing(here, p))}`;
}
