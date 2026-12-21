// Store-and-forward messaging. Every check-in and help request is saved here
// first, so nothing is lost when there is no connection. Ways out:
//  - internet: encrypted for each group, by the sync engine (core/engine.ts)
//  - text message: opened ready to send, for key contacts (sms.ts)
//  - later, phone to phone: Bluetooth LE / Wi-Fi Direct, then LoRa radios
import type { SQLiteDatabase } from 'expo-sqlite';
import { refreshed } from '../db/bus';
import { syncNow } from './sync';

export type OutMessage = { id: number; kind: string; body: string; created_at: number; sent_at: number | null; via: string | null };

export async function enqueue(db: SQLiteDatabase, kind: 'checkin' | 'help' | 'auto', body: string): Promise<number> {
  const r = await db.runAsync('INSERT INTO outbox (kind, body, created_at) VALUES (?, ?, ?)', kind, body, Date.now());
  // Saying "I'm safe" is the check-in that a timer was waiting for.
  if (kind === 'checkin') {
    await db.runAsync("UPDATE settings SET value = json_set(value, '$.done', json('true'), '$.at', ?) WHERE key = 'timer' AND json_extract(value, '$.done') = 0", Date.now());
  }
  refreshed();
  void syncNow();
  return r.lastInsertRowId;
}

export const pending = (db: SQLiteDatabase) =>
  db.getAllAsync<OutMessage>('SELECT * FROM outbox ORDER BY created_at DESC LIMIT 20');
