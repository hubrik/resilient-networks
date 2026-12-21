import type { SQLiteDatabase } from 'expo-sqlite';
import { decodeInvite, inviteLink, type InvitePayload } from './core/invite.ts';

/** Optional web address (EXPO_PUBLIC_INVITE_URL) whose /join page opens the app or the store. */
export const linkFor = (payload: string) => inviteLink(payload, process.env.EXPO_PUBLIC_INVITE_URL);

// "Scanned from the other phone" must come from our own camera screen, never
// from a link, because it marks the person as verified.
let scanned: string | null = null;
export const markScanned = (text: string) => {
  scanned = decodeInvite(text)?.s ?? null;
};
export const wasScanned = (p: InvitePayload) => scanned === p.s;

/** Why an earlier request to join did not work, if it did not. */
export const joinError = (db: SQLiteDatabase, groupId: string) =>
  db.getFirstAsync<{ error: string }>('SELECT error FROM ops WHERE group_id = ? AND error IS NOT NULL ORDER BY id DESC LIMIT 1', groupId);
