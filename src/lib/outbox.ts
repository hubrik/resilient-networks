// Store-and-forward messaging. Every outgoing message (check-ins, help
// requests, posts) goes into the outbox first, so nothing is lost when there
// is no connection. Transports are tried in order; the first that succeeds
// marks the message sent.
//
// Planned transports, each a drop-in implementation of Transport:
//  - internet: sync to the backend (when online)
//  - sms: hand off to the phone's SMS app for the out-of-area contact
//  - mesh: phone-to-phone relay over Bluetooth LE / Wi-Fi Direct (needs a
//    development build with a native module), and later LoRa radios
import type { SQLiteDatabase } from 'expo-sqlite';
import { changed } from '../db';

export type OutMessage = { id: number; kind: string; body: string; created_at: number; sent_at: number | null; via: string | null };

export interface Transport {
  name: string;
  available(): Promise<boolean>;
  send(msg: OutMessage): Promise<boolean>;
}

const transports: Transport[] = [];
export function registerTransport(t: Transport) {
  if (!transports.find((x) => x.name === t.name)) transports.push(t);
}

export async function enqueue(db: SQLiteDatabase, kind: 'checkin' | 'help' | 'post' | 'auto', body: string) {
  await db.runAsync('INSERT INTO outbox (kind, body, created_at) VALUES (?, ?, ?)', kind, body, Date.now());
  changed();
  void flush(db);
}

export const pending = (db: SQLiteDatabase) =>
  db.getAllAsync<OutMessage>('SELECT * FROM outbox ORDER BY created_at DESC LIMIT 20');

let flushing = false;
export async function flush(db: SQLiteDatabase) {
  if (flushing) return;
  flushing = true;
  try {
    const waiting = await db.getAllAsync<OutMessage>('SELECT * FROM outbox WHERE sent_at IS NULL ORDER BY created_at');
    for (const m of waiting) {
      for (const t of transports) {
        try {
          if ((await t.available()) && (await t.send(m))) {
            await db.runAsync('UPDATE outbox SET sent_at = ?, via = ? WHERE id = ?', Date.now(), t.name, m.id);
            break;
          }
        } catch {
          // try the next transport
        }
      }
    }
  } finally {
    flushing = false;
    changed();
  }
}
