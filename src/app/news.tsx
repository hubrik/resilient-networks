// What organizers tell the group, and when it meets.
import { useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';
import { Entry, useBoard } from '../components/Board';
import { LockGate } from '../components/LockGate';
import { Notices } from '../components/Notices';
import { Page } from '../components/Page';
import { when } from '../components/PersonRow';
import { Button, Card, Chip, Field, H, P } from '../components/ui';
import { ORGANIZE } from '../content/organize';
import { getGroup, useQuery } from '../db';
import { readDate } from '../lib/core/plan.ts';

export default function News() {
  const { group: id = '' } = useLocalSearchParams<{ group?: string }>();
  const { group } = useQuery((d) => getGroup(d, id), { group: null, members: [] }, id);
  if (!group) return <Page title="News"><P>This group is not on this phone.</P></Page>;
  const organizer = group.role === 'organizer';
  return (
    <Page title={group.broadcast ? 'News' : 'News and meetings'} sub={group.name}>
      <LockGate>
        {!group.broadcast && <H size={17}>News</H>}
        <Notices group={id} organizer={organizer} />
        {!group.broadcast && <Meetings id={id} organizer={organizer} />}
      </LockGate>
    </Page>
  );
}

function Meetings({ id, organizer }: { id: string; organizer: boolean }) {
  const { engine, of, replies, people, reply, remove } = useBoard(id, organizer);
  const [now] = useState(Date.now);
  const [adding, setAdding] = useState(false);
  if (!engine) return null;
  const at = (i: { data: { when?: number } }) => i.data.when ?? 0;
  const all = of('meeting');
  // The next one first, then the ones that have been.
  const list = [...all.filter((i) => at(i) > now).sort((a, b) => at(a) - at(b)), ...all.filter((i) => at(i) <= now).sort((a, b) => at(b) - at(a))];
  return (
    <>
      <H size={17}>Meetings</H>
      {list.length === 0 && <P mute>No meetings planned.{organizer ? '' : ' Organizers add them here.'}</P>}
      {list.map((i) => (
        <Entry key={i.id} i={i} by={`${when(at(i))}${at(i) <= now ? ' (past)' : ''}`}>
          {!!i.data.agenda && <P size={15}>{i.data.agenda}</P>}
          {replies(i).length > 0 && <P>Coming: {people(i)}</P>}
          {at(i) > now && reply(i, "I'll be there")}
          {organizer && remove(i)}
        </Entry>
      ))}
      {organizer && (adding
        ? <NewMeeting onCancel={() => setAdding(false)} onAdd={(d) => { void engine.saveItem(id, 'meeting', d); setAdding(false); }} />
        : <Button label="Plan a meeting" ghost onPress={() => setAdding(true)} />)}
    </>
  );
}

function NewMeeting({ onAdd, onCancel }: { onAdd: (d: Record<string, unknown>) => void; onCancel: () => void }) {
  const [what, setWhat] = useState('');
  const [day, setDay] = useState('');
  const [time, setTime] = useState('19:00');
  const [where, setWhere] = useState('');
  const [agenda, setAgenda] = useState('');
  const [note, setNote] = useState('');
  return (
    <Card style={{ gap: 10 }}>
      <H size={17}>Plan a meeting</H>
      <P mute size={14}>Start from a step in the neighbourhood project, or write your own.</P>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
        {ORGANIZE.map((s) => (
          <Chip key={s.id} label={s.title} on={what === s.title} onPress={() => {
            setWhat(s.title);
            setAgenda(s.tasks === 'kit' ? '' : s.tasks.map((x, n) => `${n + 1}. ${x.label}`).join('\n'));
          }} />
        ))}
      </View>
      <Field label="What" value={what} onChangeText={setWhat} maxLength={100} />
      <Field label="Day (year-month-day)" value={day} onChangeText={setDay} placeholder="2027-01-15" keyboardType="numbers-and-punctuation" maxLength={10} />
      <Field label="Time (24 hour)" value={time} onChangeText={setTime} placeholder="19:00" keyboardType="numbers-and-punctuation" maxLength={5} />
      <Field label="Where" value={where} onChangeText={setWhere} maxLength={200} />
      <Field label="Agenda" value={agenda} onChangeText={setAgenda} multiline maxLength={1200} />
      <Button label="Add meeting" onPress={() => {
        const at = readDate(day, time);
        if (!what.trim() || !at) return setNote('Add what it is, a day like 2027-01-15 and a time like 19:00.');
        onAdd({ what: what.trim(), when: at, detail: where.trim(), agenda: agenda.trim() });
      }} />
      <Button label="Cancel" ghost onPress={onCancel} />
      {!!note && <P>{note}</P>}
    </Card>
  );
}
