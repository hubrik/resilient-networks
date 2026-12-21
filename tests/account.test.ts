import assert from 'node:assert/strict';
import test from 'node:test';
import { identityFromWords, recoveryWords } from '../src/lib/core/crypto.ts';
import { packMove, restoreMove } from '../src/lib/core/backup.ts';
import { decodeInvite } from '../src/lib/core/invite.ts';
import { client, haveServer, phone } from './helpers.ts';

const MAIL = process.env.TEST_MAIL_URL ?? 'http://127.0.0.1:56324';
async function codeFor(to: string, after = 0): Promise<string> {
  for (let i = 0; i < 20; i++) {
    const { messages } = await (await fetch(`${MAIL}/api/v1/search?query=${encodeURIComponent(`to:${to}`)}`)).json();
    if (messages.length > after) {
      const m = await (await fetch(`${MAIL}/api/v1/message/${messages[0].ID}`)).json();
      return /\b\d{6}\b/.exec(m.Text)![0];
    }
    await new Promise((r) => setTimeout(r, 250));
  }
  throw new Error('no email arrived');
}
async function pair() {
  const a = await phone('Ana');
  const b = await phone('Ben');
  const g = await a.group('Heddlestone');
  const inv = await a.engine.invite(g);
  await a.sync();
  await b.engine.acceptPayload(decodeInvite((await a.engine.invitePayload(inv))!)!, true);
  await b.sync();
  await a.sync();
  return { a, b };
}

test('email plus 12 words bring groups back on a new phone', { skip: !haveServer }, async () => {
  const { a, b } = await pair();
  const email = `ana-${Date.now()}@example.com`;
  const before = await a.uid();
  const add = await a.sb.auth.updateUser({ email });
  assert.equal(add.error, null);
  assert.ok(!add.data.user!.email, 'the email must not count until its code is entered');
  const ok = await a.sb.auth.verifyOtp({ email, token: await codeFor(email), type: 'email_change' });
  assert.equal(ok.error, null);
  assert.equal(ok.data.user!.id, before, 'adding an email keeps the same account');

  // The phone is lost. A new one starts empty.
  const sb = client();
  assert.equal((await sb.auth.signInWithOtp({ email, options: { shouldCreateUser: false } })).error, null);
  assert.equal((await sb.auth.verifyOtp({ email, token: await codeFor(email, 1), type: 'email' })).error, null);
  const c = await phone('Ana', { sb, me: identityFromWords(recoveryWords(a.me))! });
  await c.db.runAsync(`INSERT INTO settings (key, value) VALUES ('account', '"x"')`);
  await c.sync();
  await b.say('help', 'I need help.');
  await b.sync();
  await c.sync();
  assert.equal((await c.one('SELECT name, state FROM groups'))!.state, 'active');
  assert.equal((await c.one("SELECT status FROM checkins WHERE status = 'help'"))!.status, 'help');
});

test('an unknown email cannot create an account by signing in', { skip: !haveServer }, async () => {
  const r = await client().auth.signInWithOtp({ email: `nobody-${Date.now()}@example.com`, options: { shouldCreateUser: false } });
  assert.ok(r.error);
});

test('a moved phone carries on as the same account', { skip: !haveServer }, async () => {
  const { a, b } = await pair();
  const uid = await a.uid();
  const refresh = (await a.sb.auth.getSession()).data.session!.refresh_token;
  const m = JSON.parse(await packMove(a.db, 'unused', refresh));
  const sb = client();
  const c = await phone('Ana', { sb, me: a.me });
  await restoreMove(c.db, m);
  assert.equal((await sb.auth.refreshSession({ refresh_token: m.refresh })).error, null);
  await b.say('checkin', "I'm safe.");
  await b.sync();
  await c.sync();
  assert.equal(await c.uid(), uid);
  assert.ok(await c.one("SELECT 1 FROM checkins WHERE status = 'safe'"));
});
