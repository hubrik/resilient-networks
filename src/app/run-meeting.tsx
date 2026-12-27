// Leads an organizer through a meeting, one part at a time. Everything is kept on the phone first,
// so it works with no signal and reaches the others later.
import { router, useLocalSearchParams } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { useState } from 'react';
import { Text, View } from 'react-native';
import { Choice } from '../components/Choice';
import { DateField } from '../components/DateField';
import { LockGate } from '../components/LockGate';
import { useMeeting } from '../components/Meeting';
import { Confirm, Page } from '../components/Page';
import { Who } from '../components/TaskRow';
import { Button, Card, Field, H, P } from '../components/ui';
import { getSetting, setSetting, useQuery } from '../db';
import { meetingData, short, type MeetingData } from '../lib/core/meetings.ts';
import { useEngine } from '../lib/sync';
import { useTheme } from '../lib/theme';
import { named } from '../lib/core/kind.ts';

/** Where this phone is in the plan, so closing the app loses nothing. */
type Run = { i: number; since: number };

export default function RunMeeting() {
  const { group = '', id = '' } = useLocalSearchParams<{ group?: string; id?: string }>();
  const x = useMeeting(group, id);
  return (
    <Page title={x.m?.title ?? 'Meeting'} sub={named(x.group)}>
      <LockGate>{x.m && x.raw && x.organizer ? <Body gid={group} x={x} /> : <P>Organizers run meetings for this group.</P>}</LockGate>
    </Page>
  );
}

function Body({ gid, x }: { gid: string; x: ReturnType<typeof useMeeting> }) {
  const db = useSQLiteContext();
  const t = useTheme();
  const engine = useEngine();
  const m = x.m!;
  const run = useQuery((d) => getSetting<Run | null>(d, `run:${m.id}`, null), null, m.id);
  const [form, setForm] = useState<'decide' | 'task' | 'came' | null>(null);
  if (!engine) return null;
  const go = (i: number) => void setSetting(db, `run:${m.id}`, { i, since: Date.now() } satisfies Run);
  const part = run ? m.parts[run.i] : undefined;
  const last = !run || run.i >= m.parts.length - 1;
  const left = part?.m && run ? part.m - Math.max(0, Math.floor((x.now - run.since) / 60_000)) : null;
  const end = async () => {
    await engine.saveItem(gid, 'meeting', meetingData({ ...(x.raw!.data as unknown as MeetingData), title: m.title, detail: m.where, ended: Date.now() }) as unknown as Record<string, unknown>, m.id);
    router.back();
  };

  return (
    <>
      {!m.ended && (!run && m.parts.length > 0 ? (
        <>
          <P>{m.parts.length} parts, one at a time. Nothing here needs a signal.</P>
          <Button label="Start" onPress={() => go(0)} />
        </>
      ) : part && (
        <Card style={{ gap: 10 }}>
          <P mute size={14}>Part {run!.i + 1} of {m.parts.length}</P>
          <Text style={{ color: t.ink, fontSize: 26, fontWeight: '800' }} accessibilityRole="header">{part.t}</Text>
          {!!part.how && <P>{part.how}</P>}
          {left !== null && <P mute>{left > 1 ? `About ${left} minutes left` : left >= 0 ? 'Nearly time to move on' : 'Over the planned time. Move on when you are ready.'}</P>}
          {part.go === 'practice' && <Button label="Open Practice" ghost onPress={() => router.push(`/practice?group=${gid}`)} />}
          {part.go === 'plans' && <Button label="Open our plans" icon="map-outline" ghost onPress={() => router.push(`/plans?group=${gid}`)} />}
          {part.go === 'join' && <Button label="Show the code to join" icon="qr-code-outline" ghost onPress={() => router.push(`/invite-in-person?group=${gid}`)} />}
          {!last && <Button label={`Next: ${m.parts[run!.i + 1].t}`} onPress={() => go(run!.i + 1)} />}
          {run!.i > 0 && <Button label="Back one" ghost onPress={() => go(run!.i - 1)} />}
        </Card>
      ))}

      {form === null && (
        <View style={{ gap: 10 }}>
          <Button label="We decided…" ghost onPress={() => setForm('decide')} />
          <Button label="Someone will…" ghost onPress={() => setForm('task')} />
          <Button label={`Who came${x.count ? ` (${x.count})` : ''}`} ghost onPress={() => setForm('came')} />
          {part?.go !== 'join' && !m.ended && <Button label="Someone wants to join the group" icon="person-add-outline" ghost onPress={() => router.push(`/invite-in-person?group=${gid}`)} />}
        </View>
      )}
      {form === 'decide' && <Decide onDone={() => setForm(null)} onAdd={(what) => engine.saveItem(gid, 'minute', { to: m.id, what })} />}
      {form === 'task' && <SomeoneWill x={x} onDone={() => setForm(null)} onAdd={(d) => engine.saveItem(gid, 'task', { ...d, from: m.id })} />}
      {form === 'came' && <Came gid={gid} x={x} onDone={() => setForm(null)} />}

      {x.decisions.length > 0 && <H size={17}>We decided</H>}
      {x.decisions.map((d) => (
        <Card key={d.id}><P>{d.what}</P><Confirm label="Remove" sure="Remove this from the notes?" onConfirm={() => engine.removeItem(d.id)} /></Card>
      ))}
      {x.tasks.length > 0 && <H size={17}>Someone will</H>}
      {x.tasks.map((k) => (
        <Card key={k.id}>
          <P>{k.what}</P>
          <P mute size={14}>{[k.who && x.nameOf(k.who), k.due && `by ${new Date(k.due).toLocaleDateString(undefined, { weekday: 'short', month: 'short', day: 'numeric' })}`].filter(Boolean).join(', ') || 'No name yet'}. It is on the to-do list.</P>
        </Card>
      ))}
      {form === null && (m.ended ? <Button label="Done" onPress={() => router.back()} />
        : last ? <Button label="End the meeting" onPress={() => void end()} /> : run && <Confirm label="End the meeting early" sure="End it now? You can still add to the notes after." onConfirm={() => void end()} />)}
    </>
  );
}

function Decide({ onAdd, onDone }: { onAdd: (what: string) => Promise<unknown>; onDone: () => void }) {
  const [what, setWhat] = useState('');
  return (
    <Card style={{ gap: 10 }}>
      <Field label="We decided" value={what} onChangeText={setWhat} multiline maxLength={300} autoFocus />
      <Button label="Save" onPress={() => { if (what.trim()) void onAdd(what.trim()).then(onDone); }} />
      <Button label="Cancel" ghost onPress={onDone} />
    </Card>
  );
}

function SomeoneWill({ x, onAdd, onDone }: { x: ReturnType<typeof useMeeting>; onAdd: (d: Record<string, unknown>) => Promise<unknown>; onDone: () => void }) {
  const [what, setWhat] = useState('');
  const [who, setWho] = useState<string | null>(null);
  const [due, setDue] = useState<number | null>(null);
  return (
    <Card style={{ gap: 10 }}>
      <Field label="What will they do?" value={what} onChangeText={setWhat} maxLength={120} />
      <Who w={x.w} label="Who?" value={who ?? undefined} onChange={setWho} />
      <DateField label="By when? (optional)" value={due} start={x.now + 7 * 86400_000} min={x.now} optional onChange={setDue} />
      <Button label="Save" onPress={() => { if (what.trim()) void onAdd({ what: what.trim(), ...(who ? { who } : {}), ...(due ? { due: new Date(due).setHours(9, 0, 0, 0) } : {}) }).then(onDone); }} />
      <Button label="Cancel" ghost onPress={onDone} />
    </Card>
  );
}

function Came({ gid, x, onDone }: { gid: string; x: ReturnType<typeof useMeeting>; onDone: () => void }) {
  const engine = useEngine()!;
  const m = x.m!;
  const [find, setFind] = useState('');
  // Each organizer's phone keeps its own list, so two people ticking at once cannot undo each other.
  const mine = x.items.find((i) => i.kind === 'came' && !i.owner && i.data.to === m.id);
  const had = mine?.data as unknown as { ids?: string[]; more?: number } | undefined;
  const ids = had?.ids ?? [];
  const more = had?.more ?? 0;
  const save = (p: { ids?: string[]; more?: number }) => void engine.saveItem(gid, 'came', { to: m.id, ids, more, ...p }, mine?.id);
  const others = x.came.ids.filter((i) => !ids.includes(i));
  const hits = x.people.filter((p) => p.name.toLowerCase().includes(find.trim().toLowerCase()));
  return (
    <Card style={{ gap: 10 }}>
      <H size={17}>Who came?</H>
      {x.people.length > 10 && <Field label="Find someone" value={find} onChangeText={setFind} autoCorrect={false} />}
      {hits.map((p) => {
        const id = short(p.id);
        const theirs = others.includes(id);
        return <Choice key={p.id} many title={p.name} detail={theirs ? 'Ticked by another organizer' : undefined} on={theirs || ids.includes(id)} onPress={() => { if (!theirs) save({ ids: ids.includes(id) ? ids.filter((i) => i !== id) : [...ids, id] }); }} />;
      })}
      <Field label="How many people who are not in the group?" defaultValue={more ? String(more) : ''} onChangeText={(v) => save({ more: Math.min(999, Number(v.replace(/\D/g, '')) || 0) })} keyboardType="number-pad" maxLength={3} />
      <Button label="Done" onPress={onDone} />
    </Card>
  );
}
