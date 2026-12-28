// The notice about a new version of the app.
import assert from 'node:assert/strict';
import test from 'node:test';
import { LATER, isPutOff, newer, readRelease } from '../src/lib/core/update.ts';
import { client, haveServer } from './helpers.ts';

const url = 'itms-beta://beta.itunes.apple.com/v1/app/6851782129';
const row = { build: 9, url, note: ' Photos for groups ' };

test('only a version newer than the installed one is offered', () => {
  const r = readRelease(row)!;
  assert.deepEqual(r, { build: 9, url, note: 'Photos for groups' });
  assert.equal(newer(r, 8), r);
  for (const same of [9, 10, null]) assert.equal(newer(r, same), null);
  assert.equal(newer(null, 8), null);
});
test('the button can only open an app store', () => {
  for (const ok of ['https://testflight.apple.com/join/abc', 'https://apps.apple.com/ca/app/id6851782129', 'https://play.google.com/store/apps/details?id=network.resilient.app']) assert.ok(readRelease({ ...row, url: ok }), ok);
  for (const bad of ['https://example.com/', 'http://apps.apple.com/x', 'https://apps.apple.com.example.com/', 'https://apps.apple.com@example.com/', 'javascript:alert(1)', '', null]) assert.equal(readRelease({ ...row, url: bad }), null, String(bad));
  for (const bad of [null, {}, { ...row, build: '9' }, { ...row, build: 0 }]) assert.equal(readRelease(bad), null);
});
test('"Not now" lasts two weeks, and only for that version', () => {
  const r = readRelease(row)!;
  const later = { build: 9, until: 1000 + LATER };
  assert.ok(isPutOff(r, later, 1000));
  assert.ok(!isPutOff(r, later, 1000 + LATER));
  assert.ok(!isPutOff({ ...r, build: 10 }, later, 1000));
  assert.ok(!isPutOff(r, null, 1000));
});
test('anyone can read the newest version, and no phone can change it', { skip: haveServer ? false : 'no local Supabase configured' }, async () => {
  const sb = client();
  assert.equal((await sb.from('app_releases').select('build, url, note').eq('platform', 'ios').maybeSingle()).error, null);
  assert.ok((await sb.from('app_releases').insert({ platform: 'ios', build: 99, url })).error);
  await sb.auth.signInAnonymously();
  assert.ok((await sb.from('app_releases').insert({ platform: 'ios', build: 99, url })).error, 'signed in, too');
});
