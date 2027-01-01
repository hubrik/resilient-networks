// One step of a group's setup.
import Ionicons from '@expo/vector-icons/Ionicons';
import { router, useLocalSearchParams, type Href } from 'expo-router';
import { useEffect, useRef } from 'react';
import { Text, View } from 'react-native';
import { LockGate } from '../components/LockGate';
import { close, Page } from '../components/Page';
import { TaskRow } from '../components/TaskRow';
import { Button, Card, Chip, Field, H, P, Progress } from '../components/ui';
import { AT_HOME, GO, canGo, readBy, type SetupTask } from '../content/setup';
import { fitting, setupRef, taskState, type SetupData } from '../lib/core/setup.ts';
import { useOwners } from '../lib/plans';
import { useRegion } from '../lib/region';
import { useEngine } from '../lib/sync';
import { useTheme } from '../lib/theme';
import { useWork } from '../lib/todo';

export default function SetupStepPage() {
  const { group: id = '', step: sid = '' } = useLocalSearchParams<{ group?: string; step?: string }>();
  const t = useTheme();
  const engine = useEngine();
  const region = useRegion();
  const w = useWork(id);
  const lives = useOwners()?.some((o) => o.mine && o.id === id);
  const here = w.steps.find((x) => x.step.id === sid);
  if (!w.group || !here) return <Page title="Step"><P>This step is not on this phone.</P></Page>;
  const { step, p } = here;
  const tasks = fitting(step, w.work.rows);
  const ticks = tasks.filter((x) => x.type === 'check');
  // The next one down the list that is not done, or else the first one left open above.
  const next = w.steps.slice(w.steps.indexOf(here) + 1).find((x) => !x.p.complete) ?? w.next;

  /** The regional link and note, where this step borrows one. */
  const helpFor = (task: SetupTask) => {
    const [s, k] = (task.like ?? '').split('.');
    const theirs = region.steps.find((x) => x.id === s)?.tasks;
    const local = Array.isArray(theirs) ? theirs.find((x) => x.key === k) : undefined;
    return { info: task.info ?? local?.info, link: task.link ?? local?.link };
  };

  return (
    <Page title={step.title} group={w.group}>
      <LockGate>
        {p.complete ? (
          <Card style={{ gap: 10 }}>
            <H size={20}>This step is done</H>
            <P>{w.done} of {w.steps.length} steps done. Nice work, everyone.</P>
            <P mute>{step.why}</P>
          </Card>
        ) : (
          <>
            <Progress done={p.done} total={p.total} />
            <P mute size={14}>{p.done} of {p.total} · about {step.minutes} min · saved for the group</P>
            <P>{step.why}</P>
          </>
        )}
        {tasks.map((task) => {
          const key = `${step.id}.${task.key}`;
          const d = w.work.rows[key] ?? {};
          const change = (patch: SetupData) => void engine?.setSetup(id, key, patch);
          const save = (v: unknown) => change({ v, on: Date.now(), by: w.work.uid || undefined });
          return (
            <TaskRow
              key={task.key} n={ticks.indexOf(task) + 1} w={w} taskRef={setupRef(step.id, task.key)} label={task.label} sees={task.sees} help={helpFor(task)} canSkip
              s={taskState(d, setupRef(step.id, task.key), w.work.replies, w.now, task, w.work.facts)}
              go={task.go && w.organizer && canGo(task.go, w.group!) && (lives || !AT_HOME.includes(task.go)) ? { label: GO[task.go].label, icon: task.go === 'invite' ? 'person-add-outline' : undefined, href: GO[task.go].href.replace(':g', encodeURIComponent(id)) as Href } : undefined}
              onChange={change}
              written={task.type === 'text' && <TextTask task={task} reads={readBy(task, w.group!.kind)} value={String(d.v ?? '')} edit={w.organizer && !d.skip} onSave={save} />}
            >
              {task.type === 'check' ? undefined : task.type === 'text'
                ? <View style={{ gap: 4 }}><Text style={{ fontWeight: '700', color: t.ink }}>{task.label}</Text>{!!task.ask && <P mute size={15}>{task.ask}</P>}</View>
                : <Choices label={task.label} options={task.options ?? []} value={Array.isArray(d.v) ? (d.v as string[]) : []} one={w.setup?.questions?.some((q) => q.key === key && !q.many) ?? false} edit={w.organizer && !d.skip} onSave={save} />}
            </TaskRow>
          );
        })}
        {p.complete && next
          ? <Button label={`Next: ${next.step.title}`} color={t.fire} onPress={() => router.replace(`/setup-step?group=${id}&step=${next.step.id}`)} />
          : <Button label={p.complete ? 'Done' : 'Done for now'} onPress={close} />}
      </LockGate>
    </Page>
  );
}

function TextTask({ task, reads, value, edit, onSave }: { task: SetupTask; reads: string; value: string; edit: boolean; onSave: (v: string) => void }) {
  const t = useTheme();
  const typed = useRef<string | null>(null);
  const save = useRef(onSave);
  useEffect(() => { save.current = onSave; });
  const flush = () => {
    if (typed.current !== null) save.current(typed.current.trim());
    typed.current = null;
  };
  // Leaving the page while still typing keeps what was typed.
  useEffect(() => flush, []);
  return (
    <>
      {edit
        ? <Field bare label={task.label} value={value} placeholder={task.eg} multiline maxLength={600} onChangeText={(x) => { typed.current = x; }} onBlur={flush} />
        : <P mute={!value}>{value || 'Not filled in yet'}</P>}
      <View style={{ flexDirection: 'row', gap: 8 }}>
        <Ionicons name="people-outline" size={18} color={t.mute} />
        <View style={{ flex: 1 }}><P mute size={14}>{reads}</P></View>
      </View>
    </>
  );
}

function Choices({ label, options, value, one, edit, onSave }: { label: string; options: string[]; value: string[]; one: boolean; edit: boolean; onSave: (v: string[]) => void }) {
  const t = useTheme();
  const pick = (o: string) => onSave(value.includes(o) ? value.filter((x) => x !== o) : one ? [o] : [...value, o]);
  return (
    <View style={{ gap: 8 }}>
      <Text style={{ fontWeight: '700', color: t.ink }}>{label}</Text>
      {edit
        ? <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>{options.map((o) => <Chip key={o} label={o} on={value.includes(o)} onPress={() => pick(o)} />)}</View>
        : <P mute={!value.length}>{value.join(', ') || 'Not chosen yet'}</P>}
    </View>
  );
}
