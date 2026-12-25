// Where to go, from what is saved on this phone. Emergency, the drive screen and the "I'm safe" text all ask here.
import type { SQLiteDatabase } from 'expo-sqlite';
import { getAnswers, getGroups, getPlaces, useQuery } from '../db';
import { useAlerts } from './alerts';
import { isEvacuation } from './core/alerts.ts';
import type { Point } from './core/geo.ts';
import { gatherAt, meetsOf, whereTo, type Destination, type Known, type SavedPlace } from './core/goto.ts';
import { whose } from './core/plans.ts';
import { getSpots } from './spots';

async function read(db: SQLiteDatabase): Promise<Omit<Known, 'orders' | 'here'>> {
  const plan = (await getAnswers(db)).plan ?? {};
  const family = whose(await getGroups(db)).find((w) => w.mine)?.id ?? '';
  const places = (await getPlaces(db)).map((i): SavedPlace => ({ id: i.id, group_id: i.group_id, type: i.data.type, what: i.data.what, lat: i.data.lat, lon: i.data.lon, far: i.data.far, unfit: i.data.unfit }));
  const said = (key: string) => String(plan[key] ?? '').trim();
  return { ...meetsOf({ meet: said('meet'), meetFar: said('meetFar') }, places.filter((p) => p.group_id === family)), family, places, homes: (await getSpots(db)).filter((s) => s.mine) };
}

/** `here` only sorts shelters by how close they are. */
export function useWhereTo(here: Point | null) {
  const { alerts } = useAlerts();
  const saved = useQuery<Omit<Known, 'orders' | 'here'> | null>(read, null);
  const known: Known | null = saved && { ...saved, here, orders: alerts.filter((a) => isEvacuation(a) && a.level === 'order') };
  return {
    to: (plan: string, leaving: boolean): Destination | null => known && whereTo(plan, leaving, known),
    gather: (group: string, plan: string) => (known ? gatherAt(group, plan, known).join(', ') : ''),
  };
}
