import assert from 'node:assert/strict';
import test from 'node:test';
import sodium from 'libsodium-wrappers';
import './helpers.ts';
import * as c from '../src/lib/core/crypto.ts';
import { FrameReader, toFrames } from '../src/lib/core/frames.ts';
import { decodeInvite, encodeInvite, inviteLink } from '../src/lib/core/invite.ts';

const slot = { group: 'g', epoch: 1, sender: 'a', id: 'i' };

test('base64url matches Node for every length', () => {
  for (let n = 0; n < 70; n++) {
    const b = c.randomBytes(n);
    assert.equal(c.toB64(b), Buffer.from(b).toString('base64url'));
    assert.deepEqual(c.fromB64(c.toB64(b)), b);
  }
  assert.throws(() => c.fromB64('a+b/'));
});

test('uses the same algorithms as libsodium', async () => {
  await sodium.ready;
  const me = c.newIdentity();
  assert.deepEqual(sodium.crypto_scalarmult_base(me.box), c.fromB64(me.boxPub));
  assert.deepEqual(sodium.crypto_sign_seed_keypair(me.sign).publicKey, c.fromB64(me.signPub));
  const key = c.randomBytes(32);
  const b = c.fromB64(c.sealWith(key, { hello: 'é' }, 'ctx'));
  const open = sodium.crypto_aead_xchacha20poly1305_ietf_decrypt(null, b.slice(24), 'ctx', b.slice(0, 24), key);
  assert.equal(Buffer.from(open).toString(), '{"hello":"é"}');
});

test('messages open only in their own place, unaltered, from their author', () => {
  const [me, other] = [c.newIdentity(), c.newIdentity()];
  const key = c.randomBytes(32);
  const body = c.sealMessage(key, me, slot, { t: 'x' });
  assert.deepEqual(c.openMessage(key, me.signPub, slot, body), { t: 'x' });
  assert.equal(c.openMessage(key, other.signPub, slot, body), null, 'wrong author');
  assert.equal(c.openMessage(c.randomBytes(32), me.signPub, slot, body), null, 'wrong key');
  for (const moved of [{ group: 'h' }, { epoch: 2 }, { sender: 'b' }, { id: 'j' }])
    assert.equal(c.openMessage(key, me.signPub, { ...slot, ...moved }, body), null);
  const b = c.fromB64(body);
  b[40] ^= 1;
  assert.equal(c.openMessage(key, me.signPub, slot, c.toB64(b)), null, 'altered');
});

test('another member who has the group key still cannot write as you', () => {
  const [me, mallory] = [c.newIdentity(), c.newIdentity()];
  const key = c.randomBytes(32);
  assert.equal(c.openMessage(key, me.signPub, slot, c.sealMessage(key, mallory, slot, { t: 'x' })), null);
});

test('group keys reach only the intended person and are checked for who sent them', () => {
  const [me, you, eve] = [c.newIdentity(), c.newIdentity(), c.newIdentity()];
  const w = { group: 'g', epoch: 3, recipient: 'you', sender: 'me' };
  const key = c.randomBytes(32);
  const wrapped = c.wrapKey(key, me, you.boxPub, w);
  assert.deepEqual(c.unwrapKey(you, me.signPub, w, wrapped), key);
  assert.equal(c.unwrapKey(eve, me.signPub, w, wrapped), null);
  assert.equal(c.unwrapKey(you, eve.signPub, w, wrapped), null);
  assert.equal(c.unwrapKey(you, me.signPub, { ...w, epoch: 4 }, wrapped), null);
});

test('twelve words bring back the same identity', () => {
  const me = c.newIdentity();
  const words = c.recoveryWords(me);
  assert.equal(words.split(' ').length, 12);
  assert.equal(c.identityFromWords(`  ${words.toUpperCase().replace(/ /g, ',\n ')} `)?.signPub, me.signPub);
  assert.equal(c.identityFromWords('apple '.repeat(12)), null);
  assert.equal(c.identityFromWords(''), null);
});

test('both phones show the same pictures', () => {
  const [a, b, x] = [c.newIdentity(), c.newIdentity(), c.newIdentity()];
  assert.deepEqual(c.safetyPictures(a.signPub, b.signPub), c.safetyPictures(b.signPub, a.signPub));
  assert.notDeepEqual(c.safetyPictures(a.signPub, b.signPub), c.safetyPictures(a.signPub, x.signPub));
});

test('short codes ignore case and punctuation', () => {
  const code = c.newCode();
  assert.match(code, /^[A-HJKMNP-Z2-9]{5}-[A-HJKMNP-Z2-9]{5}$/);
  assert.equal(c.codeHash(code), c.codeHash(` ${code.toLowerCase().replace('-', ' ')}`));
});

test('invitations survive a QR code or link, and junk is refused', () => {
  const me = c.newIdentity();
  const p = { s: c.toB64(c.randomBytes(16)), g: 'Heddlestone 🏔', k: 'Community', n: 'Rik', u: c.uuid(), b: me.boxPub, v: me.signPub, e: 1800000000 };
  const text = encodeInvite(p);
  assert.deepEqual(decodeInvite(text), p);
  assert.deepEqual(decodeInvite(inviteLink(text)), p);
  assert.deepEqual(decodeInvite(inviteLink(text, 'https://example.org/')), p);
  assert.ok(inviteLink(text, 'https://example.org').includes('#'), 'the secret stays out of web server logs');
  const quiet = { ...p, q: 1 as const };
  assert.deepEqual(decodeInvite(encodeInvite(quiet)), quiet);
  for (const bad of ['', 'https://evil.example', text.slice(0, -5), `resilientnetworks://join?i=${'A'.repeat(200)}`]) assert.equal(decodeInvite(bad), null);
});

test('phone-to-phone frames work in any order, with repeats and a mix-up', () => {
  const text = c.toB64(c.randomBytes(5000));
  const frames = toFrames(text);
  const r = new FrameReader();
  assert.equal(r.add('something else'), null);
  r.add(toFrames('another transfer')[0]);
  let out: string | null = null;
  for (const f of [...frames.slice(3), ...frames.slice(0, 5)]) out = r.add(f) ?? out;
  assert.equal(out, text);
});
