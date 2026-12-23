// Someone said they would check in by now, and has not.
import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { Linking, Text } from 'react-native';
import { getPeople, useQuery } from '../db';
import { overdue } from '../lib/core/plan.ts';
import { getTimers } from '../lib/reminders';
import { useTheme } from '../lib/theme';
import { when } from '../lib/when';
import { Button, Card, P } from './ui';

/** The time, moving on every half minute. */
export function useNow() {
  const [now, setNow] = useState(Date.now);
  useEffect(() => {
    const i = setInterval(() => setNow(Date.now()), 30_000);
    return () => clearInterval(i);
  }, []);
  return now;
}

export function LateCard() {
  const t = useTheme();
  const now = useNow();
  const people = useQuery(getPeople, []);
  const late = useQuery(getTimers, []).filter((x) => overdue(x, x.safeAt, now));
  const once = late.filter((x, i) => late.findIndex((y) => y.user_id === x.user_id) === i);
  return once.map((x) => {
    const phone = people.find((p) => p.remote_user === x.user_id)?.phone;
    return (
      <Card key={x.user_id} style={{ borderWidth: 2, borderColor: t.red }}>
        <Text style={{ color: t.redText, fontWeight: '800', fontSize: 18 }}>{x.name} has not checked in</Text>
        <P>They planned to by {when(x.due)}{x.note ? `: ${x.note}` : '.'}</P>
        <P mute size={14}>Their phone may be off or out of range. Call or text first. If you think they are in danger, call 911.</P>
        {!!phone && <Button label={`Call ${x.name}`} color={t.red} onPress={() => void Linking.openURL(`tel:${phone.replace(/[^\d+]/g, '')}`).catch(() => {})} />}
        <Button label="What to do now" icon="list-outline" color={phone ? undefined : t.red} onPress={() => router.push(`/overdue?group=${x.group_id}&user=${x.user_id}`)} />
        <Button label="See how everyone is" ghost onPress={() => router.push(`/everyone?group=${x.group_id}`)} />
      </Card>
    );
  });
}
