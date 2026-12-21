// Notifications. The text that passes through Apple and Google is always the
// same sentence (see supabase/functions/notify); details are fetched and
// decrypted here on the phone.
import Constants, { ExecutionEnvironment } from 'expo-constants';
import { router } from 'expo-router';
import type { SQLiteDatabase } from 'expo-sqlite';
import { useSQLiteContext } from 'expo-sqlite';
import { useEffect } from 'react';
import { Platform } from 'react-native';
import { getSetting, setSetting } from '../db';
import { supabase, syncNow, useEngine } from './sync';

// Push does not work in Expo Go, and on Android even loading it there fails.
const inExpoGo = Constants.executionEnvironment === ExecutionEnvironment.StoreClient;
const projectId: string | undefined = Constants.expoConfig?.extra?.eas?.projectId ?? Constants.easConfig?.projectId;
export const pushPossible = !inExpoGo && Platform.OS !== 'web' && !!projectId && !!supabase;
const load = () => import('expo-notifications');

export type PushState = 'on' | 'denied' | 'unavailable' | 'later';
export async function enablePush(db: SQLiteDatabase, ensureUser: () => Promise<string>): Promise<PushState> {
  if (!pushPossible) return 'unavailable';
  const N = await load();
  if (Platform.OS === 'android') {
    await N.setNotificationChannelAsync('checkins', { name: 'Check-ins and help requests', importance: N.AndroidImportance.MAX, vibrationPattern: [0, 250, 250, 250] });
  }
  let perm = await N.getPermissionsAsync();
  if (!perm.granted) perm = await N.requestPermissionsAsync();
  if (!perm.granted) return 'denied';
  await setSetting(db, 'push', true);
  return (await register(db, ensureUser)) ? 'on' : 'later';
}
async function register(db: SQLiteDatabase, ensureUser: () => Promise<string>): Promise<boolean> {
  try {
    const N = await load();
    const token = (await N.getExpoPushTokenAsync({ projectId })).data;
    const uid = await ensureUser();
    if ((await getSetting(db, 'pushToken', '')) === `${uid}|${token}`) return true;
    const { error } = await supabase!.rpc('register_push', { p_token: token });
    if (error) return false;
    await setSetting(db, 'pushToken', `${uid}|${token}`);
    return true;
  } catch {
    return false; // tried again next time the app opens with a connection
  }
}
export async function disablePush(db: SQLiteDatabase) {
  await setSetting(db, 'push', false);
  await releasePush(db);
}

/** Stops notifications to this phone, but keeps the choice, for the new phone or for when this one resumes. */
export async function releasePush(db: SQLiteDatabase) {
  const token = (await getSetting(db, 'pushToken', '')).split('|')[1];
  await setSetting(db, 'pushToken', '');
  if (token) await supabase?.rpc('unregister_push', { p_token: token });
}

const ROUTES = ['/people', '/timer', '/', '/keep?kind=kit', '/sharing'];
/** Refreshes when a notification arrives, and opens the right screen when it is tapped. */
export function PushBridge() {
  const db = useSQLiteContext();
  const engine = useEngine();
  useEffect(() => {
    if (inExpoGo || Platform.OS === 'web' || !engine) return;
    let off = () => {};
    let live = true;
    void (async () => {
      if (pushPossible && (await getSetting(db, 'push', false))) void register(db, engine.ensureUser);
      const N = await load();
      if (!live) return;
      N.setNotificationHandler({
        handleNotification: async () => ({ shouldPlaySound: true, shouldSetBadge: false, shouldShowBanner: true, shouldShowList: true }),
      });
      const open = (url: unknown) => {
        void syncNow();
        if (typeof url === 'string' && ROUTES.includes(url)) router.push(url as '/people');
      };
      const last = N.getLastNotificationResponse();
      if (last) {
        open(last.notification.request.content.data?.url);
        N.clearLastNotificationResponse();
      }
      const a = N.addNotificationReceivedListener(() => void syncNow());
      const b = N.addNotificationResponseReceivedListener((r) => open(r.notification.request.content.data?.url));
      off = () => {
        a.remove();
        b.remove();
      };
    })();
    return () => {
      live = false;
      off();
    };
  }, [db, engine]);
  return null;
}
