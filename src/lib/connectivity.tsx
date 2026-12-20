// Watches connectivity and flushes the outbox whenever a connection returns.
import { useSQLiteContext } from 'expo-sqlite';
import { useEffect } from 'react';
import { useOnline } from '../components/ui';
import { flush, registerTransport } from './outbox';

let online = false;
export const isOnline = () => online;

// Internet transport: posts to our sync backend when one is configured
// (EXPO_PUBLIC_SYNC_URL). With no backend set, messages stay safely queued.
const SYNC_URL = process.env.EXPO_PUBLIC_SYNC_URL;
registerTransport({
  name: 'internet',
  available: async () => online && !!SYNC_URL,
  send: async (m) => {
    const res = await fetch(`${SYNC_URL}/outbox`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify(m),
    });
    return res.ok;
  },
});

export function ConnectivityBridge() {
  const db = useSQLiteContext();
  const now = useOnline();
  useEffect(() => {
    online = now;
    if (now) void flush(db);
  }, [now, db]);
  return null;
}
