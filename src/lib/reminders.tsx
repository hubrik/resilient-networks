// Reminders this phone sets for itself. They work with no connection, and
// nothing about them goes through a server.
import Constants, { ExecutionEnvironment } from 'expo-constants';
import type { SQLiteDatabase } from 'expo-sqlite';
import { useSQLiteContext } from 'expo-sqlite';
import { useEffect } from 'react';
import { Platform } from 'react-native';
import { getSetting, setSetting } from '../db';
import { onRefresh } from '../db/bus';
import type { MyTimer } from './core/engine.ts';
import { meetingOf } from './core/meetings.ts';
import { reminders, type ReminderInput } from './core/plan.ts';
import { getMyTodos } from './todo';
import { getChecks } from './vital';
import { getYearly } from './yearly';

export const remindersPossible = Platform.OS !== 'web' && Constants.executionEnvironment !== ExecutionEnvironment.StoreClient;
const load = () => import('expo-notifications');
const CHANNEL = 'reminders';

/** Turns reminders on, asking the phone's permission if needed. */
export async function enableReminders(db: SQLiteDatabase): Promise<boolean> {
  if (!remindersPossible) return false;
  const N = await load();
  if (Platform.OS === 'android') await N.setNotificationChannelAsync(CHANNEL, { name: 'Reminders and late check-ins', importance: N.AndroidImportance.MAX, vibrationPattern: [0, 250, 250, 250] });
  let p = await N.getPermissionsAsync();
  if (!p.granted) p = await N.requestPermissionsAsync();
  await setSetting(db, 'reminders', p.granted);
  return p.granted;
}

/** Other people's timed check-ins, with the last "I'm safe" from each. */
export const getTimers = (db: SQLiteDatabase) =>
  db.getAllAsync<{ group_id: string; user_id: string; due: number; note: string; trip: string; done: number; at: number; safeAt: number | null; name: string }>(
    `SELECT t.*, (SELECT max(c.at) FROM checkins c WHERE c.user_id = t.user_id AND c.status = 'safe') AS safeAt,
       coalesce(nullif(m.name, ''), (SELECT p.name FROM people p WHERE p.remote_user = t.user_id LIMIT 1), 'Someone') AS name
     FROM timers t LEFT JOIN members m ON m.group_id = t.group_id AND m.user_id = t.user_id WHERE t.done = 0 AND t.due > ? ORDER BY t.due`, Date.now() - 3 * 86400_000,
  );

async function wanted(db: SQLiteDatabase) {
  if (!(await getSetting(db, 'reminders', false))) return [];
  const items = await db.getAllAsync<{ id: string; kind: string; data: string }>("SELECT id, kind, data FROM items WHERE removed = 0 AND kind IN ('kit', 'pantry', 'meeting')");
  const of = (...kinds: string[]) => items.filter((i) => kinds.includes(i.kind)).map((i) => ({ id: i.id, ...(JSON.parse(i.data) as Record<string, unknown>) })) as Record<string, any>[];
  const input: ReminderInput = {
    now: Date.now(),
    mine: await getSetting<MyTimer | null>(db, 'timer', null),
    others: (await getTimers(db)).map((t) => ({ ...t, user: t.user_id })),
    kit: of('kit', 'pantry').filter((k) => Number.isFinite(k.expires)).map((k) => ({ id: k.id, what: String(k.what), expires: k.expires })),
    meetings: of('meeting').map((m) => meetingOf({ id: m.id, owner: '', at: 0, data: m })).filter((m) => m.at !== null).map((m) => ({ id: m.id, what: m.title, when: m.at! })),
    tasks: (await getMyTodos(db)).filter((x) => x.due).map((x) => ({ id: x.ref, what: x.title, due: x.due!, group: x.group })),
    yearly: await getYearly(db),
    checks: await getChecks(db),
    seasonal: await getSetting(db, 'seasonal', true),
  };
  return reminders(input);
}

let last = '';
async function schedule(db: SQLiteDatabase) {
  const want = await wanted(db);
  const sign = JSON.stringify(want);
  if (sign === last) return;
  const N = await load();
  if (want.length && !(await N.getPermissionsAsync()).granted) return;
  // Only this app's own reminders are ever scheduled, so clearing them all is safe.
  await N.cancelAllScheduledNotificationsAsync();
  for (const r of want) {
    await N.scheduleNotificationAsync({
      identifier: r.id,
      content: { title: r.title, body: r.body, sound: true, data: { url: r.url } },
      trigger: { type: N.SchedulableTriggerInputTypes.DATE, date: new Date(r.at), channelId: CHANNEL },
    });
  }
  last = sign;
}

export function RemindersBridge() {
  const db = useSQLiteContext();
  useEffect(() => {
    if (!remindersPossible) return;
    let timer: ReturnType<typeof setTimeout>;
    let chain = Promise.resolve();
    const run = () => {
      clearTimeout(timer);
      timer = setTimeout(() => {
        chain = chain.then(() => schedule(db)).catch(() => {});
      }, 800);
    };
    run();
    const off = onRefresh(run);
    return () => {
      clearTimeout(timer);
      off();
    };
  }, [db]);
  return null;
}
