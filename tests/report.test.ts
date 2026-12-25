// A report holds only what the person was shown, and survives the trip into an email.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { CONTACT, mailto, reportText } from '../src/lib/core/report.ts';

test('what they wrote is left out unless it is included', () => {
  const r = { reason: 'Something else', user: 'u-1', group: 'g-1' };
  assert.equal(reportText(r), 'What is wrong: Something else\n\nAccount number: u-1\n\nGroup number: g-1');
  assert.match(reportText({ ...r, words: ' Bad words ', more: 'Twice today' }), /What they wrote:\nBad words\n\nMore about it:\nTwice today/);
  assert.ok(reportText({ ...r, words: 'x'.repeat(5000) }).length < 1200, 'short enough for an email link');
});

test('the email keeps its words, whatever is in them', () => {
  const body = 'Fire & “smoke”? 100% #1\nSecond line';
  const url = new URL(mailto('Resilient Networks: report', body));
  assert.equal(url.pathname, CONTACT);
  assert.equal(url.searchParams.get('body'), body.replace('\n', '\r\n'));
  assert.equal(url.searchParams.get('subject'), 'Resilient Networks: report');
});
