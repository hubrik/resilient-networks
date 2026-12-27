// "Heddlestone is 62% ready." Only people who choose to are counted, and the
// app shows the average, never one person's number.
import { useEffect } from 'react';
import { Text, View } from 'react-native';
import { personal, progress } from '../content/steps';
import { getItems, getShared, useQuery } from '../db';
import { READY_MIN, groupReady, roundReady } from '../lib/core/together.ts';
import { getReady } from '../lib/ready';
import { useRegion } from '../lib/region';
import { useEngine } from '../lib/sync';
import { useTheme } from '../lib/theme';
import { Toggle } from './Page';
import { Card, P } from './ui';

function useMyReady() {
  const mine = useQuery<Awaited<ReturnType<typeof getReady>> | null>(getReady, null);
  const region = useRegion();
  const steps = personal(region.steps);
  return mine && region.ready && steps.length ? roundReady(steps.filter((s) => progress(s, mine.answers, mine.seen).complete).length / steps.length) : null;
}

/** Keeps this person's number current in the groups where they are counted. */
export function ReadyBridge() {
  const engine = useEngine();
  const pct = useMyReady();
  const mine = useQuery((d) => getShared(d, 'ready'), []).filter((i) => !i.owner && i.data.pct !== pct).map((i) => `${i.group_id}|${i.id}`).join(' ');
  useEffect(() => {
    if (!engine || pct === null || !mine) return;
    for (const m of mine.split(' ')) {
      const [group, id] = m.split('|');
      void engine.saveItem(group, 'ready', { pct }, id);
    }
  }, [engine, pct, mine]);
  return null;
}

/** The group's average, once enough people are counted. */
export function ReadyScore({ id }: { id: string }) {
  const t = useTheme();
  const all = groupReady(useQuery((d) => getItems(d, id, 'ready'), [], id));
  if (all.pct === null) return null;
  return (
    <Card>
      <Text style={{ fontSize: 22, fontWeight: '800', color: t.ink }}>{all.pct}% ready together</Text>
      <View style={{ height: 10, borderRadius: 5, backgroundColor: t.line, overflow: 'hidden' }}><View style={{ height: 10, width: `${all.pct}%`, backgroundColor: t.safeText }} /></View>
      <P mute size={14}>The average of {all.people} people. {all.pct >= 80 ? 'That deserves a potluck.' : 'Pick one step to do together at the next meeting.'}</P>
    </Card>
  );
}

export function ReadyToggle({ id }: { id: string }) {
  const engine = useEngine();
  const pct = useMyReady();
  const items = useQuery((d) => getItems(d, id, 'ready'), [], id);
  const mine = items.find((i) => !i.owner);
  const all = groupReady(items);
  if (!engine) return null;
  return (
    <Toggle label="Count me in the group's readiness" hint={`Sends how far along you are, to the nearest 10%. The app shows the average once ${READY_MIN} people are counted${all.pct === null && all.people ? ` (${all.people} so far)` : ''}.`} value={!!mine}
      onChange={(v) => void (v ? engine.saveItem(id, 'ready', { pct: pct ?? 0 }) : mine && engine.removeItem(mine.id))} />
  );
}
