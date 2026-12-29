// Small decisions the app makes on the phone. Pure, so they can be tested.
import { nextCheck } from './card.ts';

const MIN = 60_000;
const DAY = 86400_000;

/** Someone's timed check-in has passed with no word. A later "I'm safe" counts as word. */
export const overdue = (t: { due: number; done: number; at: number }, safeAt: number | null, now: number) =>
  !t.done && t.due < now && !(safeAt && safeAt > t.at);

/**
 * Who checks on whom: a tree where everyone checks on two others, the same on
 * every phone because it only depends on who is in the group.
 */
export function checkInTree(members: { id: string; organizer: boolean }[], me: string): { up: string | null; down: string[] } {
  const order = [...members].sort((a, b) => Number(b.organizer) - Number(a.organizer) || (a.id < b.id ? -1 : 1)).map((m) => m.id);
  const i = order.indexOf(me);
  if (i < 0) return { up: null, down: [] };
  return { up: i ? order[Math.floor((i - 1) / 2)] : null, down: [order[2 * i + 1], order[2 * i + 2]].filter(Boolean) };
}

/** Reads "2027-03-15" and, for meetings, "19:00", as local time. null if it is not a real date. */
export function readDate(day: string, time = '10:00'): number | null {
  const d = /^(\d{4})-(\d{1,2})-(\d{1,2})$/.exec(day.trim());
  const h = /^(\d{1,2}):(\d{2})$/.exec(time.trim());
  if (!d || !h) return null;
  const [y, m, dd, hh, mm] = [d[1], d[2], d[3], h[1], h[2]].map(Number);
  const out = new Date(y, m - 1, dd, hh, mm);
  return out.getMonth() === m - 1 && out.getDate() === dd && hh < 24 && mm < 60 ? out.getTime() : null;
}

/** The day of one moment with the clock time of another, as local time. */
export function dayAt(day: number, time: number): number {
  const d = new Date(day);
  const h = new Date(time);
  return new Date(d.getFullYear(), d.getMonth(), d.getDate(), h.getHours(), h.getMinutes()).getTime();
}

export type Reminder = { id: string; at: number; title: string; body: string; url: string; ask?: Ask };
/** Which timed check-in a reminder asks about. Such a reminder has buttons to answer it. */
export type Ask = { timer: string; due: number };
export type Answer = 'safe' | 'hour';
/**
 * What to do when a button on a reminder is pressed. An old reminder can still be on the screen after the
 * check-in is over or has moved, and the same press can arrive twice, so "1 more hour" only counts once.
 */
export function answerTo(timer: { id: string; due: number; done: boolean } | null, ask: Ask, answer: Answer, now: number): { do: 'safe' } | { do: 'extend'; due: number } | { do: 'nothing' } {
  if (!timer || timer.done || timer.id !== ask.timer) return { do: 'nothing' };
  if (answer === 'safe') return { do: 'safe' };
  return timer.due === ask.due ? { do: 'extend', due: Math.max(timer.due, now) + 3600_000 } : { do: 'nothing' };
}
export type ReminderInput = {
  now: number;
  mine: { id: string; due: number; done: boolean } | null;
  others: { user: string; due: number; done: number; at: number; safeAt: number | null }[];
  kit: { id: string; what: string; expires: number }[];
  meetings: { id: string; what: string; when: number }[];
  tasks: { id: string; what: string; due: number; group: string }[];
  /** Groups this person organizes, and when each is due for its yearly check. */
  yearly?: { group: string; name: string; at: number }[];
  /** When each card, sheet or letter was last checked. */
  checks?: number[];
  seasonal: boolean;
};
const SEASONS: [number, number, string, string?][] = [
  [3, 1, 'Spring check-up: look over your kit, watch for flooding, and check that your contacts are still right.'],
  [5, 1, 'Wildfire season: clear around the house, know your two ways out, and keep the tank half full.'],
  [0, 15, 'New year privacy check: look at what each group can see, and turn off what you no longer want to share.', '/sharing'],
  [9, 15, 'Before winter: check your heat, light and water, and that your contacts are still right.'],
];
/** Everything this phone should remind its owner of. Names of other people stay off the lock screen. */
export function reminders(x: ReminderInput): Reminder[] {
  const out: Reminder[] = [];
  const add = (r: Reminder) => {
    if (r.at > x.now) out.push(r);
  };
  if (x.mine && !x.mine.done) {
    const ask = { timer: x.mine.id, due: x.mine.due };
    add({ id: 'mine-soon', at: x.mine.due - 15 * MIN, title: 'Check in soon', body: 'Your timed check-in is due in 15 minutes.', url: '/timer', ask });
    add({ id: 'mine-due', at: x.mine.due, title: 'Are you okay?', body: 'Your timed check-in is due now. Tap to tell your people you are safe.', url: '/timer', ask });
    // Once more before their phones say you are late, in case the first was missed or the answer was not saved.
    add({ id: 'mine-again', at: x.mine.due + 3 * MIN, title: 'Are you okay?', body: 'No answer from you yet. Your people will soon see you as late.', url: '/timer', ask });
  }
  const seen = new Set<string>();
  for (const o of x.others) {
    if (o.done || seen.has(o.user) || (o.safeAt && o.safeAt > o.at)) continue;
    seen.add(o.user); // one alarm, even when we share several groups
    add({ id: `late-${o.user}`, at: o.due + 5 * MIN, title: 'Someone may need you', body: 'Someone in your network has not checked in on time. Open the app to see who.', url: '/people' });
  }
  for (const k of x.kit) add({ id: `kit-${k.id}`, at: k.expires - 14 * DAY, title: 'Kit check', body: `${k.what} expires in two weeks.`, url: '/keep?kind=kit' });
  for (const m of x.meetings) add({ id: `meet-${m.id}`, at: m.when - DAY, title: 'Tomorrow', body: m.what, url: '/people' });
  for (const k of x.tasks) add({ id: `task-${k.id}`, at: k.due, title: 'You said you would', body: k.what, url: `/todo?group=${k.group}` });
  for (const y of x.yearly ?? []) add({ id: `yearly-${y.group}`, at: new Date(y.at).setHours(10, 0, 0, 0), title: 'Yearly check', body: `Ten minutes to keep the plan for ${y.name} up to date.`, url: `/yearly?group=${y.group}` });
  // One reminder for all of them, on the day the oldest is due.
  if (x.checks?.length) add({ id: 'checks', at: new Date(Math.min(...x.checks.map((c) => nextCheck(c, x.now)))).setHours(10, 0, 0, 0), title: 'Is this still right?', body: 'Two minutes to check your emergency details. An old medication list can do harm.', url: '/records' });
  if (x.seasonal) {
    const y = new Date(x.now).getFullYear();
    for (const [month, day, body, url = '/'] of SEASONS) {
      const at = [y, y + 1].map((yy) => new Date(yy, month, day, 10).getTime()).find((t) => t > x.now)!;
      add({ id: `season-${month}`, at, title: 'Two minutes to stay ready', body, url });
    }
  }
  return out.sort((a, b) => a.at - b.at).slice(0, 50); // iPhones keep at most 64
}
