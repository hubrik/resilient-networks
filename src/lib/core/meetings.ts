// A group's meetings: how one is kept, who is coming, and what came out of it.
// Pure functions. A meeting is a shared item of kind "meeting". Older versions of the app show only
// `what`, `when`, `detail` and `agenda`, so those four always make sense by themselves.

const MIN = 60_000;
export type Part = { t: string; /** Minutes. */ m: number; how?: string; go?: 'practice' | 'join' | 'plans' };
export type Repeat = 'month' | 'season' | 'year';
export const REPEATS: { id: Repeat; label: string; months: number }[] = [
  { id: 'month', label: 'Every month', months: 1 }, { id: 'season', label: 'Every season', months: 3 }, { id: 'year', label: 'Every year', months: 12 },
];
export type MeetingData = {
  what: string; when?: number; /** Where. */ detail?: string; /** The whole plan as text, for older versions. */ agenda?: string;
  title?: string; type?: string; parts?: Part[]; link?: string;
  /** Dates people are choosing between. While there are any, nothing is decided. */ dates?: number[];
  /** Account ids. */ host?: string; notes?: string; food?: string; bring?: string[];
  repeat?: Repeat; /** The meeting this one follows. */ after?: string;
  off?: boolean; why?: string; /** When an organizer ended it. */ ended?: number;
};
type Raw = { id: string; owner: string; at: number; data: Record<string, unknown> };
export type Meeting = Omit<MeetingData, 'agenda' | 'parts' | 'bring' | 'what' | 'title' | 'detail'> & {
  id: string; title: string; where: string; parts: Part[]; bring: string[]; /** Only when it was written in an older version. */ text: string;
  /** When it is, once that is decided and it is still on. */ at: number | null;
};

const text = (v: unknown, max = 1200) => (typeof v === 'string' ? v.slice(0, max) : '');
const time = (v: unknown) => (typeof v === 'number' && Number.isFinite(v) && Math.abs(v) < 8e15 ? v : undefined);
const list = (v: unknown) => (Array.isArray(v) ? (v as unknown[]) : []);
/** Only an ordinary web address is ever opened. */
export const safeLink = (v: unknown) => (/^https:\/\/[^\s]+$/i.test(text(v, 500).trim()) ? text(v, 500).trim() : '');

/** Reads a meeting from any version of the app. */
export function meetingOf(i: Raw): Meeting {
  const d = i.data;
  const parts = list(d.parts).filter((p): p is Part => !!p && typeof (p as Part).t === 'string')
    .map((p) => ({ t: p.t, m: Math.min(600, Math.max(0, time(p.m) ?? 0)), how: text(p.how) || undefined, go: p.go === 'practice' || p.go === 'join' || p.go === 'plans' ? p.go : undefined }));
  const dates = list(d.dates).map(time).filter((x): x is number => x !== undefined).slice(0, MAX_DATES);
  const when = time(d.when);
  return {
    id: i.id, title: text(d.title) || text(d.what), where: text(d.detail), parts, text: parts.length ? '' : text(d.agenda),
    bring: list(d.bring).filter((x): x is string => typeof x === 'string'), type: text(d.type) || undefined, link: safeLink(d.link) || undefined,
    when, dates, host: text(d.host) || undefined, notes: text(d.notes) || undefined, food: text(d.food) || undefined,
    repeat: REPEATS.find((r) => r.id === d.repeat)?.id, after: text(d.after) || undefined, off: d.off === true, why: text(d.why) || undefined, ended: time(d.ended),
    at: d.off === true || dates.length ? null : when ?? null,
  };
}
export const MAX_DATES = 3;
export const length = (parts: Part[]) => parts.reduce((n, p) => n + p.m, 0);
/** Over once an organizer ends it, or a while after it should have finished. */
export const isOver = (m: Meeting, now: number) => !!m.ended || (m.at !== null && m.at + Math.max(120, length(m.parts) + 60) * MIN < now);

/** Each part with the time it starts. */
export function timed(parts: Part[], start: number): (Part & { at: number })[] {
  let at = start;
  return parts.map((p) => { const x = { ...p, at }; at += p.m * MIN; return x; });
}
const clock = (ms: number) => new Date(ms).toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' });
const day = (ms: number) => new Date(ms).toLocaleString(undefined, { weekday: 'short', month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' });

/** What to save. The parts older versions show are written out from the rest. */
export function meetingData(m: Omit<MeetingData, 'what' | 'agenda'> & { title: string }): MeetingData {
  const title = m.title.trim();
  const parts = (m.parts ?? []).filter((p) => p.t.trim()).map((p) => ({ ...p, t: p.t.trim() }));
  const dates = [...new Set(m.dates ?? [])].sort((a, b) => a - b).slice(0, MAX_DATES);
  const agenda = [
    dates.length > 1 ? `The date is not decided. It could be ${dates.map(day).join(', or ')}.` : '',
    m.link ? `Online: ${m.link}` : '',
    m.bring?.length ? `Please bring: ${m.bring.join(', ')}` : '',
    dates.length > 1 || !m.when ? parts.map((p) => p.t).join('\n') : timed(parts, m.when).map((p) => `${clock(p.at)} ${p.t}`).join('\n'),
  ].filter(Boolean).join('\n').slice(0, 1200);
  const out: MeetingData = { ...m, title, parts, what: `${m.off ? 'Cancelled: ' : ''}${title}`, agenda, when: dates.length ? dates[0] : m.when };
  if (dates.length > 1) out.dates = dates; else delete out.dates;
  return JSON.parse(JSON.stringify(out)) as MeetingData; // drops what is undefined
}
/** Phones refuse anything longer, so it must be caught before it is saved. */
export const tooLong = (d: object) => JSON.stringify(d).length > 3900;

// ------------------------------------------------------------ who is coming
export type Going = 'yes' | 'maybe' | 'no';
export type Need = 'ride' | 'childcare' | 'access';
export const NEEDS: { id: Need; label: string }[] = [{ id: 'ride', label: 'A ride' }, { id: 'childcare', label: 'Child care' }, { id: 'access', label: 'No stairs' }];
export type RsvpData = { to: string; going?: Going; n?: number; needs?: Need[]; /** The dates that would work. */ dates?: number[]; brings?: string[] };
export type Rsvp = { id: string; owner: string; at: number; going?: Going; n: number; needs: Need[]; dates: number[]; brings: string[] };
/** Older versions count every "reply" as coming, so only a yes is one. Everything else is an "rsvp", which they skip. */
export const rsvpKind = (d: RsvpData) => (d.going === 'yes' ? 'reply' : 'rsvp');

/** Everyone's latest answer. */
export function rsvps(id: string, items: (Raw & { kind: string })[]): Rsvp[] {
  const latest = new Map<string, Raw & { kind: string }>();
  for (const i of items) if ((i.kind === 'reply' || i.kind === 'rsvp') && i.data.to === id && i.at > (latest.get(i.owner)?.at ?? -1)) latest.set(i.owner, i);
  return [...latest.values()].map((i) => ({
    id: i.id, owner: i.owner, at: i.at,
    going: (i.kind === 'reply' ? 'yes' : (['maybe', 'no'] as const).find((g) => g === i.data.going)) as Going | undefined,
    n: Math.min(20, Math.max(1, Math.round(time(i.data.n) ?? 1))), needs: NEEDS.map((n) => n.id).filter((n) => list(i.data.needs).includes(n)),
    dates: list(i.data.dates).map(time).filter((x): x is number => x !== undefined), brings: list(i.data.brings).filter((x): x is string => typeof x === 'string'),
  } satisfies Rsvp)).sort((a, b) => a.at - b.at);
}
export const heads = (r: Rsvp[]) => r.filter((x) => x.going === 'yes').reduce((n, x) => n + x.n, 0);
export const votes = (dates: number[], r: Rsvp[]) => dates.map((d) => ({ date: d, who: r.filter((x) => x.dates.includes(d)).map((x) => x.owner) }));

// ------------------------------------------------------------ what came out of it
/** Account ids are long and a meeting can have many people, so attendance keeps only the start of each. */
export const short = (id: string) => id.slice(0, 8);
export type CameData = { to: string; ids: string[]; /** People who are not in the group. */ more: number };
/** Two organizers may both be ticking people off, so everyone either of them ticked was there. */
export function whoCame(id: string, items: (Raw & { kind: string })[]): { ids: string[]; more: number } {
  const all = items.filter((i) => i.kind === 'came' && i.data.to === id);
  return { ids: [...new Set(all.flatMap((i) => list(i.data.ids).map(String)))], more: Math.max(0, ...all.map((i) => time(i.data.more) ?? 0)) };
}
export type Task = { id: string; what: string; who?: string; due?: number };
export const decided = (id: string, items: (Raw & { kind: string })[]) =>
  items.filter((i) => i.kind === 'minute' && i.data.to === id && text(i.data.what)).sort((a, b) => a.at - b.at).map((i) => ({ id: i.id, what: text(i.data.what), owner: i.owner }));
export const tasksFrom = (id: string, items: (Raw & { kind: string })[]): Task[] =>
  items.filter((i) => i.kind === 'task' && i.data.from === id).sort((a, b) => a.at - b.at).map((i) => ({ id: i.id, what: text(i.data.what), who: text(i.data.who) || undefined, due: time(i.data.due) }));

/** The summary, ready to post. */
export function summary(x: { decisions: string[]; tasks: { what: string; who?: string; due?: number }[]; came: number; next: number | null }): string {
  const date = (ms: number) => new Date(ms).toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
  return [
    x.came ? `${x.came} ${x.came === 1 ? 'person' : 'people'} came.` : '',
    x.decisions.length ? `We decided:\n${x.decisions.map((d) => `• ${d}`).join('\n')}` : '',
    x.tasks.length ? `Who will do what:\n${x.tasks.map((k) => `• ${k.what}${k.who ? `: ${k.who}` : ''}${k.due ? `, by ${date(k.due)}` : ''}`).join('\n')}` : '',
    x.next ? `Next meeting: ${day(x.next)}` : '',
  ].filter(Boolean).join('\n\n');
}

/** The same weekday in a later month: the second Tuesday stays the second Tuesday. Never a day that has passed. */
export function nextDate(at: number, repeat: Repeat, now: number): number {
  const step = REPEATS.find((r) => r.id === repeat)!.months;
  const d = new Date(at);
  const nth = Math.ceil(d.getDate() / 7);
  for (let k = 1; ; k++) {
    const first = new Date(d.getFullYear(), d.getMonth() + k * step, 1, d.getHours(), d.getMinutes());
    const last = new Date(first.getFullYear(), first.getMonth() + 1, 0).getDate();
    let date = 1 + ((d.getDay() - first.getDay() + 7) % 7) + (nth - 1) * 7;
    if (date > last) date -= 7; // no fifth one in that month
    first.setDate(date);
    if (first.getTime() > now) return first.getTime();
  }
}

// ------------------------------------------------------------ the phone's calendar
/** A calendar file (RFC 5545). Sent with the phone's own share sheet, so the app needs no access to the calendar. */
export function ics(m: Meeting, group: string, now: number): string {
  const utc = (ms: number) => new Date(ms).toISOString().replace(/[-:]|\.\d{3}/g, '');
  const safe = (s: string) => s.replace(/[\\;,]/g, (c) => `\\${c}`).replace(/\r?\n/g, '\\n');
  const fold = (line: string) => {
    // At most 75 bytes a line, without cutting a letter in two.
    const out: string[] = [];
    let row = '', size = 0;
    for (const c of line) {
      const n = new TextEncoder().encode(c).length;
      if (size + n > 73) { out.push(row); row = ''; size = 0; }
      row += c; size += n;
    }
    return [...out, row].join('\r\n ');
  };
  const start = m.at!;
  return [
    'BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Resilient Networks//Meetings//EN', 'BEGIN:VEVENT',
    `UID:${m.id}@resilient-networks`, `DTSTAMP:${utc(now)}`, `DTSTART:${utc(start)}`, `DTEND:${utc(start + (length(m.parts) || 60) * MIN)}`,
    `SUMMARY:${safe(`${m.title} (${group})`)}`, m.where || m.link ? `LOCATION:${safe(m.where || m.link!)}` : '',
    m.link && m.where ? `DESCRIPTION:${safe(m.link)}` : '', 'END:VEVENT', 'END:VCALENDAR', '',
  ].filter((l, i, a) => l || i === a.length - 1).map(fold).join('\r\n');
}
