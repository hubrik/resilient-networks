// The numbered steps for one ring on Home: this person's own, or those of a group in that ring.
import { useState } from 'react';
import { View } from 'react-native';
import { kindOf } from '../content/kinds';
import { setupOf } from '../content/setup';
import { personal } from '../content/steps';
import { useQuery } from '../db';
import { levelInfo, levelOf, type Level } from '../lib/core/levels.ts';
import { getReady, NOT_READ } from '../lib/ready';
import { useRegion } from '../lib/region';
import { getGroupRows, groupRow, type GroupRow } from '../lib/roster';
import { useTheme } from '../lib/theme';
import { useWork } from '../lib/todo';
import { Links } from './List';
import type { Ring } from './Rings';
import { StepList, StepRow } from './StepList';
import { Chip, P } from './ui';

export function RingSteps({ ring }: { ring: Ring }) {
  return ring === 'you' ? <Mine /> : <GroupSteps key={ring} at={ring} />;
}

function Mine() {
  const { answers, seen } = useQuery(getReady, NOT_READ);
  const { steps } = useRegion();
  return <StepList steps={personal(steps)} answers={answers} seen={seen} />;
}

const NOT_YET = { done: 0, total: 0, complete: false };

function GroupSteps({ at }: { at: Level }) {
  const t = useTheme();
  const level = levelInfo(at)!;
  const all = useQuery(getGroupRows, null as GroupRow[] | null);
  const [chosen, setChosen] = useState<string | null>(null);
  if (!all) return null;
  const groups = all.filter((g) => g.state !== 'left' && levelOf(g.kind) === at);
  const mine = groups.filter((g) => g.state === 'local' || g.state === 'active');
  const waiting = groups.filter((g) => !mine.includes(g));
  const group = mine.find((g) => g.id === chosen) ?? mine[0];
  const find = `/level?at=${at}` as const;

  if (group) return (
    <>
      {mine.length > 1 && <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>{mine.map((g) => <Chip key={g.id} label={g.name} on={g === group} onPress={() => setChosen(g.id)} />)}</View>}
      <OneGroup key={group.id} group={group} />
      <Links rows={[...waiting.map((g) => groupRow(g, t)), { href: find, icon: 'add', title: 'Find or start another group', detail: level.who }]} />
    </>
  );
  // No group yet: finding one is the first step. The rest shows what comes after, for the usual kind of group.
  const usual = kindOf(level.kinds[0]);
  const later = waiting.length ? [] : setupOf({ kind: usual?.as?.kind ?? level.kinds[0] }, {})?.steps ?? [];
  return (
    <>
      {waiting.length > 0 && <Links rows={waiting.map((g) => groupRow(g, t))} />}
      {!waiting.length && <StepRow n={1} href={find} step={{ title: level.title, summary: 'See if there is one already', minutes: 5 }} p={NOT_YET} />}
      {later.length > 0 && <P mute size={14}>Then, together with your group:</P>}
      {later.map((s, i) => <StepRow key={s.id} n={i + 2} step={s} p={NOT_YET} />)}
      {waiting.length > 0 && <Links rows={[{ href: find, icon: 'add', title: 'Find or start another group', detail: level.who }]} />}
    </>
  );
}

function OneGroup({ group }: { group: GroupRow }) {
  const t = useTheme();
  const { steps, done } = useWork(group.id);
  return (
    <>
      <Links rows={[{ ...groupRow(group, t), detail: steps.length ? `${group.type} · ${done} of ${steps.length} steps done` : group.type }]} />
      {steps.map(({ step, p }, i) => <StepRow key={step.id} n={i + 1} href={`/setup-step?group=${group.id}&step=${step.id}`} step={step} p={p} />)}
    </>
  );
}
