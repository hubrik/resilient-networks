// The assistant's safety rules, which must hold whatever a model says.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { DOCS } from '../src/content/guides.ts';
import { searchGuides } from '../src/lib/assistant.ts';
import { checked, firstAid } from '../supabase/functions/ask/rules.ts';

const say = (o: object) => JSON.stringify({ answered: true, text: 'Take water.', sources: [1], danger: false, ...o });

test('danger and orders get a fixed answer, before anything is sent', () => {
  for (const q of ["My dad is not breathing", "I can’t breathe", 'someone is trapped in the car', 'our house is on fire']) assert.match(firstAid(q)!.text, /^Call 911 now/, q);
  assert.match(firstAid('I want to die')!.text, /9-8-8/);
  assert.match(firstAid('I smell gas in the kitchen')!.text, /leave the building now/);
  for (const q of ['Is there an evacuation order for my area?', 'Should I evacuate right now?', 'Are there any alerts today?']) assert.match(firstAid(q)!.text, /Only officials/, q);
});
test('ordinary questions are not swallowed by the fixed answers', () => {
  for (const q of ['What goes in my kit?', 'What is the difference between an evacuation alert and an order?', 'How do I claim insurance for smoke damage?', 'How much gas should be in the tank?', 'How do I protect my house from embers?'])
    assert.equal(firstAid(q), null, q);
});
test('an answer is shown only if it names a real guide and claims nothing about orders', () => {
  assert.deepEqual(checked(say({}), DOCS), { text: 'Take water.', source: DOCS[0].src });
  for (const bad of ['not json', 'null', say({ answered: false }), say({ sources: [] }), say({ sources: [0, 9999, '1'] }), say({ text: '' }), say({ text: 'x'.repeat(1501) }),
    say({ text: 'There is currently no evacuation order.' }), say({ text: 'You are under an evacuation alert.' }), say({ text: 'It is safe to return home.' })])
    assert.equal(checked(bad, DOCS), null, bad.slice(0, 80));
  assert.match(checked(say({ danger: true }), DOCS)!.text, /^If anyone is in danger, call 911 now/);
  assert.match(checked(say({ danger: true, answered: false, text: '' }), DOCS)!.text, /call 911 now/, 'danger is said even with no answer');
});
test('the server has the same guides as the app (npm run assistant-guides)', () => {
  assert.deepEqual(JSON.parse(readFileSync(new URL('../supabase/functions/ask/guides.json', import.meta.url), 'utf8')), DOCS);
});

test('a search never answers first aid with a loose step, and sends people to the screens', () => {
  for (const q of ['how do I use a tourniquet', 'heat stroke', 'he is not breathing', 'my friend is bleeding badly', 'there is a bear outside', 'my wife is having a baby'])
    assert.match(searchGuides(q).text, /press the red Emergency button/, q);
  assert.match(searchGuides('water in the basement, flood').text, /moving water/);
  assert.ok(firstAid('someone is choking'));
});
test('a search finds the right screen for other emergencies', () => {
  for (const [q, src] of [['frozen pipe', 'Thaw it slowly'], ['do I need to boil water', 'Make water safe'], ['is my food safe after an outage', 'Check your food'], ['tsunami', 'Go to high ground now'], ['is this a scam', 'Stop it from spreading'], ['my insulin is warm', 'Get the medicine you need']])
    assert.ok(searchGuides(q).source.includes(src), q);
  assert.doesNotMatch(searchGuides('how do I shut off the gas').text, /main water valve/);
});
