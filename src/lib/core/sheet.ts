// The rescue sheet: who is in the home, who needs help getting out, and where to look.
// It says who is frail and how to get in, so it goes only to people chosen one at a time,
// over the private connection between two phones. Never to a group.
import type { Db } from '../../db/schema.ts';
import { CONNECTION } from './invite.ts';
import { THUMB_MAX, type PetData } from './pets.ts';

export const HELP = ['Cannot use stairs', 'Hard of hearing', 'Low vision', 'Oxygen or powered equipment', 'May be frightened or wander'];
export type HomePerson = { name: string; born?: string; sleeps?: string; help?: string[]; note?: string };
export type SheetKey = 'address' | 'ways' | 'shut' | 'hazards' | 'insurance' | 'looks' | 'vehicle' | 'near' | 'far';
export type SheetField = { key: SheetKey; part: 'home' | 'find' | 'tell'; label: string; hint?: string; max: number; tall?: boolean; /** Left off everything that is sent. */ own?: boolean; /** Left out of the short sheet. */ full?: boolean };
export const SHEET_FIELDS: SheetField[] = [
  { key: 'address', part: 'home', label: 'Home address', max: 200 },
  { key: 'ways', part: 'home', label: 'Ways in', hint: 'e.g. Back door by the shed. The gate sticks', max: 300, tall: true, full: true },
  { key: 'shut', part: 'home', label: 'Shut-offs for gas, water and power', hint: 'Where each one is', max: 300, tall: true, full: true },
  { key: 'hazards', part: 'home', label: 'Hazards', hint: 'e.g. Propane tank on the north side, oxygen in the bedroom', max: 300, tall: true, full: true },
  { key: 'insurance', part: 'home', label: 'Home insurance', hint: 'Company and policy number', max: 120, own: true },
  { key: 'looks', part: 'find', label: 'Height, build and hair', hint: 'e.g. 170 cm, slim, short grey hair, glasses', max: 200, full: true },
  { key: 'vehicle', part: 'find', label: 'Vehicle and plate', hint: 'e.g. Blue Subaru Outback, AB1 23C', max: 120, full: true },
  { key: 'near', part: 'tell', label: 'Someone nearby', hint: 'Name and phone number', max: 120 },
  { key: 'far', part: 'tell', label: 'Someone outside the area', hint: 'Name and phone number', max: 120 },
];
export const PEOPLE_MAX = 10;
const PETS_MAX = 8;
/** `photo` is a small copy, as JPEG in base64. */
export type Sheet = Partial<Record<SheetKey, string>> & { people: HomePerson[]; photo?: string; checked: number };
export const EMPTY_SHEET: Sheet = { people: [], checked: 0 };
export const sheetReady = (s: Sheet) => s.people.length > 0;

export type SheetPet = { name: string; type: string; looks?: string; hides?: string; nature?: string; photo?: string };
export type How = 'full' | 'short';
/** What another phone gets, and what is shown and printed. */
export type Shown = Partial<Record<SheetKey, string>> & {
  by: string; how: How; checked: number; photo?: string; pets: SheetPet[];
  /** Some of it has not arrived yet. */
  partial?: boolean;
  people: { name: string; age?: string; sleeps?: string; help?: string[]; note?: string }[];
};

/** Years old, from "1980-04-02", "April 2, 1980" or "1980". Anything else is not guessed at. */
export function ageOf(born: string | undefined, now: number): string | undefined {
  const b = born?.trim();
  if (!b) return undefined;
  const today = new Date(now);
  if (/^\d{4}$/.test(b)) {
    const n = today.getFullYear() - Number(b);
    return n >= 0 && n < 130 ? `about ${n}` : undefined;
  }
  if (!/\b\d{4}\b/.test(b)) return undefined;
  const iso = /^(\d{4})-(\d{1,2})-(\d{1,2})$/.exec(b);
  const d = iso ? new Date(Number(iso[1]), Number(iso[2]) - 1, Number(iso[3])) : new Date(b);
  if (Number.isNaN(d.getTime())) return undefined;
  const n = today.getFullYear() - d.getFullYear() - (today < new Date(today.getFullYear(), d.getMonth(), d.getDate()) ? 1 : 0);
  return n >= 0 && n < 130 ? String(n) : undefined;
}

/** The sheet as others see it. Birth dates and insurance never leave the phone; a pet's carer has not agreed to be listed. */
export function sheetFor(s: Sheet, pets: PetData[], o: { by: string; how: How; now: number }): Shown {
  const full = o.how === 'full';
  const out: Shown = {
    by: o.by.slice(0, 60), how: o.how, checked: s.checked,
    people: s.people.slice(0, PEOPLE_MAX).map((p) => ({
      name: p.name, ...(full ? { age: ageOf(p.born, o.now), sleeps: p.sleeps || undefined, help: p.help?.length ? p.help : undefined, note: p.note || undefined } : {}),
    })),
    pets: pets.slice(0, PETS_MAX).map((p) => ({ name: p.what, type: p.type, ...(full ? { looks: p.looks, hides: p.hides, nature: p.nature, photo: p.thumb } : {}) })),
  };
  for (const f of SHEET_FIELDS) if (s[f.key] && !f.own && (full || !f.full)) out[f.key] = s[f.key];
  if (full && s.photo) out.photo = s.photo;
  return out;
}

const text = (v: unknown, max: number) => (typeof v === 'string' ? v.slice(0, max) : '');
const pic = (v: unknown) => (typeof v === 'string' && v.length <= THUMB_MAX && /^[A-Za-z0-9+/=]+$/.test(v) ? v : undefined);
const list = (v: unknown) => (Array.isArray(v) ? v : []).filter((x): x is Record<string, unknown> => !!x && typeof x === 'object');

/**
 * A sheet travels in parts, because one message holds little more than one photo: the main part has the lines about the
 * home, and each person, each pet and the photo has a part of its own. `n` is its place in the list.
 */
/** A pet's words come first: with very long ones, its photo stays behind. Counted as it is sent, as text inside text. */
const fits = (d: unknown) => new TextEncoder().encode(JSON.stringify(JSON.stringify(d))).length <= 14_500;
type Part = { k: 'person' | 'pet' | 'photo'; n: number; d: Record<string, unknown> };
export function pack(s: Shown): { main: Record<string, unknown>; parts: Part[] } {
  const { photo, pets, people, partial: _, ...rest } = s;
  const parts: Part[] = [...people.map((d, n) => ({ k: 'person' as const, n, d })), ...pets.map((d, n) => ({ k: 'pet' as const, n, d: fits(d) ? d : { ...d, photo: undefined } })), ...(photo ? [{ k: 'photo' as const, n: 0, d: { photo } }] : [])];
  return { main: { ...rest, parts: parts.length }, parts };
}
/** Reads a sheet from another phone, so nothing in it is taken on trust. */
export function unpack(main: unknown, others: unknown[]): Shown {
  const d = (main ?? {}) as Record<string, unknown>;
  const all = list(others);
  const of = (k: Part['k'], max: number) => all.filter((p) => p.k === k && typeof p.n === 'number').sort((a, b) => Number(a.n) - Number(b.n)).slice(0, max).flatMap((p) => list([p.d]));
  const out: Shown = {
    by: text(d.by, 60), how: d.how === 'short' ? 'short' : 'full', checked: typeof d.checked === 'number' && Number.isFinite(d.checked) ? d.checked : 0,
    photo: pic(of('photo', 1)[0]?.photo), partial: typeof d.parts === 'number' && d.parts > all.length,
    people: of('person', PEOPLE_MAX).map((p) => ({
      name: text(p.name, 60), age: text(p.age, 20) || undefined, sleeps: text(p.sleeps, 60) || undefined, note: text(p.note, 200) || undefined,
      help: Array.isArray(p.help) ? p.help.filter((h): h is string => HELP.includes(h as string)) : undefined,
    })),
    pets: of('pet', PETS_MAX).map((p) => ({
      name: text(p.name, 40), type: text(p.type, 20), looks: text(p.looks, 200) || undefined, hides: text(p.hides, 150) || undefined, nature: text(p.nature, 300) || undefined, photo: pic(p.photo),
    })),
  };
  for (const f of SHEET_FIELDS) if (!f.own && text(d[f.key], f.max)) out[f.key] = text(d[f.key], f.max);
  return out;
}

// --- sending and taking back ---
type Store = Pick<Db, 'getAllAsync' | 'getFirstAsync'>;
type Writer = { saveItem(group: string, kind: string, data: Record<string, unknown>, id?: string): Promise<string>; removeItem(id: string): Promise<void> };
type Row = { id: string; group_id: string; owner: string; data: string; at: number };
const isPart = (d: Record<string, unknown>) => typeof d.of === 'string';

type SheetPerson = { group: string; user: string; name: string; verified: number };
/** Connections with exactly one other person, the only place a sheet may go. Each person once, even when connected twice. */
export async function sheetPeople(db: Store): Promise<SheetPerson[]> {
  const me = await db.getFirstAsync<{ value: string }>("SELECT value FROM settings WHERE key = 'userId'");
  const rows = await db.getAllAsync<SheetPerson>(
    `SELECT g.id AS "group", m.user_id AS user, coalesce(nullif((SELECT p.name FROM people p WHERE p.remote_user = m.user_id LIMIT 1), ''), nullif(m.name, ''), 'Someone') AS name,
       coalesce((SELECT verified FROM peers WHERE user_id = m.user_id), 0) AS verified
     FROM groups g JOIN members m ON m.group_id = g.id AND m.status = 'active' AND m.user_id != ?
     WHERE g.kind = ? AND g.state = 'active' AND (SELECT count(*) FROM members x WHERE x.group_id = g.id) <= 2 ORDER BY name, g.created_at`,
    me ? (JSON.parse(me.value) as string) : '', CONNECTION);
  const sent = await sentSheets(db);
  const has = (r: SheetPerson) => !!sent[r.group];
  return rows.filter((r, i) => has(r) || !rows.some((x, k) => x.user === r.user && k !== i && (has(x) || k < i)));
}

/** My sheets on other phones: which one each person has, and whether it has arrived. By connection. */
export async function sentSheets(db: Store): Promise<Record<string, { id: string; how: How; arrived: boolean }>> {
  const rows = await db.getAllAsync<Row>("SELECT i.* FROM items i JOIN groups g ON g.id = i.group_id WHERE i.kind = 'sheet' AND i.owner = '' AND i.removed = 0 AND g.kind = ?", CONNECTION);
  const out: Record<string, { id: string; how: How; arrived: boolean }> = {};
  for (const r of rows) {
    const d = JSON.parse(r.data) as Record<string, unknown>;
    if (isPart(d)) continue;
    const got = await db.getFirstAsync<{ data: string }>("SELECT data FROM items WHERE group_id = ? AND kind = 'got' AND owner != '' AND removed = 0 AND id = ?", r.group_id, gotId(r.id));
    out[r.group_id] = { id: r.id, how: d.how === 'short' ? 'short' : 'full', arrived: !!got && Number((JSON.parse(got.data) as { at?: number }).at) >= r.at };
  }
  return out;
}
/** The receipt for a sheet. Its id follows from the sheet's, so there is only ever one. */
export const gotId = (sheet: string) => `got-${sheet}`;

/** Sends a sheet to one person, brings theirs up to date, or takes it back (null). Only what changed is sent again. */
export async function giveSheet(db: Store, engine: Writer, group: string, s: Shown | null) {
  const mine = (await db.getAllAsync<Row>("SELECT * FROM items WHERE group_id = ? AND kind = 'sheet' AND owner = '' AND removed = 0", group)).map((r) => ({ id: r.id, data: JSON.parse(r.data) as Record<string, unknown>, raw: r.data }));
  if (!s) {
    for (const r of mine) await engine.removeItem(r.id);
    return;
  }
  const { main, parts } = pack(s);
  const old = mine.find((r) => !isPart(r.data));
  const clean = JSON.stringify(main);
  const id = old?.raw === clean ? old.id : await engine.saveItem(group, 'sheet', JSON.parse(clean) as Record<string, unknown>, old?.id);
  const want = new Set(parts.map((p) => JSON.stringify({ of: id, ...p })));
  // What is already there stays, and a change to one person or pet sends only that one again.
  for (const r of mine.filter((x) => isPart(x.data))) if (!want.delete(r.raw)) await engine.removeItem(r.id);
  for (const p of want) await engine.saveItem(group, 'sheet', JSON.parse(p) as Record<string, unknown>);
}
/** Sends the latest to everyone who has one. */
export async function refreshSheets(db: Store, engine: Writer, make: (how: How) => Shown) {
  for (const [group, x] of Object.entries(await sentSheets(db))) await giveSheet(db, engine, group, make(x.how));
}

/** Sheets that other people sent to this phone, by connection. */
export async function gotSheets(db: Store): Promise<{ group: string; user: string; sheet: Shown }[]> {
  const rows = await db.getAllAsync<Row>("SELECT i.* FROM items i JOIN groups g ON g.id = i.group_id WHERE i.kind = 'sheet' AND i.owner != '' AND i.removed = 0 AND g.kind = ? AND g.state = 'active' ORDER BY i.at DESC", CONNECTION);
  const all = rows.map((r) => ({ ...r, d: JSON.parse(r.data) as Record<string, unknown> }));
  const mains = all.filter((r) => !isPart(r.d));
  return mains.filter((r, i) => mains.findIndex((x) => x.group_id === r.group_id) === i).map((r) => ({
    group: r.group_id, user: r.owner, sheet: unpack(r.d, all.filter((x) => x.group_id === r.group_id && x.owner === r.owner && x.d.of === r.id).map((x) => x.d)),
  }));
}
