// What lives in the phone's secure hardware: the identity, the database key
// and the sign-in session.
import * as Crypto from 'expo-crypto';
import * as SecureStore from 'expo-secure-store';
import { openDatabaseSync } from 'expo-sqlite';
import { fromB64, identityFrom, newIdentity, setRandom, toB64, type Identity } from './core/crypto.ts';

setRandom((n) => Crypto.getRandomBytes(n));

// Readable after the first unlock, so a check-in can still go out with the screen locked.
const OPTS: SecureStore.SecureStoreOptions = { keychainAccessible: SecureStore.AFTER_FIRST_UNLOCK_THIS_DEVICE_ONLY };
const get = (k: string) => SecureStore.getItemAsync(k, OPTS);
const set = (k: string, v: string) => SecureStore.setItemAsync(k, v, OPTS);
const del = (k: string) => SecureStore.deleteItemAsync(k, OPTS);

export async function loadIdentity(): Promise<Identity> {
  const saved = await get('rn.identity');
  if (saved) return identityFrom(fromB64(saved));
  const me = newIdentity();
  await saveIdentity(me);
  return me;
}
export const saveIdentity = (me: Identity) => set('rn.identity', toB64(me.entropy));

/** Whether this build can encrypt the database. Expo Go cannot; development and store builds can. */
export const canEncrypt = (() => {
  try {
    const mem = openDatabaseSync(':memory:');
    const ok = !!mem.getFirstSync('PRAGMA cipher_version');
    mem.closeSync();
    return ok;
  } catch {
    return false;
  }
})();

/**
 * The database's file name and key. They are stored together, so if the key
 * is ever lost (for example, restored from a backup without it) the app starts
 * a new file and never overwrites one it cannot read.
 */
export async function databaseFile(): Promise<{ name: string; key: string | null }> {
  if (!canEncrypt) return { name: 'resilient-networks.db', key: null };
  const saved = await get('rn.db');
  if (saved) return JSON.parse(saved) as { name: string; key: string };
  const hex = (n: number) => [...Crypto.getRandomBytes(n)].map((b) => b.toString(16).padStart(2, '0')).join('');
  const file = { name: `rn-${hex(4)}.db`, key: hex(32) };
  await set('rn.db', JSON.stringify(file));
  return file;
}

// Sessions can be longer than the 2048 bytes some phones accept, so they are stored in pieces.
const PIECE = 1800;
const clean = (k: string) => k.replace(/[^A-Za-z0-9._-]/g, '_');
export const secureStorage = {
  async getItem(key: string) {
    const k = clean(key);
    const n = Number(await get(k));
    if (!n) return null;
    const parts = await Promise.all(Array.from({ length: n }, (_, i) => get(`${k}.${i}`)));
    return parts.every((p) => p !== null) ? parts.join('') : null;
  },
  async setItem(key: string, value: string) {
    const k = clean(key);
    const old = Number(await get(k)) || 0;
    const n = Math.ceil(value.length / PIECE);
    for (let i = 0; i < n; i++) await set(`${k}.${i}`, value.slice(i * PIECE, (i + 1) * PIECE));
    await set(k, String(n));
    for (let i = n; i < old; i++) await del(`${k}.${i}`);
  },
  async removeItem(key: string) {
    const k = clean(key);
    const n = Number(await get(k)) || 0;
    await del(k);
    for (let i = 0; i < n; i++) await del(`${k}.${i}`);
  },
};

// "Delete my account" asked for while offline: finished when a connection returns.
export const deletionPending = async () => (await get('rn.delete')) === '1';
export const setDeletionPending = (on: boolean) => (on ? set('rn.delete', '1') : del('rn.delete'));
export const forgetIdentity = () => del('rn.identity');
