// What organizers tell the group, and when it meets.
import { useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';
import { Adder } from '../components/Adder';
import { Entry, useBoard } from '../components/Board';
import { DateField } from '../components/DateField';
import { LockGate } from '../components/LockGate';
import { Notices } from '../components/Notices';
import { Page } from '../components/Page';
import { when } from '../lib/when';
import { Button, Chip, Field, H, P } from '../components/ui';
import type { SetupStep } from '../content/setup';
import { getGroup, useQuery } from '../db';
import { dayAt } from '../lib/core/plan.ts';
import { useWork } from '../lib/todo';

export default function News() {
  const { group: id = '' } = useLocalSearchParams<{ group?: string }>();
  const { group } = useQuery((d) => getGroup(d, id), { group: null, members: [] }, id);
  const { setup } = useWork(id);
  if (!group) return <Page title="News"><P>This group is not on this phone.</P></Page>;
  const organizer = group.role === 'organizer';
  return (
    <Page title={group.broadcast ? 'News' : 'News and meetings'} sub={group.name}>
      <LockGate>
        {!group.broadcast && <H size={17}>News</H>}
        <Notices group={id} organizer={organizer} />
        {!group.broadcast && <Meetings id={id} organizer={organizer} steps={setup?.steps ?? []} />}
      </LockGate>
    </Page>
  );
}

function Meetings({ id, organizer, steps }: { id: string; organizer: boolean; steps: SetupStep[] }) {
  const { engine, of, replies, people, reply, remove } = useBoard(id, organizer);
  const [now] = useState(Date.now);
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
      {organizer && <Adder label="Plan a meeting" ghost>{(close) => <NewMeeting steps={steps} onAdd={(d) => { void engine.saveItem(id, 'meeting', d); close(); }} />}</Adder>}
    </>
  );
}

function NewMeeting({ steps, onAdd }: { steps: SetupStep[]; onAdd: (d: Record<string, unknown>) => void }) {
  const [what, setWhat] = useState('');
  const [now] = useState(Date.now);
  const [day, setDay] = useState<number | null>(null);
  const [time, setTime] = useState<number | null>(() => new Date(now).setHours(19, 0, 0, 0));
  const [where, setWhere] = useState('');
  const [agenda, setAgenda] = useState('');
  const [note, setNote] = useState('');
  return (
    <>
      {steps.length > 0 && <P mute size={14}>Start from one of your group's steps, or write your own.</P>}
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
        {steps.map((s) => (
          <Chip key={s.id} label={s.title} on={what === s.title} onPress={() => {
            setWhat(s.title);
            setAgenda(s.tasks.filter((x) => !x.only).map((x, n) => `${n + 1}. ${x.label}`).join('\n'));
          }} />
        ))}
      </View>
      <Field label="What" value={what} onChangeText={setWhat} maxLength={100} />
      <DateField label="Day" value={day} onChange={setDay} start={now + 86400_000} min={now} />
      <DateField label="Time" mode="time" value={time} onChange={setTime} start={now} />
      <Field label="Where" value={where} onChangeText={setWhere} maxLength={200} />
      <Field label="Agenda" value={agenda} onChangeText={setAgenda} multiline maxLength={1200} />
      <Button label="Add meeting" onPress={() => {
        if (!what.trim()) return setNote('Write what it is first.');
        if (!day || !time) return setNote('Choose a day and a time.');
        const at = dayAt(day, time);
        if (at <= Date.now()) return setNote('That time has passed. Choose a later one.');
        onAdd({ what: what.trim(), when: at, detail: where.trim(), agenda: agenda.trim() });
      }} />
      {!!note && <P>{note}</P>}
    </>
  );
}
