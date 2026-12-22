// What a group keeps together: skills, needs and offers, a shared pantry,
// and matching people who want a buddy.
import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { ScrollView, Text, View } from 'react-native';
import { Entry, useBoard } from '../components/Board';
import { LockGate } from '../components/LockGate';
import { Confirm, Page } from '../components/Page';
import { when } from '../components/PersonRow';
import { Button, Card, Chip, Field, H, P } from '../components/ui';
import { getGroup, useQuery, type Item } from '../db';
import { readDate } from '../lib/core/plan.ts';
import { useTheme } from '../lib/theme';

const TABS = [['skill', 'Skills and tools'], ['need', 'Needs and offers'], ['pantry', 'Pantry'], ['buddy', 'Buddies'], ['lesson', 'What we learned']] as const;
type Tab = (typeof TABS)[number][0];

export default function Board() {
  const { group: id, tab } = useLocalSearchParams<{ group: string; tab?: string }>();
  const { group } = useQuery((d) => getGroup(d, id), { group: null, members: [] }, id);
  const [on, setOn] = useState<Tab>(TABS.find(([k]) => k === tab)?.[0] ?? 'skill');
  if (!group) return <Page title="Group"><P>This group is not on this phone.</P></Page>;
  return (
    <Page title="Skills and supplies" sub={group.name}>
      <LockGate>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}>
          {TABS.map(([k, label]) => <Chip key={k} label={label} on={on === k} onPress={() => setOn(k)} />)}
        </ScrollView>
        <List key={on} id={id} tab={on} organizer={group.role === 'organizer'} />
      </LockGate>
    </Page>
  );
}

function List({ id, tab, organizer }: { id: string; tab: Tab; organizer: boolean }) {
  const t = useTheme();
  const { engine, uid, of, nameOf, replies, people, reply, remove } = useBoard(id, organizer);
  const [now] = useState(Date.now);
  if (!engine) return null;

  if (tab === 'skill') return (
    <>
      <P>What your group can already do. Everyone in the group sees this.</P>
      <Add label="I can help with" detail="Details (optional)" ideas={['First aid', 'Generator', 'Chainsaw', 'Truck or trailer', 'Spare room', 'Radio licence']} onAdd={(d) => engine.saveItem(id, 'skill', d)} />
      {of('skill').map((i) => <Entry key={i.id} i={i} by={nameOf(i.owner)}>{remove(i)}</Entry>)}
    </>
  );
  if (tab === 'need') return (
    <>
      <P>Ask for something or offer it. Everyone in the group sees this. In danger, call 911: this can be slow.</P>
      <Add label="I need" detail="When, where, how much (optional)" onAdd={(d) => engine.saveItem(id, 'need', d)} button="Ask" />
      <Add label="I can offer" detail="When, where, how much (optional)" onAdd={(d) => engine.saveItem(id, 'offer', d)} button="Offer" />
      {of('need', 'offer').map((i) => (
        <Entry key={i.id} i={i} by={`${nameOf(i.owner)} ${i.kind === 'need' ? (i.owner ? 'needs this' : 'need this') : (i.owner ? 'offers this' : 'offer this')}`} color={i.kind === 'need' ? t.redText : t.safeText}>
          {replies(i).length > 0 && <P>{i.kind === 'need' ? 'Can help' : 'Would like it'}: {people(i)}</P>}
          {!!i.owner && reply(i, i.kind === 'need' ? 'I can help' : 'I would like this')}
          {remove(i)}
        </Entry>
      ))}
    </>
  );
  if (tab === 'pantry') return (
    <>
      <P>Shared food and supplies. Anyone in the group can add to it or change it.</P>
      <Add label="What is it?" detail="How much, and where it is" date="Use by (year-month-day, optional)" ideas={['Water', 'Rice', 'Canned food', 'Batteries', 'Fuel']} onAdd={(d) => engine.saveItem(id, 'pantry', d)} />
      {of('pantry').sort((a, b) => (a.data.expires ?? Infinity) - (b.data.expires ?? Infinity)).map((i) => <PantryRow key={i.id} i={i} now={now} onSave={(detail) => engine.saveItem(id, 'pantry', { ...i.data, detail }, i.id)} onUsed={() => engine.removeItem(i.id)} />)}
    </>
  );
  if (tab === 'lesson') return (
    <>
      <P>After a practice or a real event, what each person would keep and change.</P>
      <Button label="Add what I learned" onPress={() => router.push(`/lessons?group=${id}`)} />
      {of('lesson').map((i) => (
        <Entry key={i.id} i={i} by={`${nameOf(i.owner)}, ${when(i.at)}`}>
          {!!i.data.good && <P>Went well: {i.data.good}</P>}
          {!!i.data.hard && <P>Was hard: {i.data.hard}</P>}
          {!!i.data.change && <P>Will change: {i.data.change}</P>}
          {remove(i)}
        </Entry>
      ))}
    </>
  );
  const asks = of('buddy');
  const mine = asks.find((i) => !i.owner);
  const matches = of('match');
  return (
    <>
      <P>A buddy checks on you, and you may check on them. An organizer matches people who ask. Everyone in the group can see who asked.</P>
      {mine ? <Card><P>You asked for a buddy.</P>{remove(mine)}</Card>
        : <Add label="I would like a buddy because" detail="Anything they should know (optional)" ideas={['I live alone', 'I am new here', 'I can check on someone']} button="Ask for a buddy" onAdd={(d) => engine.saveItem(id, 'buddy', d)} />}
      {matches.map((m) => (
        <Card key={m.id}><P>{nameOf(String(m.data.a))} and {nameOf(String(m.data.b))} are buddies.</P>{organizer && <Confirm label="End this match" sure="Both people will see that it ended." onConfirm={() => engine.removeItem(m.id)} />}</Card>
      ))}
      {organizer && <Match asks={asks.map((i) => ({ user: i.owner || uid, name: nameOf(i.owner), why: i.data.what }))} onMatch={(a, b) => engine.saveItem(id, 'match', { what: 'Buddies', a, b })} />}
      {!organizer && asks.filter((i) => i.owner).map((i) => <Entry key={i.id} i={i} by={nameOf(i.owner)} />)}
    </>
  );
}

function Add({ label, detail, date, ideas = [], button = 'Add', onAdd }: {
  label: string; detail: string; date?: string; ideas?: string[]; button?: string; onAdd: (d: Record<string, unknown>) => void;
}) {
  const [what, setWhat] = useState('');
  const [more, setMore] = useState('');
  const [by, setBy] = useState('');
  const [note, setNote] = useState('');
  return (
    <Card style={{ gap: 10 }}>
      <Field label={label} value={what} onChangeText={setWhat} maxLength={100} />
      {ideas.length > 0 && <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>{ideas.map((i) => <Chip key={i} label={i} on={what === i} onPress={() => setWhat(i)} />)}</View>}
      <Field label={detail} value={more} onChangeText={setMore} maxLength={300} />
      {!!date && <Field label={date} value={by} onChangeText={setBy} placeholder="2027-03-15" keyboardType="numbers-and-punctuation" maxLength={10} />}
      <Button label={button} onPress={() => {
        const expires = by.trim() ? readDate(by) : null;
        if (!what.trim()) return setNote('Write what it is first.');
        if (by.trim() && !expires) return setNote('Write the date like 2027-03-15.');
        onAdd({ what: what.trim(), detail: more.trim(), ...(date ? { expires } : {}) });
        setWhat('');
        setMore('');
        setBy('');
        setNote('');
      }} />
      {!!note && <P>{note}</P>}
    </Card>
  );
}

function PantryRow({ i, now, onSave, onUsed }: { i: Item; now: number; onSave: (d: string) => void; onUsed: () => void }) {
  const t = useTheme();
  const [edit, setEdit] = useState<string | null>(null);
  const e = i.data.expires;
  return (
    <Card>
      <Text style={{ fontWeight: '700', fontSize: 17, color: t.ink }}>{i.data.what}</Text>
      {!!e && <Text style={{ fontWeight: '700', color: e < now ? t.redText : e < now + 30 * 86400_000 ? t.fireText : t.mute }}>{e < now ? 'Past its date' : 'Use by'} {new Date(e).toLocaleDateString()}</Text>}
      {edit === null ? !!i.data.detail && <P>{i.data.detail}</P> : <Field label="How much, and where it is" value={edit} onChangeText={setEdit} maxLength={300} />}
      <View style={{ flexDirection: 'row', gap: 8 }}>
        <Button ghost label={edit === null ? 'Change' : 'Save'} style={{ flex: 1 }} onPress={() => {
          if (edit === null) return setEdit(String(i.data.detail ?? ''));
          onSave(edit.trim());
          setEdit(null);
        }} />
        <Button ghost label="Used up" style={{ flex: 1 }} onPress={onUsed} />
      </View>
    </Card>
  );
}

function Match({ asks, onMatch }: { asks: { user: string; name: string; why: string }[]; onMatch: (a: string, b: string) => void }) {
  const [picked, setPicked] = useState<string[]>([]);
  if (asks.length < 2) return <P mute size={14}>When two or more people have asked, you can match them here.</P>;
  return (
    <Card style={{ gap: 10 }}>
      <H size={17}>Match two people</H>
      <P mute size={14}>Talk to both of them first.</P>
      {asks.map((a) => <Chip key={a.user} label={`${a.name}: ${a.why}`} on={picked.includes(a.user)} onPress={() => setPicked((p) => (p.includes(a.user) ? p.filter((x) => x !== a.user) : [...p, a.user].slice(-2)))} />)}
      <Button label="Make them buddies" onPress={() => {
        if (picked.length !== 2) return;
        onMatch(picked[0], picked[1]);
        setPicked([]);
      }} />
    </Card>
  );
}
