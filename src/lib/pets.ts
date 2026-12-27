// Pets on this phone, and handing their details to someone.
import { File, Paths } from 'expo-file-system';
import * as Sharing from 'expo-sharing';
import type { SQLiteDatabase } from 'expo-sqlite';
import { Platform, Share } from 'react-native';
import { getAnswers, getItems, setAnswer } from '../db';
import type { Photo } from './files';
import { petFacts, petLine, petOf, petText, type Pet } from './core/pets.ts';
import { petsPdf, printPets, type PetSheet } from './print';
import { NAMED } from './core/kind.ts';

const byName = (a: Pet, b: Pet) => a.what.localeCompare(b.what);
export const getPets = async (db: SQLiteDatabase) => (await getItems(db, '', 'pet')).map(petOf).sort(byName);

export type SharedPet = Pet & { group: string; by: string };
/** Pets that other people show to a group, or to any of this person's groups. `home` is only the group that shares a household plan. */
export async function getSharedPets(db: SQLiteDatabase, o: { group?: string; home?: boolean } = {}): Promise<SharedPet[]> {
  const rows = await db.getAllAsync<{ id: string; group_id: string; owner: string; data: string; group: string; by: string }>(
    `SELECT i.*, ${NAMED} AS "group", coalesce(m.name, '') AS "by" FROM items i JOIN groups g ON g.id = i.group_id LEFT JOIN members m ON m.group_id = i.group_id AND m.user_id = i.owner
     WHERE i.kind = 'pet' AND i.removed = 0 AND i.owner != '' AND g.state = 'active' AND i.group_id = coalesce(?, i.group_id) AND g.household >= ?`, o.group ?? null, o.home ? 1 : 0,
  );
  return rows.map((r) => ({ ...petOf({ ...r, data: JSON.parse(r.data) as unknown }), group: r.group, by: r.by || 'A member' })).sort(byName);
}
/** Everyone to take along when leaving: my pets, and those my household shares with me. */
export const getHomePets = async (db: SQLiteDatabase): Promise<Pet[]> => [...(await getPets(db)), ...(await getSharedPets(db, { home: true }))];

/** Listing a pet also answers "Any pets?" in the household step, so the kit list and "Leaving now" know. */
export async function noteInHousehold(db: SQLiteDatabase, type: string) {
  const answer = ['Dog', 'Cat', 'Livestock'].includes(type) ? type : 'Other';
  const now = ((await getAnswers(db)).household?.pets as string[] | undefined) ?? [];
  if (!now.includes(answer)) await setAnswer(db, 'household', 'pets', [...now.filter((x) => x !== 'None'), answer]);
}

/** Where to find the photo: the full one, or the small copy when only that came along. */
export const smallPhoto = (p: Pet) => (p.thumb ? `data:image/jpeg;base64,${p.thumb}` : null);
async function sheets(db: SQLiteDatabase, pets: Pet[], chip: boolean): Promise<PetSheet[]> {
  return Promise.all(pets.map(async (p) => {
    const full = p.photo ? await db.getFirstAsync<Photo>('SELECT type, data FROM files WHERE id = ?', p.id) : null;
    return { name: p.what, line: petLine(p), photo: full ? `data:image/jpeg;base64,${full.data}` : smallPhoto(p), facts: petFacts(p, { chip }).filter(([l]) => l !== 'Breed, colour and markings') };
  }));
}

export const sendPetText = (pets: Pet[], chip: boolean) => Share.share({ message: petText(pets, chip) });
export const printPetPages = async (db: SQLiteDatabase, pets: Pet[], chip: boolean) => printPets(await sheets(db, pets, chip));
/** A PDF that opens on any phone. Made here, so it works with no signal and can go by AirDrop or Quick Share. */
export async function sendPetPages(db: SQLiteDatabase, pets: Pet[], chip: boolean) {
  const made = new File(await petsPdf(await sheets(db, pets, chip)));
  const name = pets.length === 1 ? pets[0].what.replace(/[^\p{L}\p{N} -]/gu, '').trim() || 'Pet' : 'Our pets';
  const file = new File(Paths.cache, `${name}.pdf`);
  if (file.exists) file.delete();
  await made.move(file);
  try {
    await Sharing.shareAsync(file.uri, { mimeType: 'application/pdf', UTI: 'com.adobe.pdf', dialogTitle: `Send ${name}` });
  } finally {
    // Android may still be reading it after its share sheet closes, so there it waits in the temporary folder.
    if (Platform.OS === 'ios' && file.exists) file.delete();
  }
}
