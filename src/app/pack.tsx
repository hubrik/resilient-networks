// The group's plan on paper, for the fridge and for people without a phone. Made on the phone; nothing is uploaded.
import { useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { typeName } from '../components/PlaceInfo';
import { LockGate } from '../components/LockGate';
import { longDay } from '../components/Meeting';
import { Page, Toggle } from '../components/Page';
import { Button, P } from '../components/ui';
import { getItems, getPeople, useQuery } from '../db';
import { meetingOf } from '../lib/core/meetings.ts';
import { checkInTree } from '../lib/core/plan.ts';
import { PURPOSE_KEY, filled, fitting, purposeOf } from '../lib/core/setup.ts';
import { printPack } from '../lib/print';
import { useRoster } from '../lib/roster';
import { useWork } from '../lib/todo';

export default function PackPage() {
  const { group = '' } = useLocalSearchParams<{ group?: string }>();
  return <Page title="Print the plan"><LockGate><Body id={group} /></LockGate></Page>;
}

function Body({ id }: { id: string }) {
  const { group, live, active, hidden } = useRoster(id);
  const w = useWork(id);
  const items = useQuery((d) => getItems(d, id), [], id);
  const mine = useQuery(getPeople, []);
  const [phones, setPhones] = useState(false);
  const [note, setNote] = useState('');
  if (!group) return <P>This group is not on this phone.</P>;
  // On paper there is no “You”, so everyone goes by name.
  const name = (u?: string) => (u === undefined ? '' : active.find((m) => m.user_id === (u || live.uid))?.name || 'A member');
  const tree = active.map((m) => ({ id: m.user_id, organizer: m.role === 'organizer' }));
  const numbers = new Map(mine.filter((p) => p.remote_user && p.phone).map((p) => [p.remote_user!, p.phone!]));
  const matched = numbers.size ? active.filter((m) => !m.me && numbers.has(m.user_id)).length : 0;
  const next = items.filter((i) => i.kind === 'meeting').map(meetingOf).filter((m) => (m.at ?? 0) > w.now).sort((a, b) => a.at! - b.at!)[0];
  const make = () => printPack({
    group: group.name, purpose: purposeOf(group, w.work.rows), day: new Date(w.now).toLocaleDateString(undefined, { year: 'numeric', month: 'long', day: 'numeric' }),
    contacts: hidden ? [] : [
      ...active.map((m) => ({ name: m.name || 'A member', phone: phones ? numbers.get(m.user_id) ?? '' : '', note: m.role === 'organizer' ? 'Organizer' : '' })),
      ...live.paper.map((p) => ({ name: p.name, phone: p.phone, note: [p.buddy && `Buddy: ${p.buddy}`, 'no smartphone'].filter(Boolean).join(', ') })),
    ],
    checks: hidden ? [] : active.map((m) => ({ m, down: checkInTree(tree, m.user_id).down })).filter((x) => x.down.length).map((x) => `${name(x.m.user_id)} checks on ${x.down.map(name).join(' and ')}`),
    buddies: items.filter((i) => i.kind === 'match').map((i) => `${name(String(i.data.a))} and ${name(String(i.data.b))}`),
    places: items.filter((i) => i.kind === 'place').map((i) => ({ what: i.data.what, type: typeName(i.data.type), detail: i.data.detail ?? '' })),
    jobs: w.todos.filter((x) => !x.done && (x.who || x.offers.length)).map((x) => ({ what: x.title, who: (x.who ? [x.who] : x.offers).map(name).join(', ') })),
    // What people wrote in setup, such as who carries messages and where supplies are kept. What the group is for is at the top.
    notes: (w.setup?.steps ?? []).flatMap((s) => fitting(s, w.work.rows).filter((t) => `${s.id}.${t.key}` !== PURPOSE_KEY).map((t) => ({ t, v: w.work.rows[`${s.id}.${t.key}`]?.v as unknown })))
      .filter(({ t, v }) => t.type !== 'check' && filled(v)).map(({ t, v }) => ({ label: t.label, text: Array.isArray(v) ? v.join(', ') : String(v) })),
    next: next ? `${next.title}, ${longDay(next.at!)}${next.where ? `, ${next.where}` : ''}` : '',
  }).catch(() => setNote('Printing did not work on this phone.'));
  return (
    <>
      <P>One or two pages with your places, who checks on whom, jobs, what you decided in setup, and everyone&apos;s name. Good for the fridge, and for people without a phone.</P>
      {matched > 0 && !hidden && <Toggle label="Add phone numbers from my contacts" hint={`You have a number for ${matched} of the members. Ask before you hand their number to others.`} value={phones} onChange={setPhones} />}
      <P mute size={14}>Lines are left empty for what the app does not know, so you can write it in.</P>
      <Button label="Print, or save as a PDF" onPress={() => void make()} />
      {!!note && <P>{note}</P>}
    </>
  );
}
