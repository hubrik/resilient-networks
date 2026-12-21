// Connects the sync engine (core/engine.ts) to this phone. Entirely optional:
// with no backend configured, or no connection, the app keeps working and
// messages wait in the outbox. Configure with EXPO_PUBLIC_SUPABASE_URL and
// EXPO_PUBLIC_SUPABASE_KEY (the publishable key; never a secret key).
import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import { useSQLiteContext, type SQLiteDatabase } from 'expo-sqlite';
import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';
import { AppState } from 'react-native';
import { useOnline } from '../components/ui';
import { changed, onEdit, refreshed } from '../db/bus';
import { getSetting } from '../db';
import { createEngine, type Engine } from './core/engine.ts';
import { deletionPending, loadIdentity, secureStorage, setDeletionPending } from './device';

const URL = process.env.EXPO_PUBLIC_SUPABASE_URL;
const KEY = process.env.EXPO_PUBLIC_SUPABASE_KEY;
const SESSION = 'rn.session';
export const supabase: SupabaseClient | null =
  URL && KEY ? createClient(URL, KEY, { auth: { storage: secureStorage, storageKey: SESSION, autoRefreshToken: true, persistSession: true, detectSessionInUrl: false } }) : null;
export const syncConfigured = () => !!supabase;

let online = false;
export const isOnline = () => online;

let current: Engine | null = null;

// While the account is moving to another phone, this one must not touch the
// session: only one phone can carry it on.
let paused = false;
export function pauseSync(on: boolean) {
  paused = on;
  if (on) void supabase?.auth.stopAutoRefresh();
  else void supabase?.auth.startAutoRefresh();
}
/** Forgets the sign-in on this phone only. The account and its session live on, on the new phone. */
export const dropSession = () => secureStorage.removeItem(SESSION);

let deleting: Promise<void> | null = null;
/** Finishes an account deletion that was asked for while offline. Nothing else syncs until it is done. */
export function finishDeletion(): Promise<void> {
  deleting ??= (async () => {
    if (!supabase || !(await deletionPending())) return;
    const { data } = await supabase.auth.getSession();
    if (data.session) {
      const { error, status } = await supabase.rpc('delete_account');
      if (error && status !== 401 && status !== 403) throw new Error(error.message);
    }
    await supabase.auth.signOut({ scope: 'local' });
    await setDeletionPending(false);
  })().finally(() => {
    deleting = null;
  });
  return deleting;
}
/** After moving from an old phone: carry on as the same account instead of making a new one. */
async function adoptSession(db: SQLiteDatabase) {
  const token = await getSetting<string | null>(db, 'moveSession', null);
  if (!token || !supabase) return;
  const { error } = await supabase.auth.refreshSession({ refresh_token: token });
  // Refused for good (the old phone was used again since). Otherwise keep it and try later.
  if (error && !(error.status && error.status >= 400 && error.status < 500 && error.status !== 429)) throw error;
  await db.runAsync("DELETE FROM settings WHERE key = 'moveSession'");
}
export async function syncNow(): Promise<boolean> {
  if (!current || !online || paused) return false;
  const engine = current;
  try {
    await finishDeletion();
  } catch {
    return false;
  }
  return engine.sync();
}

const EngineContext = createContext<Engine | null>(null);
/** null for a moment at start, or if the phone's secure storage cannot be read. Everything offline works regardless. */
export const useEngine = () => useContext(EngineContext);

const EVERY = 30_000;
const EVERY_SAVER = 120_000;

export function SyncProvider({ children }: { children: ReactNode }) {
  const db = useSQLiteContext();
  const now = useOnline();
  const [engine, setEngine] = useState<Engine | null>(null);

  useEffect(() => {
    let live = true;
    loadIdentity()
      .then((me) => {
        if (!live) return;
        current = createEngine({ db, sb: supabase, me, online: isOnline, changed, refreshed, beforeSignIn: async () => {
          await finishDeletion();
          await adoptSession(db);
        } });
        setEngine(current);
      })
      .catch(() => {});
    return () => {
      live = false;
      current = null;
    };
  }, [db]);

  useEffect(() => {
    online = now;
    if (!now || !engine) return;
    void syncNow();
    let timer: ReturnType<typeof setTimeout>;
    const tick = async () => {
      const wait = (await getSetting(db, 'lowPower', false)) ? EVERY_SAVER : EVERY;
      timer = setTimeout(() => {
        if (AppState.currentState === 'active') void syncNow();
        void tick();
      }, wait);
    };
    void tick();
    const sub = AppState.addEventListener('change', (s) => s === 'active' && void syncNow());
    return () => {
      clearTimeout(timer);
      sub.remove();
    };
  }, [now, engine, db]);

  // Send edits (plan, kit, paper members) shortly after they are made.
  useEffect(() => {
    if (!engine) return;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const off = onEdit(() => {
      clearTimeout(timer);
      timer = setTimeout(() => void syncNow(), 1500);
    });
    return () => {
      clearTimeout(timer);
      off();
    };
  }, [engine]);

  return <EngineContext.Provider value={engine}>{children}</EngineContext.Provider>;
}
