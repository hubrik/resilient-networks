// Tells the other members of a group that something is new. The text is
// always the same and says nothing about who or what: the server cannot read
// the message, and Apple and Google see only this sentence. The app fetches
// and decrypts the details.
import { createClient } from 'npm:@supabase/supabase-js@2.120.1';

const url = Deno.env.get('SUPABASE_URL')!;
const secret = JSON.parse(Deno.env.get('SUPABASE_SECRET_KEYS') ?? '{}').default ?? Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
const admin = createClient(url, secret, { auth: { persistSession: false } });
const PUSH_URL = Deno.env.get('EXPO_PUSH_URL') ?? 'https://exp.host/--/api/v2/push/send';
const UUID = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/;
const reply = (status: number, body: unknown) => Response.json(body, { status });

Deno.serve(async (req) => {
  if (req.method !== 'POST') return reply(405, { error: 'POST only' });
  const { data } = await admin.auth.getUser((req.headers.get('authorization') ?? '').replace(/^Bearer /i, ''));
  if (!data.user) return reply(401, { error: 'not signed in' });
  const body = await req.json().catch(() => null);
  const ids = body?.envelopes;
  if (!Array.isArray(ids) || !ids.length || ids.length > 50 || !ids.every((x) => typeof x === 'string' && UUID.test(x))) return reply(400, { error: 'bad request' });

  // Checks that these are the caller's own recent messages, and lets each notify once.
  const { data: rows, error } = await admin.rpc('claim_push_targets', { p_sender: data.user.id, p_envelopes: ids });
  if (error) return reply(500, { error: 'could not look up phones' });
  const tokens = (rows as { token: string }[]).map((r) => r.token);
  let sent = 0;
  const gone: string[] = [];
  for (let i = 0; i < tokens.length; i += 100) {
    const batch = tokens.slice(i, i + 100);
    const res = await fetch(PUSH_URL, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify(batch.map((to) => ({
        to, title: 'Resilient Networks', body: 'Someone in your network has an update. Open the app to see it.',
        sound: 'default', priority: 'high', channelId: 'checkins', data: { url: '/people' },
      }))),
    }).catch(() => null);
    if (!res?.ok) continue;
    const tickets = (await res.json()).data as { status: string; details?: { error?: string } }[];
    tickets.forEach((t, n) => {
      if (t.status === 'ok') sent++;
      else if (t.details?.error === 'DeviceNotRegistered') gone.push(batch[n]);
    });
  }
  if (gone.length) await admin.from('push_tokens').delete().in('token', gone);
  return reply(200, { sent });
});
