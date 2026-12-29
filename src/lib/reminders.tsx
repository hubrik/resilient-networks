// Reminders this phone sets for itself. They work with no connection, and
// nothing about them goes through a server.
import Constants, { ExecutionEnvironment } from 'expo-constants';
import type { SQLiteDatabase } from 'expo-sqlite';
import { useSQLiteContext } from 'expo-sqlite';
import { useEffect } from 'react';
import { Platform } from 'react-native';
import { getSetting, reachable, setSetting } from '../db';
import { onRefresh } from '../db/bus';
import type { Engine, MyTimer } from './core/engine.ts';
import { meetingOf } from './core/meetings.ts';
import { answerTo, reminders, type Answer, type Ask, type ReminderInput } from './core/plan.ts';
import { checkinSent, timerSent } from './core/sent.ts';
import { enqueue } from './outbox';
import { syncNow } from './sync';
import { getMyTodos } from './todo';
import { getChecks } from './vital';
import { when } from './when';
import { getYearly } from './yearly';

export const remindersPossible = Platform.OS !== 'web' && Constants.executionEnvironment !== ExecutionEnvironment.StoreClient;
const load = () => import('expo-notifications');
const CHANNEL = 'reminders';
const ASK = 'checkin';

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
  if (want.some((r) => r.ask)) {
    // On an iPhone the buttons work on a locked phone, and on a watch, without opening the app. On Android
    // the app opens, because a button cannot reach an app that is closed.
    const options = { opensAppToForeground: Platform.OS === 'android' };
    await N.setNotificationCategoryAsync(ASK, [
      { identifier: 'safe' satisfies Answer, buttonTitle: "I'm safe", options },
      { identifier: 'hour' satisfies Answer, buttonTitle: '1 more hour', options },
    ]);
  }
  for (const r of want) {
    await N.scheduleNotificationAsync({
      identifier: r.id,
      content: { title: r.title, body: r.body, sound: true, data: { url: r.url, ...(r.ask && { ask: r.ask }) }, ...(r.ask && { categoryIdentifier: ASK }) },
      trigger: { type: N.SchedulableTriggerInputTypes.DATE, date: new Date(r.at), channelId: CHANNEL },
    });
  }
  last = sign;
}

let chain = Promise.resolve();
/** One at a time, so two runs cannot undo each other. */
const reschedule = (db: SQLiteDatabase) => (chain = chain.then(() => schedule(db)).catch(() => {}));

const NOTE = 'mine-answer';
/** Says what became of an answer, because the person may not have the app open. */
async function say(title: string, body: string, sound: boolean, identifier = NOTE) {
  const N = await load();
  await N.scheduleNotificationAsync({
    identifier, content: { title, body, sound, data: { url: '/timer' } },
    trigger: Platform.OS === 'android' ? { channelId: CHANNEL } : null,
  });
}

let stopWatching = () => {};
/** Replaces "Not sent yet" as soon as it is sent, if the phone lets the app run that long. */
function whenSent(sent: () => Promise<boolean>, then: () => Promise<void>) {
  stopWatching();
  let over = false;
  const off = onRefresh(() => void check());
  stopWatching = () => {
    over = true;
    off();
  };
  const stop = stopWatching;
  async function check() {
    if (over || !(await sent().catch(() => false)) || over) return;
    stop();
    await then().catch(() => {});
  }
  void check();
}

export const answerOf = (id: string): Answer | null => (id === 'safe' || id === 'hour' ? id : null);
/** A button on a check-in reminder was pressed, on this phone or on the watch paired with it. */
export async function answerReminder(db: SQLiteDatabase, engine: Engine, answer: Answer, ask: Ask) {
  const timer = await getSetting<MyTimer | null>(db, 'timer', null);
  const next = answerTo(timer, ask, answer, Date.now());
  if (next.do === 'nothing' || !timer) {
    // Beside the word on an earlier answer, not in its place: pressing twice must not hide "Sent".
    await say('This check-in is over or has moved', 'Nothing new was sent. Open the app to see it.', true, 'mine-old');
    return;
  }
  let sent: () => Promise<boolean>;
  if (next.do === 'safe') {
    const id = await enqueue(db, 'checkin', "I'm safe.");
    sent = () => checkinSent(db, id);
  } else {
    await engine.startTimer(next.due, timer.note, timer.trip);
    const at = (await getSetting<MyTimer | null>(db, 'timer', null))?.at ?? Date.now();
    sent = () => timerSent(db, at);
    void syncNow();
  }
  // At once, not when the screens next refresh: the phone may stop the app any moment.
  await reschedule(db);
  const safe = next.do === 'safe';
  if (!(await reachable(db))) {
    stopWatching();
    await say('Saved, but no one was told', 'You are not connected to anyone in the app yet.', true);
  } else {
    await say('Saved. Not sent yet.', safe
      ? 'It goes out when your phone has a connection. Until then, your people may see you as late.'
      : `Your people still have the earlier time. The new one, ${when(next.due)}, goes out when your phone has a connection.`, true);
    whenSent(sent, () => safe ? say('Sent', 'Your people will see that you are safe.', false) : say('Sent', `Your people now expect you by ${when(next.due)}.`, false));
  }
  const N = await load();
  await Promise.all(['mine-soon', 'mine-due', 'mine-again'].map((id) => N.dismissNotificationAsync(id).catch(() => {})));
}

export function RemindersBridge() {
  const db = useSQLiteContext();
  useEffect(() => {
    if (!remindersPossible) return;
    let timer: ReturnType<typeof setTimeout>;
    const run = () => {
      clearTimeout(timer);
      timer = setTimeout(() => void reschedule(db), 800);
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
