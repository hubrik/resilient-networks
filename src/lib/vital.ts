// Emergency cards, the rescue sheet and the letter, as kept on this phone.
import type { SQLiteDatabase } from 'expo-sqlite';
import { getAnswers, getPeople, getSetting, setSetting } from '../db';
import { cardOf, isBlank, type MedCard, type OtherCard } from './core/card.ts';
import type { Engine } from './core/engine.ts';
import { EMPTY_LETTER, letterReady, type Letter } from './core/letter.ts';
import { EMPTY_SHEET, refreshSheets, sheetFor, sheetReady, type How, type Sheet } from './core/sheet.ts';
import { getPets } from './pets';

// --- cards ---
export const getMyCard = async (db: SQLiteDatabase): Promise<MedCard> => cardOf(await getSetting<Partial<MedCard> | null>(db, 'card', null));
export const getOtherCards = async (db: SQLiteDatabase): Promise<OtherCard[]> => (await getSetting<OtherCard[]>(db, 'cards', [])).map((c) => ({ ...cardOf(c), id: c.id }));
/** Without an `id`, this person's own. */
export async function getCard(db: SQLiteDatabase, id?: string): Promise<MedCard | null> {
  return id ? (await getOtherCards(db)).find((c) => c.id === id) ?? null : getMyCard(db);
}
export async function saveCard(db: SQLiteDatabase, c: MedCard, id?: string) {
  if (!id) return setSetting(db, 'card', c);
  const all = await getOtherCards(db);
  const next = { ...c, id };
  await setSetting(db, 'cards', all.some((x) => x.id === id) ? all.map((x) => (x.id === id ? next : x)) : [...all, next]);
}
export const removeCard = async (db: SQLiteDatabase, id: string) => setSetting(db, 'cards', (await getOtherCards(db)).filter((c) => c.id !== id));

// --- the rescue sheet ---
export const getSheet = async (db: SQLiteDatabase): Promise<Sheet> => ({ ...EMPTY_SHEET, ...(await getSetting<Partial<Sheet>>(db, 'sheet', {})) });
/** What is already known about the home, so nobody types it twice. */
export async function startSheet(db: SQLiteDatabase): Promise<Sheet> {
  const s = await getSheet(db);
  if (s.checked) return s;
  const [me, name, card, people, answers] = [await getSetting(db, 'myName', ''), (await getMyCard(db)).full, await getMyCard(db), await getPeople(db), await getAnswers(db)];
  const home = people.filter((p) => p.circle === 'household').map((p) => ({ name: p.name }));
  return { ...s, people: s.people.length ? s.people : [...(name || me ? [{ name: name || me, born: card.born || undefined }] : []), ...home], far: s.far ?? (String(answers.plan?.contact ?? '') || undefined) };
}
/** The sheet as someone else would see it, with the pets from the pets list. */
export async function shownSheet(db: SQLiteDatabase, how: How) {
  return sheetFor(await getSheet(db), await getPets(db), { by: await getSetting(db, 'myName', ''), how, now: Date.now() });
}
/** Brings every phone that has the sheet up to date. Call after the sheet or a pet changes. */
export async function updateSheets(db: SQLiteDatabase, engine: Engine) {
  const made = { full: await shownSheet(db, 'full'), short: await shownSheet(db, 'short') };
  await refreshSheets(db, engine, (how) => made[how]);
}
export async function saveSheet(db: SQLiteDatabase, engine: Engine, s: Sheet) {
  await setSetting(db, 'sheet', s);
  await updateSheets(db, engine);
}

// --- the letter ---
export const getLetter = async (db: SQLiteDatabase): Promise<Letter> => ({ ...EMPTY_LETTER, ...(await getSetting<Partial<Letter>>(db, 'letter', {})) });

/** When each filled-in thing was last checked, for the twice-yearly reminder. */
export async function getChecks(db: SQLiteDatabase): Promise<number[]> {
  const [cards, sheet, letter] = [[await getMyCard(db), ...(await getOtherCards(db))], await getSheet(db), await getLetter(db)];
  return [...cards.filter((c) => !isBlank(c)).map((c) => c.checked), ...(sheetReady(sheet) ? [sheet.checked] : []), ...(letterReady(letter) ? [letter.checked] : [])].filter((c) => c > 0);
}
