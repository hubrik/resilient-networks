// A group's guided setup. Everyone in the group sees the same progress, and organizers change it.
import { router, useLocalSearchParams } from 'expo-router';
import { Fragment } from 'react';
import { useSQLiteContext } from 'expo-sqlite';
import { View } from 'react-native';
import { Adder } from '../components/Adder';
import { Choice } from '../components/Choice';
import { LockGate } from '../components/LockGate';
import { Page } from '../components/Page';
import { StepRow } from '../components/StepList';
import { TaskLink } from '../components/Task';
import { Button, Card, H, P, Progress } from '../components/ui';
import { kindOf } from '../content/kinds';
import { AS_STREET, type Question } from '../content/setup';
import { getAnswers, getSetting, setSetting, useQuery } from '../db';
import { REPLIES_KEY } from '../lib/core/news.ts';
import { fromOldSteps, type SetupRows } from '../lib/core/setup.ts';
import { useEngine } from '../lib/sync';
import { useWork } from '../lib/todo';
import { named, otherKind } from '../lib/core/kind.ts';

export default function Setup() {
  const { group: id = '' } = useLocalSearchParams<{ group?: string }>();
  const w = useWork(id);
  if (!w.group || !w.setup) return <Page title="Set up this group"><P>This group is not on this phone, or has no steps.</P></Page>;
  const type = w.group.type;
  const about = kindOf(type)?.about;
  return (
    <Page title={w.setup.title} sub={named(w.group)}>
      <LockGate>
        <View style={{ gap: 6 }}>
          <Progress done={w.done} total={w.steps.length} />
          <P mute size={14}>{w.done === w.steps.length ? 'All steps done' : `${w.done} of ${w.steps.length} steps done`}</P>
        </View>
        {!!about && <P mute size={14}>{type}: {about[0].toLowerCase() + about.slice(1)}.</P>}
        {w.organizer && otherKind(w.group.kind) && <TaskLink label="Not the right type? Change it" onPress={() => router.push(`/group-settings?group=${id}`)} />}
        {w.organizer && (w.group.kind === 'Neighbourhood' || w.group.kind === 'Community') && (
          <Earlier id={id} street={w.group.kind === 'Community'} empty={Object.keys(w.work.rows).every((k) => k === 'map.place' || k.startsWith('about.') || k === REPLIES_KEY || k.startsWith('yearly.'))} />
        )}
        <P>{w.organizer ? 'One step at a time, and together: organizers share this list, and everyone in the group can see it.' : 'What your organizers are working on. Open a step to see what you could take on.'}</P>
        {w.steps.map(({ step, p }, i) => <StepRow key={step.id} n={i + 1} href={`/setup-step?group=${id}&step=${step.id}`} step={step} p={p} />)}
        {w.organizer && !!w.setup.questions && (
          <Adder label="Change what fits this group" ghost>{() => <Answers id={id} questions={w.setup!.questions!} rows={w.work.rows} by={w.work.uid} />}</Adder>
        )}
      </LockGate>
    </Page>
  );
}

/** The questions from when the group started. Another answer brings steps in or takes them out, and loses nothing. */
function Answers({ id, questions, rows, by }: { id: string; questions: Question[]; rows: SetupRows; by: string }) {
  const engine = useEngine();
  return questions.map((q) => {
    const v = rows[q.key]?.v;
    const now = Array.isArray(v) ? (v as string[]) : [];
    return (
      <Fragment key={q.key}>
        <H size={17}>{q.label}</H>
        {q.options.map((o) => {
          const on = now.includes(o);
          return <Choice key={o} title={o} on={on} many={q.many} onPress={() => void engine?.setSetup(id, q.key, { v: !q.many ? [o] : on ? now.filter((x) => x !== o) : [...now, o], on: Date.now(), by: by || undefined })} />;
        })}
      </Fragment>
    );
  });
}

/** Steps used to belong to one phone. Offers, once, to bring them into this group. */
function Earlier({ id, empty, street }: { id: string; empty: boolean; street: boolean }) {
  const db = useSQLiteContext();
  const engine = useEngine();
  const answers = useQuery(getAnswers, {});
  const settled = useQuery((d) => getSetting(d, 'oldStepsSettled', false), true);
  const old = fromOldSteps(answers);
  const n = Object.keys(old.rows).length + old.tasks.length;
  if (settled || !empty || !n || !engine) return null;
  const copy = async () => {
    const by = await getSetting(db, 'userId', '');
    await setSetting(db, 'oldStepsSettled', true);
    for (const [key, v] of Object.entries({ ...(street ? AS_STREET : {}), ...old.rows })) await engine.setSetup(id, key, { v, on: Date.now(), by: by || undefined });
    for (const what of old.tasks) await engine.saveItem(id, 'task', { what });
  };
  return (
    <Card style={{ gap: 10 }}>
      <P>You did some of these steps on this phone before. Bring them into this group? Everyone in it will see them.{street ? ' It will then use the neighbourhood steps.' : ''}</P>
      <Button label="Bring them in" onPress={() => void copy()} />
      <Button label="No, start fresh" ghost onPress={() => void setSetting(db, 'oldStepsSettled', true)} />
    </Card>
  );
}
