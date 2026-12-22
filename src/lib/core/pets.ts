// Pets: what is kept about each one, what is sent to someone, and what a group gets.
// The details follow PreparedBC's pet emergency plan, the BC SPCA's checklist and the
// Government of Canada's advice on animals in an emergency (links in docs/pets.md).
import type { Db } from '../../db/schema.ts';

export const PET_TYPES = ['Dog', 'Cat', 'Bird', 'Small animal', 'Reptile', 'Livestock', 'Other'];

/** `more` waits behind "Add more details". `own` never leaves this phone. */
export type PetField = { key: PetKey; label: string; hint?: string; max: number; tall?: boolean; more?: boolean; own?: boolean };
export type PetKey = 'looks' | 'call' | 'age' | 'health' | 'food' | 'nature' | 'hides' | 'vet' | 'shots' | 'chip' | 'carer';
export const PET_FIELDS: PetField[] = [
  { key: 'looks', label: 'Breed, colour and markings', hint: 'e.g. Border collie, black, white front paws', max: 200 },
  { key: 'call', label: 'Who to call about them', hint: 'Name and phone number', max: 120 },
  { key: 'health', label: 'Health and medication', hint: 'What they take, how much and when', max: 400, tall: true, more: true },
  { key: 'nature', label: 'With strangers and other animals', hint: 'e.g. Shy with men, may bite when scared', max: 300, tall: true, more: true },
  { key: 'food', label: 'Food', hint: 'What, how much, and anything to avoid', max: 300, tall: true, more: true },
  { key: 'hides', label: 'Where they hide at home', hint: 'e.g. Under the bed', max: 150, more: true },
  { key: 'age', label: 'Age and sex', hint: 'e.g. 6 years, spayed female', max: 60, more: true },
  { key: 'vet', label: 'Vet', hint: 'Clinic and phone number', max: 120, more: true },
  { key: 'shots', label: 'Vaccinations', hint: 'Which, and when', max: 200, more: true },
  { key: 'chip', label: 'Microchip or tattoo number', max: 60, more: true },
  { key: 'carer', label: 'Who could take them in', hint: 'Someone outside your area, and their number', max: 120, more: true, own: true },
];

export type PetData = Partial<Record<PetKey, string>> & {
  /** The name. */
  what: string; type: string;
  /** A small copy of the photo, as JPEG in base64. The full one is in `files`, under the pet's id. */
  thumb?: string; photo?: boolean;
  /** The entry in each group this pet is shown to, by group. Only on this phone. */
  shared?: Record<string, string>;
};
export type Pet = PetData & { id: string; group_id: string; owner: string };

/** Fits a message to a group (24,000 characters once sealed) with room for the words. */
export const THUMB_MAX = 12_000;
/** Past this many bytes the words come first and the photo stays behind. */
const COPY_MAX = 15_000;

const text = (v: unknown, max: number) => (typeof v === 'string' ? v.slice(0, max) : '');
/** Reads an entry, which may come from another phone, so nothing in it is taken on trust. */
export function petOf(i: { id: string; group_id: string; owner: string; data: unknown }): Pet {
  const d = (i.data ?? {}) as Record<string, unknown>;
  const own = !i.group_id;
  const p: Pet = { id: i.id, group_id: i.group_id, owner: i.owner, what: text(d.what, 40) || 'A pet', type: text(d.type, 20) };
  for (const f of PET_FIELDS) if (text(d[f.key], f.max) && (own || !f.own)) p[f.key] = text(d[f.key], f.max);
  if (typeof d.thumb === 'string' && d.thumb.length <= THUMB_MAX && /^[A-Za-z0-9+/=]+$/.test(d.thumb)) p.thumb = d.thumb;
  if (own) {
    p.photo = d.photo === true;
    p.shared = d.shared && typeof d.shared === 'object' ? (d.shared as Record<string, string>) : {};
  }
  return p;
}

/** The details that are filled in, in order. `own` adds what only the owner sees, `chip` the number that proves whose pet it is. */
export function petFacts(p: PetData, o: { chip: boolean; own?: boolean }): [label: string, value: string][] {
  return PET_FIELDS.filter((f) => p[f.key] && (o.own || !f.own) && (f.key !== 'chip' || o.chip)).map((f) => [f.label, p[f.key]!]);
}
export const petLine = (p: PetData) => [p.type, p.looks].filter(Boolean).join(', ');

/** For a text message: works on a weak signal, and on any phone. */
export const petText = (pets: PetData[], chip: boolean) =>
  pets.map((p) => [`${p.what}${p.type ? ` (${p.type.toLowerCase()})` : ''}`, ...petFacts(p, { chip }).map(([l, v]) => `${l}: ${v}`)].join('\n')).join('\n\n');

const bytes = (s: string) => new TextEncoder().encode(s).length;
/** What a group gets: never the microchip number, nor who could take the pet in, who has not agreed to be listed. */
export function groupCopy(p: PetData): Record<string, unknown> {
  const words: Record<string, unknown> = { what: p.what, type: p.type };
  for (const f of PET_FIELDS) if (p[f.key] && !f.own && f.key !== 'chip') words[f.key] = p[f.key];
  const all = { ...words, thumb: p.thumb };
  return p.thumb && bytes(JSON.stringify(all)) <= COPY_MAX ? all : words;
}

// --- saving and sharing ---
type Store = Pick<Db, 'getFirstAsync'>;
type Writer = { saveItem(group: string, kind: string, data: Record<string, unknown>, id?: string): Promise<string>; removeItem(id: string): Promise<void> };

async function read(db: Store, id: string): Promise<Pet | null> {
  const r = await db.getFirstAsync<{ id: string; group_id: string; owner: string; data: string }>("SELECT * FROM items WHERE id = ? AND kind = 'pet' AND group_id = '' AND removed = 0", id);
  return r && petOf({ ...r, data: JSON.parse(r.data) as unknown });
}
/** The groups that show this pet now. One where it was taken down, or that this person has left, no longer counts. */
export async function sharedWith(db: Store, p: Pick<PetData, 'shared'>): Promise<Record<string, string>> {
  const out: Record<string, string> = {};
  for (const [group, item] of Object.entries(p.shared ?? {}))
    if (await db.getFirstAsync("SELECT 1 FROM items WHERE id = ? AND group_id = ? AND kind = 'pet' AND removed = 0", item, group)) out[group] = item;
  return out;
}
const strip = ({ id: _id, group_id: _g, owner: _o, ...data }: Pet): PetData => data;

/** Saves a pet on this phone, and brings every group that already shows it up to date. */
export async function savePet(db: Store, engine: Writer, id: string, data: PetData) {
  const shared = await sharedWith(db, { shared: (await read(db, id))?.shared });
  await engine.saveItem('', 'pet', { ...data, shared }, id);
  for (const [group, item] of Object.entries(shared)) await engine.saveItem(group, 'pet', groupCopy(data), item);
}
export async function sharePet(db: Store, engine: Writer, id: string, group: string, on: boolean) {
  const p = await read(db, id);
  if (!p) return;
  const shared = await sharedWith(db, p);
  if (on === !!shared[group]) return;
  if (on) shared[group] = await engine.saveItem(group, 'pet', groupCopy(p));
  else {
    await engine.removeItem(shared[group]);
    delete shared[group];
  }
  await engine.saveItem('', 'pet', { ...strip(p), shared }, id);
}
/** Deletes a pet here, and takes it back from every group. */
export async function removePet(db: Store, engine: Writer, id: string) {
  const p = await read(db, id);
  if (!p) return;
  for (const item of Object.values(await sharedWith(db, p))) await engine.removeItem(item);
  await engine.removeItem(id);
}
