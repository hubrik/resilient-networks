// What a group keeps together: skills, needs and offers, a shared pantry,
// and matching people who want a buddy.
import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Text, View } from 'react-native';
import { Adder } from '../components/Adder';
import { Entry, useBoard } from '../components/Board';
import { DateField } from '../components/DateField';
import { Links } from '../components/List';
import { LockGate } from '../components/LockGate';
import { Confirm, Page } from '../components/Page';
import { RepairFlag, useRepairFilter } from '../components/Repair';
import { when } from '../lib/when';
import { Button, Card, Chip, Field, H, P } from '../components/ui';
import { getGroup, getItems, useQuery, type Item } from '../db';
import { useTheme } from '../lib/theme';
import { named } from '../lib/core/kind.ts';

const PARTS = {
  skill: { title: 'Skills and tools', kinds: ['skill'], icon: 'build-outline', empty: 'What your neighbours can already do' },
  need: { title: 'Needs and offers', kinds: ['need', 'offer'], icon: 'hand-left-outline', empty: 'Ask for something, or offer it' },
  pantry: { title: 'Pantry', kinds: ['pantry'], icon: 'basket-outline', empty: 'Shared food and supplies' },
  buddy: { title: 'Buddies', kinds: ['buddy', 'match'], icon: 'people-outline', empty: 'Two people who check on each other' },
  lesson: { title: 'What we learned', kinds: ['lesson'], icon: 'bulb-outline', empty: 'After a practice or a real event' },
} as const;
type Part = keyof typeof PARTS;
const KEYS = Object.keys(PARTS) as Part[];

/** `tab` opens one of them; without it, the page lists them all. */
export default function Board() {
  const { group: id, tab } = useLocalSearchParams<{ group: string; tab?: string }>();
  const { group } = useQuery((d) => getGroup(d, id), { group: null, members: [] }, id);
  const items = useQuery((d) => getItems(d, id), [], id);
  const part = KEYS.find((k) => k === tab);
  if (!group) return <Page title="Group"><P>This group is not on this phone.</P></Page>;
  return (
    <Page title={part ? PARTS[part].title : 'Skills and supplies'} sub={named(group)}>
      <LockGate>
        {part ? <List id={id} tab={part} organizer={group.role === 'organizer'} /> : (
          <Links rows={KEYS.map((k) => {
            const { title, icon, kinds, empty } = PARTS[k];
            const n = items.filter((i) => (kinds as readonly string[]).includes(i.kind)).length;
            return { href: `/board?group=${id}&tab=${k}`, title, icon, detail: n ? `${n} so far` : empty };
          })} />
        )}
      </LockGate>
    </Page>
  );
}

function List({ id, tab, organizer }: { id: string; tab: Part; organizer: boolean }) {
  const t = useTheme();
  const { engine, uid, of, nameOf, replies, people, reply, remove } = useBoard(id, organizer);
  const [now] = useState(Date.now);
  const { shown, filter } = useRepairFilter(tab === 'skill' || tab === 'pantry' ? of(tab) : []);
  if (!engine) return null;

  if (tab === 'skill') return (
    <>
      <P>What your group can already do. Everyone in the group sees this.</P>
      <Add title="Add what I can do" main label="I can help with" detail="Details (optional)" ideas={['First aid', 'Generator', 'Chainsaw', 'Truck or trailer', 'Spare room', 'Radio licence']} onAdd={(d) => engine.saveItem(id, 'skill', d)} />
      {filter}
      {shown.map((i) => <Entry key={i.id} i={i} by={nameOf(i.owner)}><RepairFlag i={i} uid={uid} />{remove(i)}</Entry>)}
    </>
  );
  if (tab === 'need') return (
    <>
      <P>Ask for something or offer it. Everyone in the group sees this. In danger, call 911: this can be slow.</P>
      <Add title="Ask for something" main label="I need" detail="When, where, how much (optional)" onAdd={(d) => engine.saveItem(id, 'need', d)} button="Ask" />
      <Add title="Offer something" label="I can offer" detail="When, where, how much (optional)" onAdd={(d) => engine.saveItem(id, 'offer', d)} button="Offer" />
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
      <Add title="Add to the pantry" main label="What is it?" detail="How much, and where it is" date="Use by (optional)" ideas={['Water', 'Rice', 'Canned food', 'Batteries', 'Fuel']} onAdd={(d) => engine.saveItem(id, 'pantry', d)} />
      {filter}
      {[...shown].sort((a, b) => (a.data.expires ?? Infinity) - (b.data.expires ?? Infinity)).map((i) => <PantryRow key={i.id} i={i} now={now} onSave={(detail) => engine.saveItem(id, 'pantry', { ...i.data, detail }, i.id)} onUsed={() => engine.removeItem(i.id)} />)}
    </>
  );
  if (tab === 'lesson') return (
    <>
      <P>After a practice or a real event, what each person would keep and change.</P>
      <Button label="Add what I learned" color={t.fire} onPress={() => router.push(`/lessons?group=${id}`)} />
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
        : <Add title="Ask for a buddy" main label="I would like a buddy because" detail="Anything they should know (optional)" ideas={['I live alone', 'I am new here', 'I can check on someone']} button="Ask" onAdd={(d) => engine.saveItem(id, 'buddy', d)} />}
      {matches.map((m) => (
        <Card key={m.id}><P>{nameOf(String(m.data.a))} and {nameOf(String(m.data.b))} are buddies.</P>{organizer && <Confirm label="End this match" sure="Both people will see that it ended." onConfirm={() => engine.removeItem(m.id)} />}</Card>
      ))}
      {organizer && <Match asks={asks.map((i) => ({ user: i.owner || uid, name: nameOf(i.owner), why: i.data.what }))} onMatch={(a, b) => engine.saveItem(id, 'match', { what: 'Buddies', a, b })} />}
      {!organizer && asks.filter((i) => i.owner).map((i) => <Entry key={i.id} i={i} by={nameOf(i.owner)} />)}
    </>
  );
}

type AddProps = { label: string; detail: string; date?: string; ideas?: string[]; button?: string; onAdd: (d: Record<string, unknown>) => void };

/** `main` is the one orange button on the page. */
function Add({ title, main, onAdd, ...rest }: AddProps & { title: string; main?: boolean }) {
  const t = useTheme();
  return <Adder label={title} color={main ? t.fire : undefined} ghost={!main}>{(close) => <AddForm {...rest} onAdd={(d) => { onAdd(d); close(); }} />}</Adder>;
}

function AddForm({ label, detail, date, ideas = [], button = 'Add', onAdd }: AddProps) {
  const [now] = useState(Date.now);
  const [what, setWhat] = useState('');
  const [more, setMore] = useState('');
  const [expires, setExpires] = useState<number | null>(null);
  const [note, setNote] = useState('');
  return (
    <>
      <Field label={label} value={what} onChangeText={setWhat} maxLength={100} />
      {ideas.length > 0 && <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>{ideas.map((i) => <Chip key={i} label={i} on={what === i} onPress={() => setWhat(i)} />)}</View>}
      <Field label={detail} value={more} onChangeText={setMore} maxLength={300} />
      {!!date && <DateField label={date} value={expires} onChange={setExpires} start={now} optional />}
      <Button label={button} onPress={() => {
        if (!what.trim()) return setNote('Write what it is first.');
        onAdd({ what: what.trim(), detail: more.trim(), ...(date ? { expires } : {}) });
      }} />
      {!!note && <P>{note}</P>}
    </>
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
      <RepairFlag i={i} />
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
