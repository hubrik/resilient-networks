// Whether a newer version of the app is out, and when to say so.

export type Release = { build: number; url: string; /** What is new, in a few words. */ note: string };
/** "Not now", for one version. The next version asks again. */
export type Later = { build: number; until: number };

const DAY = 86400_000;
/** The same wait as "Not now" on Home. */
export const LATER = 14 * DAY;
export const CHECK_EVERY = 6 * 3600_000;

/** The button only ever opens an app store, whatever the server says. */
const STORES = /^(?:https:\/\/(?:apps\.apple\.com|testflight\.apple\.com|beta\.itunes\.apple\.com|play\.google\.com)|itms-beta:\/\/beta\.itunes\.apple\.com)\//;

/** What the server sent, or null when it makes no sense. */
export function readRelease(row: unknown): Release | null {
  const r = row as Partial<Release> | null;
  if (!r || !Number.isInteger(r.build) || r.build! < 1 || typeof r.url !== 'string' || !STORES.test(r.url)) return null;
  return { build: r.build!, url: r.url, note: typeof r.note === 'string' ? r.note.trim().slice(0, 120) : '' };
}

/** The release, if it is newer than what is installed. `installed` is null where that cannot be known, as in Expo Go. */
export const newer = (r: Release | null, installed: number | null) => (r && installed && r.build > installed ? r : null);

export const isPutOff = (r: Release, later: Later | null, now: number) => !!later && later.build >= r.build && later.until > now;
