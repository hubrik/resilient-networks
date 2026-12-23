// Reads what the plans need from this phone. Nothing here is sent anywhere.
import type { SQLiteDatabase } from 'expo-sqlite';
import { getAnswers, getGroups, getPlaces, getWork, useQuery } from '../db';
import { basics, fits, whose, type Basic, type Whose } from './core/plans.ts';

export type Owner = Whose & { basics: Basic[]; fit: ReturnType<typeof fits> };

export async function getOwners(db: SQLiteDatabase): Promise<Owner[]> {
  const [groups, answers] = [await getGroups(db), await getAnswers(db)];
  const out: Owner[] = [];
  for (const w of whose(groups)) {
    const rows = w.id ? (await getWork(db, w.id)).rows : {};
    const places = (await getPlaces(db, w.id)).map((p) => ({ type: p.data.type, what: p.data.what }));
    out.push({ ...w, basics: basics(w, { answers, places, rows }), fit: fits(w.mine ? answers.household : undefined, rows['about.has']?.v) });
  }
  return out;
}
/** Null until it has been read. */
export const useOwners = () => useQuery<Owner[] | null>(getOwners, null);
