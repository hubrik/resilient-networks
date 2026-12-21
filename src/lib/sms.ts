// Text-message fallback: works with cell service but no data, and reaches
// people who do not have the app. The phone's own message screen opens ready
// to send; the app cannot and does not send anything by itself.
import * as SMS from 'expo-sms';
import type { SQLiteDatabase } from 'expo-sqlite';
import { getAnswers, getPeople, getSetting, type Person } from '../db';
import { refreshed } from '../db/bus';

/** Key contacts; if none are chosen, household and family with a number, then the plan's out-of-area contact. */
export function keyContacts(people: Person[], planContact = ''): { name: string; phone: string }[] {
  const has = people.filter((p): p is Person & { phone: string } => !!p.phone && p.circle !== 'resources');
  const chosen = has.filter((p) => p.key_contact);
  const list = (chosen.length ? chosen : has.filter((p) => p.circle === 'household' || p.circle === 'family')).map((p) => ({ name: p.name, phone: p.phone }));
  const m = /\+?\d[\d\s().-]{8,}\d/.exec(planContact);
  if (!list.length && m) list.push({ name: 'Out-of-area contact', phone: m[0] });
  return list;
}

export type TextResult = 'sent' | 'cancelled' | 'opened' | 'no-contacts' | 'no-texting';
export async function textKeyContacts(db: SQLiteDatabase, body: string, outboxId?: number): Promise<TextResult> {
  const [people, answers, name] = await Promise.all([getPeople(db), getAnswers(db), getSetting(db, 'myName', '')]);
  const to = keyContacts(people, String(answers.plan?.contact ?? ''));
  if (!to.length) return 'no-contacts';
  if (!(await SMS.isAvailableAsync())) return 'no-texting';
  const time = new Date().toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
  const { result } = await SMS.sendSMSAsync(to.map((p) => p.phone), `${name ? `${name}: ` : ''}${body} (${time})`);
  if (result === 'cancelled') return 'cancelled';
  // Android never says whether it was sent, so do not claim that it was.
  if (result !== 'sent') return 'opened';
  if (outboxId) await db.runAsync("UPDATE outbox SET sent_at = coalesce(sent_at, ?), via = coalesce(via, 'text') WHERE id = ?", Date.now(), outboxId);
  refreshed();
  return 'sent';
}
