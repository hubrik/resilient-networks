// People: my network and my groups.
import { router } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import { LockGate } from '../components/LockGate';
import { Row } from '../components/Page';
import { LateCard } from '../components/LateCard';
import { PersonRow } from '../components/PersonRow';
import { RollcallPrompt } from '../components/RollcallPrompt';
import { Screen } from '../components/Screen';
import { Button, Card, Chip, Field, H, P } from '../components/ui';
import { ORGANIZE } from '../content/organize';
import { CIRCLES, type Circle } from '../content/recover';
import { progress } from '../content/steps';
import { GROUP_KINDS, addGroup, getAnswers, getGroups, getPeople, getSetting, useQuery, type Group } from '../db';
import { useTheme } from '../lib/theme';

export default function People() {
  return (
    <Screen title="People">
      <RollcallPrompt />
      <LateCard />
      <LockGate><Network /></LockGate>
    </Screen>
  );
}

const STATE: Record<Group['state'], string> = {
  local: 'only on this phone', joining: 'joining when connected', pending: 'waiting for an organizer', active: 'shared', left: 'no longer a member',
};

function Network() {
  const t = useTheme();
  const people = useQuery(getPeople, []);
  const groups = useQuery(getGroups, []);
  const answers = useQuery(getAnswers, {});
  const hood = useQuery((d) => getSetting(d, 'neighbourhood', ''), '');
  const orgDone = ORGANIZE.filter((s) => progress(s, answers).complete).length;

  return (
    <>
      <H>My people</H>
      {people.length === 0 && <P mute>Add the people you'd want to reach in an emergency: household, family, your out-of-area contact, neighbours, and local places like a muster point.</P>}
      {(Object.keys(CIRCLES) as Circle[]).map((c) => {
        const list = people.filter((p) => p.circle === c);
        if (!list.length) return null;
        return (
          <View key={c} style={{ gap: 6 }}>
            <P mute size={13}>{CIRCLES[c]}</P>
            {list.map((p) => <PersonRow key={p.id} p={p} onPress={() => router.push(`/person/${p.id}`)} />)}
          </View>
        );
      })}
      <Button label="Add from my contacts" color={t.fire} onPress={() => router.push('/person/new?pick=1')} />
      <View style={{ flexDirection: 'row', gap: 10 }}>
        <Button label="Add by hand" ghost style={{ flex: 1 }} onPress={() => router.push('/person/new')} />
        <Button label="Connect phones" ghost style={{ flex: 1 }} onPress={() => router.push('/connect')} />
      </View>

      <H>My groups</H>
      <P mute size={14}>Any size: your household, your street, Heddlestone, all the way up to a city or region. You choose what each group can see.</P>
      {groups.map((g) => (
        <Pressable key={g.id} onPress={() => router.push(`/group/${g.id}`)} accessibilityRole="button">
          <Row title={g.name} detail={`${g.kind} · ${STATE[g.state]}`} right={<Text style={{ color: t.fireText, fontWeight: '700' }}>Open</Text>} />
        </Pressable>
      ))}
      <Button label="Join a group" onPress={() => router.push('/join')} />
      <NewGroup hood={hood} />
      <Button label="Practice a scenario together" color={t.lake2} onPress={() => router.push('/practice')} />

      <View style={{ backgroundColor: t.fire, borderRadius: 20, padding: 16, gap: 6 }}>
        <Text style={{ color: '#fff', fontSize: 22, fontWeight: '800' }}>Bring your neighbourhood together</Text>
        <Text style={{ color: '#fff' }}>
          A step-by-step project for organizing your street or community: meetings, a check-in tree, shared skills, and pooled food and supplies.
        </Text>
        <Text style={{ color: '#fff', fontWeight: '700' }}>{orgDone} of {ORGANIZE.length} done</Text>
      </View>
      {ORGANIZE.map((s, i) => {
        const pr = progress(s, answers);
        return (
          <Pressable key={s.id} onPress={() => router.push(`/step/${s.id}`)} accessibilityRole="button">
            <Card style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
              <View style={{ width: 36, height: 36, borderRadius: 18, alignItems: 'center', justifyContent: 'center', backgroundColor: pr.complete ? t.safe : t.card, borderWidth: 2, borderColor: pr.complete ? t.safe : pr.done ? t.fire : t.line }}>
                <Text style={{ fontWeight: '700', color: pr.complete ? '#fff' : t.ink }}>{pr.complete ? '✓' : i + 1}</Text>
              </View>
              <View style={{ flex: 1 }}>
                <Text style={{ fontWeight: '700', color: t.ink }}>{s.title}</Text>
                <P mute size={14}>{pr.complete ? 'Done' : pr.done ? `${pr.done} of ${pr.total} done` : s.summary}</P>
              </View>
            </Card>
          </Pressable>
        );
      })}
    </>
  );
}

/** Its own component, so typing redraws only this. */
function NewGroup({ hood }: { hood: string }) {
  const db = useSQLiteContext();
  const [gName, setGName] = useState('');
  const [gKind, setGKind] = useState<string>('Family');
  const newGroup = async () => {
    if (!gName.trim()) return;
    const id = await addGroup(db, gName.trim(), gKind);
    setGName('');
    router.push(`/group/${id}`);
  };
  return (
    <Card style={{ gap: 10 }}>
      <Field label="Or start one" value={gName} onChangeText={setGName} placeholder={`e.g. ${hood || 'Our street'}`} />
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
        {GROUP_KINDS.map((k) => <Chip key={k} label={k} on={gKind === k} onPress={() => setGKind(k)} />)}
      </View>
      <Button label="Create group" onPress={newGroup} />
    </Card>
  );
}
