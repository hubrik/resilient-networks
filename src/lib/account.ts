// The optional account, and leaving: email sign-in, export, erase, and moving
// to a new phone.
import { File, Paths } from 'expo-file-system';
import * as LocalAuthentication from 'expo-local-authentication';
import * as Sharing from 'expo-sharing';
import type { SQLiteDatabase } from 'expo-sqlite';
import { getRecord, setSetting } from '../db';
import { eraseAll, exportData, exportGroup, packMove, restoreMove, type Move } from './core/backup.ts';
import { bytesToUtf8, fromB64, identityFrom, identityFromWords, toB64, type Identity } from './core/crypto.ts';
import type { Engine } from './core/engine.ts';
import { forgetIdentity, saveIdentity, setDeletionPending } from './device';
import { releasePush } from './push';
import { dropSession, finishDeletion, isOnline, pauseSync, supabase, syncNow } from './sync';

const offline = () => new Error('Connect to the internet for this step.');
const friendly = (e: { message: string; status?: number }) =>
  new Error(e.status === 429 ? 'Too many emails for now. Wait a few minutes, then try again.' : e.message);

/** Adds an email to this phone's existing (anonymous) sign-in, so nothing changes for its groups. */
export async function addEmail(engine: Engine, email: string) {
  if (!supabase || !isOnline()) throw offline();
  await engine.ensureUser();
  const { error } = await supabase.auth.updateUser({ email });
  if (error) throw friendly(error);
}
export async function confirmEmail(db: SQLiteDatabase, email: string, token: string) {
  if (!supabase || !isOnline()) throw offline();
  const { error } = await supabase.auth.verifyOtp({ email, token: token.trim(), type: 'email_change' });
  if (error) throw friendly(error);
  await setSetting(db, 'account', email);
}

/** On a new phone: the email brings back the account, the 12 words bring back the ability to read its messages. */
export async function requestSignIn(email: string) {
  if (!supabase || !isOnline()) throw offline();
  const { error } = await supabase.auth.signInWithOtp({ email, options: { shouldCreateUser: false } });
  if (error) throw friendly(error);
}
export async function finishSignIn(db: SQLiteDatabase, email: string, token: string, words: string) {
  const me = identityFromWords(words);
  if (!me) throw new Error('Those 12 words are not right. Check the spelling and the order.');
  if (!supabase || !isOnline()) throw offline();
  const { error } = await supabase.auth.verifyOtp({ email, token: token.trim(), type: 'email' });
  if (error) throw friendly(error);
  await saveIdentity(me);
  await setSetting(db, 'account', email);
}

/** Face ID, fingerprint or passcode. Phones with no lock at all are let through. */
export async function confirmOwner(reason: string): Promise<boolean> {
  if ((await LocalAuthentication.getEnrolledLevelAsync()) === LocalAuthentication.SecurityLevel.NONE) return true;
  return (await LocalAuthentication.authenticateAsync({ promptMessage: reason })).success;
}

export const shareExport = async (db: SQLiteDatabase) => shareJson('resilient-networks', await exportData(db), 'Export my data');
export const shareGroup = async (db: SQLiteDatabase, id: string) => shareJson('group', await exportGroup(db, id), 'Export the group');

async function shareJson(name: string, text: string, dialogTitle: string) {
  const file = new File(Paths.cache, `${name}-${new Date().toISOString().slice(0, 10)}.json`);
  file.create({ overwrite: true });
  file.write(text);
  try {
    await Sharing.shareAsync(file.uri, { mimeType: 'application/json', UTI: 'public.json', dialogTitle });
  } finally {
    file.delete();
  }
}

async function erasePhotos(db: SQLiteDatabase) {
  for (const r of await getRecord(db)) for (const uri of JSON.parse(r.photos) as string[]) {
    try {
      new File(uri).delete();
    } catch {
      // already gone
    }
  }
}

/** Erases this phone now, and the server's copy now or as soon as there is a connection. */
export async function deleteEverything(db: SQLiteDatabase): Promise<'done' | 'waiting'> {
  await setDeletionPending(true); // first, so that closing the app half way still finishes it
  await erasePhotos(db);
  await eraseAll(db);
  await forgetIdentity();
  if (!isOnline()) return 'waiting';
  try {
    await finishDeletion();
    return 'done';
  } catch {
    return 'waiting';
  }
}

/** Pauses this phone until it is erased, or `stopMoving` is called. */
export async function packForNewPhone(db: SQLiteDatabase, me: Identity): Promise<string> {
  await syncNow().catch(() => {});
  await releasePush(db).catch(() => {});
  pauseSync(true);
  const session = supabase ? (await supabase.auth.getSession()).data.session : null;
  return toB64(new TextEncoder().encode(await packMove(db, toB64(me.entropy), session?.refresh_token ?? null)));
}
export const stopMoving = () => pauseSync(false);
/** After the new phone has everything. The account stays; only this phone forgets it. */
export async function eraseOldPhone(db: SQLiteDatabase) {
  await dropSession(); // not a sign-out, which would end the session the new phone now uses
  await erasePhotos(db);
  await eraseAll(db);
  await forgetIdentity();
  pauseSync(false);
}
export async function unpackOnNewPhone(db: SQLiteDatabase, text: string) {
  const m = JSON.parse(bytesToUtf8(fromB64(text))) as Move;
  const me = identityFrom(fromB64(m.identity));
  await restoreMove(db, m);
  await saveIdentity(me);
  // Kept until there is a connection, because signing in needs one.
  if (m.refresh) await setSetting(db, 'moveSession', m.refresh);
}
