// Everything that needs repair, at home and in every group, to tick off.
import { router, type Href } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { useState } from 'react';
import { Adder } from '../components/Adder';
import { LockGate } from '../components/LockGate';
import { Page } from '../components/Page';
import { useRepair } from '../components/Repair';
import { TaskLink, Tick } from '../components/Task';
import { Button, Card, Field, H, P } from '../components/ui';
import { getItem, getRepairs, useQuery, type RepairItem } from '../db';
import { canRepair, flag } from '../lib/core/repairs.ts';
import { useEngine } from '../lib/sync';
import { useTheme } from '../lib/theme';

const LISTS: Record<string, { name: string; href: (group: string) => Href }> = {
  home: { name: 'Home inventory', href: () => '/keep?kind=home' },
  kit: { name: 'Kit dates', href: () => '/keep?kind=kit' },
  skill: { name: 'Skills and tools', href: (g) => `/board?group=${g}&tab=skill` },
  pantry: { name: 'Pantry', href: (g) => `/board?group=${g}&tab=pantry` },
};

export default function Repairs() {
  return <Page title="Repairs"><LockGate><Body /></LockGate></Page>;
}

function Body() {
  const db = useSQLiteContext();
  const t = useTheme();
  const engine = useEngine();
  const { needs, fixed } = useRepair();
  const { list, uid } = useQuery(getRepairs, { list: [], uid: '' });
  // What was ticked just now stays in view, so that a tick by mistake can be taken back.
  const [ticked, setTicked] = useState<RepairItem[]>([]);
  const done = ticked.filter((x) => !list.some((i) => i.id === x.id));
  const groups = [...new Map([...list, ...done].map((i) => [i.group_id, i.group])).entries()].sort(([a], [b]) => Number(!!a) - Number(!!b));

  const tick = async (i: RepairItem) => {
    setTicked((old) => [...old.filter((x) => x.id !== i.id), i]);
    // Something in no list was only here to be repaired.
    await (i.kind === 'repair' ? engine?.removeItem(i.id) : fixed(i));
  };
  const untick = async (i: RepairItem) => {
    // Someone may have changed or removed it in the meantime.
    const now = await getItem(db, i.id);
    if (now) await needs(now, i.repair.why, i.repair.at);
    else if (i.kind === 'repair') await engine?.saveItem('', 'repair', i.data, i.id);
    setTicked((old) => old.filter((x) => x.id !== i.id));
  };
  const row = (i: RepairItem, n: number, isDone: boolean) => {
    const from = LISTS[i.kind];
    const mine = canRepair(i, uid);
    const detail = [i.repair.why, !mine && `Only ${i.by || 'the owner'} can tick this`].filter(Boolean).join('. ');
    return (
      <Card key={i.id} style={{ gap: 6 }}>
        <Tick n={n} label={i.data.what} checked={isDone} disabled={!mine} spoken={[i.data.what, detail].filter(Boolean).join('. ')} onToggle={() => void (isDone ? untick(i) : tick(i))}>
          {!!detail && <P mute size={14}>{detail}</P>}
        </Tick>
        {from && <TaskLink label={from.name} spoken={`Open ${from.name}`} onPress={() => router.push(from.href(i.group_id))} />}
      </Card>
    );
  };
  return (
    <>
      <P>Tick something when it works again.</P>
      <Adder label="Add a repair" color={t.fire}>{(close) => <NewRepair onAdd={(what, why) => { void engine?.saveItem('', 'repair', flag({ what }, why, Date.now())); close(); }} />}</Adder>
      {!groups.length && <P mute>Nothing needs repair. You can also tap “Needs repair” on anything in your home inventory or kit, on your own tools in a group, or in a group’s pantry.</P>}
      {groups.map(([id, name]) => [
        <H key={`title-${id}`} size={17}>{name || 'Only on this phone'}</H>,
        ...list.filter((i) => i.group_id === id).map((i, at) => row(i, at + 1, false)),
        ...done.filter((i) => i.group_id === id).map((i, at) => row(i, at + 1, true)),
      ])}
    </>
  );
}

function NewRepair({ onAdd }: { onAdd: (what: string, why: string) => void }) {
  const [what, setWhat] = useState('');
  const [why, setWhy] = useState('');
  const [note, setNote] = useState('');
  return (
    <>
      <Field label="What needs repair?" value={what} onChangeText={setWhat} maxLength={80} placeholder="e.g. Smoke alarm in the hall" />
      <Field wrap label="What is wrong? (optional)" value={why} onChangeText={setWhy} maxLength={200} />
      <P mute size={14}>This stays on your phone.</P>
      <Button label="Add" onPress={() => (what.trim() ? onAdd(what.trim(), why) : setNote('Write what it is first.'))} />
      {!!note && <P>{note}</P>}
    </>
  );
}
