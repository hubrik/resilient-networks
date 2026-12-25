// Where to go in an emergency. One choice, so that every screen and the "I'm safe" text name the same place.
// Pure, and worked out on this phone. It never says that a road is open, or that a place is safe.
import { reaches, type Alert } from './alerts.ts';
import { distance, valid, type Point } from './geo.ts';
import { names } from './relevance.ts';

export type SavedPlace = Partial<Point> & {
  id: string; group_id: string; type?: string; what: string;
  /** A meeting place farther away, for when nobody can stay near home. */ far?: boolean;
  /** Plans it does not suit, such as "flood". */ unfit?: string[];
};
/** The dangers someone can mark a place as not suited to, by plan. */
export const DANGERS: [plan: string, label: string][] = [['wildfire', 'Wildfire'], ['flood', 'Flood'], ['quake', 'Earthquake']];

/** Where a home meets: what was written in the household plan, or else its saved places. */
export function meetsOf(said: { meet: string; meetFar: string }, places: Pick<SavedPlace, 'type' | 'what' | 'far'>[]): { near: string[]; far: string[] } {
  const saved = (far: boolean) => places.filter((p) => p.type === 'meet' && !!p.far === far).map((p) => p.what);
  return {
    // With only the far one written down, nobody has said that a saved place is the near one.
    near: said.meet ? [said.meet] : said.meetFar ? [] : saved(false),
    far: said.meetFar ? [said.meetFar] : saved(true),
  };
}

export type Known = {
  /** Evacuation Orders on this phone. They may be old, so they can rule a place out but never in. */ orders: Pick<Alert, 'area' | 'level'>[];
  homes: Point[]; places: SavedPlace[]; near: string[]; far: string[];
  /** The group of the family that lives here, if there is one. Its places come before those of other groups. */ family: string;
  here: Point | null;
};
export type Destination = {
  /** Null when nothing saved will do: then the officials' route is the answer. */ name: string | null;
  kind: 'near' | 'far' | 'shelter' | null; spot: Point | null;
  /** What was ruled out on the way, and why. */ not: { name: string; why: string }[];
};

/** The saved place that some words name, when there is no doubt which one. */
function find(text: string, k: Known): SavedPlace & Point | null {
  const all = k.places.filter((p): p is SavedPlace & Point => valid(p) && p.type !== 'hazard' && p.type !== 'home' && names(text, p.what));
  const own = all.filter((p) => !p.group_id || p.group_id === k.family);
  const [first, ...more] = own.length ? own : all;
  return first && more.every((p) => distance(p, first) < 300) ? first : null;
}
const inOrder = (k: Known, p: Point) => k.orders.some((o) => reaches(o, p));

/** Why not to go there, or null when nothing on this phone speaks against it. */
export function against(name: string, place: SavedPlace | null, near: boolean, plan: string, k: Known): string | null {
  const spot = place && valid(place) ? place : null;
  if (spot && inOrder(k, spot)) return 'an Evacuation Order covers it, or is very close';
  // Not on the map, so all that is known is that it is near home.
  if (!spot && near && k.homes.some((h) => inOrder(k, h))) return 'an Evacuation Order covers your home, or is very close';
  if (k.places.some((h) => h.type === 'hazard' && names(name, h.what) && (!spot || !valid(h) || distance(h, spot) < 300))) return 'it is marked as a danger';
  if (place?.unfit?.includes(plan)) return `it is marked as not suited to ${{ wildfire: 'a wildfire', flood: 'a flood', quake: 'an earthquake' }[plan] ?? 'this'}`;
  return null;
}

/** `leaving` is for getting out of the area, where a place near home is no use. */
export function whereTo(plan: string, leaving: boolean, k: Known): Destination {
  const not: Destination['not'] = [];
  const shelters = k.places.filter((p) => p.type === 'shelter' && valid(p));
  if (k.here) shelters.sort((a, b) => distance(k.here!, a as Point) - distance(k.here!, b as Point));
  const list: { kind: 'near' | 'far' | 'shelter'; name: string; place: SavedPlace | null }[] = [
    ...(leaving ? [] : k.near.map((name) => ({ kind: 'near' as const, name, place: find(name, k) }))),
    ...k.far.map((name) => ({ kind: 'far' as const, name, place: find(name, k) })),
    ...shelters.map((p) => ({ kind: 'shelter' as const, name: p.what, place: p })),
  ];
  if (leaving && !k.far.length) not.push(...k.near.map((name) => ({ name, why: 'it is near your home' })));
  for (const { kind, name, place } of list) {
    const why = against(name, place, kind === 'near', plan, k);
    if (!why) return { name, kind, spot: place && valid(place) ? { lat: place.lat, lon: place.lon } : null, not };
    not.push({ name, why });
  }
  return { name: null, kind: null, spot: null, not };
}

/** Where a neighbourhood gathers: its own meeting places, without the ones farther away. */
export const gatherAt = (group: string, plan: string, k: Known) => k.places
  .filter((p) => p.group_id === group && p.type === 'meet' && !p.far && !against(p.what, p, false, plan, k)).map((p) => p.what);
