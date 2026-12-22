// A group's guided setup. Everyone in the group sees the same progress, and organizers change it.
import { useLocalSearchParams } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { LockGate } from '../components/LockGate';
import { Page } from '../components/Page';
import { StepRow } from '../components/StepList';
import { Button, Card, P } from '../components/ui';
import { getAnswers, getSetting, setSetting, useQuery } from '../db';
import { fromOldSteps } from '../lib/core/setup.ts';
import { useEngine } from '../lib/sync';
import { useWork } from '../lib/todo';

export default function Setup() {
  const { group: id = '' } = useLocalSearchParams<{ group?: string }>();
  const w = useWork(id);
  if (!w.group || !w.setup) return <Page title="Set up this group"><P>This group is not on this phone, or has no steps.</P></Page>;
  return (
    <Page title={w.setup.title} sub={`${w.group.name}: ${w.done} of ${w.steps.length} steps done`}>
      <LockGate>
        {w.organizer && <Earlier id={id} empty={!Object.keys(w.work.rows).length} />}
        <P>{w.organizer ? 'One step at a time, and together: organizers share this list, and everyone in the group can see it.' : 'What your organizers are working on. Open a step to see what you could take on.'}</P>
        {w.steps.map(({ step, p }, i) => <StepRow key={step.id} n={i + 1} href={`/setup-step?group=${id}&step=${step.id}`} step={step} p={p} />)}
      </LockGate>
    </Page>
  );
}

/** Steps used to belong to one phone. Offers, once, to bring them into this group. */
function Earlier({ id, empty }: { id: string; empty: boolean }) {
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
    for (const [key, v] of Object.entries(old.rows)) await engine.setSetup(id, key, { v, on: Date.now(), by: by || undefined });
    for (const what of old.tasks) await engine.saveItem(id, 'task', { what });
  };
  return (
    <Card style={{ gap: 10 }}>
      <P>You did some of these steps on this phone before. Bring them into this group? Everyone in it will see them.</P>
      <Button label="Bring them in" onPress={() => void copy()} />
      <Button label="No, start fresh" ghost onPress={() => void setSetting(db, 'oldStepsSettled', true)} />
    </Card>
  );
}
