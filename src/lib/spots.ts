// This person's everyday places, to check official alerts against.
import type { SQLiteDatabase } from 'expo-sqlite';
import { getGroups, getPlaces } from '../db';
import type { Spot } from './core/alerts.ts';
import { valid } from './core/geo.ts';
import { everyday } from './core/places.ts';
import { whose } from './core/plans.ts';

export async function getSpots(db: SQLiteDatabase): Promise<Spot[]> {
  // A home shared with the family this person lives with is theirs. One shared by another family is not.
  const ours = whose(await getGroups(db)).find((w) => w.mine)?.id;
  return (await getPlaces(db)).filter((i) => everyday(i.data.type) && valid(i.data)).map((i) => ({
    id: i.id, name: i.data.what, mine: i.data.type === 'home' && (!i.group_id || i.group_id === ours), lat: i.data.lat!, lon: i.data.lon!,
  }));
}
