// Group sync with Supabase. Entirely optional: with no backend configured, or
// no connection, the app keeps working from the phone and messages wait in
// the outbox. Configure with EXPO_PUBLIC_SUPABASE_URL and
// EXPO_PUBLIC_SUPABASE_KEY (the publishable key; never a secret key).
import 'expo-sqlite/localStorage/install';
import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import type { SQLiteDatabase } from 'expo-sqlite';
import { changed } from '../db';
import { isOnline } from './connectivity';
import { registerTransport } from './outbox';

const URL = process.env.EXPO_PUBLIC_SUPABASE_URL;
const KEY = process.env.EXPO_PUBLIC_SUPABASE_KEY;

export const supabase: SupabaseClient | null =
  URL && KEY
    ? createClient(URL, KEY, {
        auth: { storage: localStorage, autoRefreshToken: true, persistSession: true, detectSessionInUrl: false },
      })
    : null;

export const syncConfigured = () => !!supabase;

/** Signs in anonymously the first time. People can add an email later. */
export async function ensureSignedIn(): Promise<string | null> {
  if (!supabase || !isOnline()) return null;
  const { data } = await supabase.auth.getSession();
  if (data.session) return data.session.user.id;
  const { data: d, error } = await supabase.auth.signInAnonymously();
  if (error || !d.user) return null;
  await supabase.from('profiles').upsert({ id: d.user.id });
  return d.user.id;
}

export async function setDisplayName(name: string) {
  const uid = await ensureSignedIn();
  if (!supabase || !uid) return;
  await supabase.from('profiles').upsert({ id: uid, display_name: name });
}

// Outbox transport: check-ins go to the server as soon as there is a connection.
const STATUS: Record<string, string> = { checkin: 'safe', help: 'help', auto: 'auto' };
registerTransport({
  name: 'supabase',
  available: async () => !!supabase && isOnline(),
  send: async (m) => {
    if (!supabase || !STATUS[m.kind]) return false;
    if (!(await ensureSignedIn())) return false;
    const { error } = await supabase
      .from('checkins')
      .upsert(
        { client_id: String(m.id), status: STATUS[m.kind], message: m.body, created_at: new Date(m.created_at).toISOString() },
        { onConflict: 'user_id,client_id', ignoreDuplicates: true },
      );
    return !error;
  },
});

/** Puts a local group online and returns its invite code. */
export async function shareGroup(db: SQLiteDatabase, localId: string, name: string, kind: string) {
  if (!supabase || !(await ensureSignedIn())) throw new Error('Connect to the internet to share this group.');
  const { data, error } = await supabase.from('groups').insert({ name, kind }).select('id, invite_code').single();
  if (error || !data) throw new Error(error?.message ?? 'Could not share the group.');
  await db.runAsync('UPDATE groups SET remote_id = ?, invite_code = ? WHERE id = ?', data.id, data.invite_code, localId);
  changed();
  return data.invite_code as string;
}

/** Joins a group by invite code and keeps a local copy of it. */
export async function joinGroup(db: SQLiteDatabase, code: string) {
  if (!supabase || !(await ensureSignedIn())) throw new Error('Connect to the internet to join a group.');
  const { data: gid, error } = await supabase.rpc('join_group', { code });
  if (error || !gid) throw new Error(error?.message ?? 'No group with that code.');
  const { data: g } = await supabase.from('groups').select('id, name, kind, invite_code').eq('id', gid).single();
  if (!g) throw new Error('Joined, but could not load the group.');
  const exists = await db.getFirstAsync('SELECT id FROM groups WHERE remote_id = ?', g.id);
  if (!exists) {
    await db.runAsync(
      'INSERT INTO groups (id, name, kind, created_at, remote_id, invite_code) VALUES (?, ?, ?, ?, ?, ?)',
      `g${Date.now()}`, g.name, g.kind, Date.now(), g.id, g.invite_code,
    );
  }
  changed();
}

/** Mirrors this phone's sharing choices for a group to the server. */
export async function pushSharing(remoteId: string, share: { share_status: boolean; share_location: boolean; share_needs: boolean }) {
  const uid = await ensureSignedIn();
  if (!supabase || !uid) return;
  await supabase.from('group_members').update(share).eq('group_id', remoteId).eq('user_id', uid);
}

export type RemoteStatus = { user_id: string; display_name: string; status: string; message: string; created_at: string };

/** Latest check-in of everyone in the group who shares their status. Cached for offline. */
export async function fetchGroupStatus(db: SQLiteDatabase, remoteId: string): Promise<RemoteStatus[]> {
  const key = `groupStatus:${remoteId}`;
  if (supabase && isOnline() && (await ensureSignedIn())) {
    const { data } = await supabase
      .from('group_status')
      .select('user_id, display_name, status, message, created_at')
      .eq('group_id', remoteId)
      .eq('practice', false);
    if (data) {
      await db.runAsync('INSERT OR REPLACE INTO settings (key, value) VALUES (?, ?)', key, JSON.stringify(data));
      return data as RemoteStatus[];
    }
  }
  const cached = await db.getFirstAsync<{ value: string }>('SELECT value FROM settings WHERE key = ?', key);
  return cached ? (JSON.parse(cached.value) as RemoteStatus[]) : [];
}
