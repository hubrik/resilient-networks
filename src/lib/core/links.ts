// Linked groups: a neighbourhood with its community, a community with its city. There is no link on the server.
// An organizer of the smaller group who is also in the larger one is the link: their phone passes totals up, and
// they choose what news to pass down. Pure functions.
import { postOf, seenKey } from './news.ts';

/** Which kinds of group can link, and to which larger ones. A city can link to its region: both are the last kind. */
const UP: Record<string, string[]> = {
  Neighbourhood: ['Community', 'City or region'], Community: ['City or region'], 'City or region': ['City or region'],
};
export const canLink = (kind: string) => kind in UP;
export const linksTo = (kind: string, larger: string) => !!UP[kind]?.includes(larger);

/** Below this, a number can point to a person, so nothing is sent. */
export const FEWEST = 5;
/** An answer older than this says little about how someone is now. */
export const ANSWER_FRESH = 2 * 86400_000;
const DAY = 86400_000;

/** This phone's own answer to “may I send totals there?”, by the larger group's id on the server. */
export type TotalsAnswers = Record<string, boolean>;
export type Total = { safe: number; help: number; waiting: number };
/** How everyone in the group is, as numbers. Null when the group is too small. */
export function count(people: { status: string | null; at: number | null }[], askedAt: number | null, now: number): Total | null {
  if (people.length < FEWEST) return null;
  const since = askedAt && askedAt > now - ANSWER_FRESH ? askedAt : now - ANSWER_FRESH;
  const n = (s: string) => people.filter((p) => p.status === s && (p.at ?? 0) >= since).length;
  const [safe, help] = [n('safe'), n('help')];
  return { safe, help, waiting: people.length - safe - help };
}

/** What one linked group's organizer sent. `from` names the link, so two organizers of one group count once. */
export type Sent = Total & { from: string; name: string; at: number; owner: string };
const whole = (v: unknown) => typeof v === 'number' && Number.isInteger(v) && v >= 0 && v <= 100_000;
export function received(items: { owner: string; at: number; data: unknown }[], now: number): Sent[] {
  const newest = new Map<string, Sent>();
  for (const i of items) {
    const d = i.data as Record<string, unknown>;
    if (typeof d.from !== 'string' || typeof d.name !== 'string' || !d.name.trim() || ![d.safe, d.help, d.waiting].every(whole)) continue;
    const s: Sent = { from: d.from, name: d.name.slice(0, 80), safe: d.safe as number, help: d.help as number, waiting: d.waiting as number, at: i.at, owner: i.owner };
    if (s.at > (newest.get(s.from)?.at ?? 0)) newest.set(s.from, s);
  }
  // Those who need help first, then by name. Groups are never ranked.
  return [...newest.values()].filter((s) => s.at > now - 7 * DAY).sort((a, b) => Number(b.help > 0) - Number(a.help > 0) || a.name.localeCompare(b.name));
}
export const inWords = (t: Total) => [`${t.safe} safe`, t.help && `${t.help} ${t.help === 1 ? 'needs' : 'need'} help`, `${t.waiting} no word yet`].filter(Boolean).join(', ');
export const sum = (all: Total[]): Total => all.reduce((a, b) => ({ safe: a.safe + b.safe, help: a.help + b.help, waiting: a.waiting + b.waiting }), { safe: 0, help: 0, waiting: 0 });

/** Of a larger group's posts, those an organizer here has neither passed on nor turned down. A change brings one back. */
export function toPass(posts: Parameters<typeof postOf>[0][], here: { data: unknown }[], no: string[], now: number) {
  const done = new Set([...here.map((i) => (i.data as { source?: string }).source), ...no]);
  return posts.map(postOf).map((post) => ({ post, key: seenKey(post) })).filter(({ post, key }) =>
    // Questions and meetings are for the people in that group.
    post.type !== 'ask' && !post.meeting && !(post.until && post.until < now) && (post.changed ?? post.posted) > now - 7 * DAY && !done.has(key));
}
