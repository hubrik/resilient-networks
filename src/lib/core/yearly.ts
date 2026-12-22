// The yearly check: four short questions, so a group's plan does not go stale. Pure.
import { YEAR, type SetupRows } from './setup.ts';

export const YEARLY = ['contacts', 'places', 'supplies', 'practice'] as const;
export type YearlyKey = (typeof YEARLY)[number];
export const yearlyKey = (k: YearlyKey) => `yearly.${k}`;
/** One round can take a few weeks, so what was checked lately still counts. */
const ROUND = 90 * 86400_000;

/** `keys` leaves out what a group does not have. `since` is when the group started, for one that has never done it. */
export function yearlyState(rows: SetupRows, keys: readonly YearlyKey[], since: number, now: number) {
  const on = (k: YearlyKey) => (rows[yearlyKey(k)]?.v ? rows[yearlyKey(k)]?.on ?? 0 : 0);
  const items = keys.map((key) => ({ key, on: on(key), done: on(key) > now - ROUND }));
  // The oldest answer decides, and a group that has never checked counts from its start.
  const last = Math.min(...items.map((i) => i.on || since));
  return { items, due: last + YEAR <= now, next: last + YEAR, complete: items.every((i) => i.done) };
}
