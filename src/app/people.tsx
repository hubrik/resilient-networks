// My people: the personal resilience network. Check-ins happen automatically.
import { useSQLiteContext } from 'expo-sqlite';
import { useState } from 'react';
import { Pressable, Switch, Text, View } from 'react-native';
import { PersonRow } from '../components/PersonRow';
import { Button, Card, Chip, Field, H, P, Screen } from '../components/ui';
import { router } from 'expo-router';
import { ORGANIZE } from '../content/organize';
import { progress } from '../content/steps';
import { CIRCLES, type Circle } from '../content/recover';
import { addPerson, getAnswers, getPeople, getSetting, removePerson, setSetting, useQuery } from '../db';
import { useTheme } from '../lib/theme';

export default function People() {
  const db = useSQLiteContext();
  const t = useTheme();
  const people = useQuery(getPeople, []);
  const answers = useQuery(getAnswers, {});
  const orgDone = ORGANIZE.filter((s) => progress(s, answers).complete).length;
  const auto = useQuery((d) => getSetting(d, 'autoCheckin', true), true);
  const [name, setName] = useState('');
  const [role, setRole] = useState('');
  const [circle, setCircle] = useState<Circle>('family');
  const [checkOn, setCheckOn] = useState(false);

  const add = async () => {
    if (!name.trim()) return;
    await addPerson(db, { name: name.trim(), role: role.trim(), circle, iCheckOn: checkOn });
    setName('');
    setRole('');
    setCheckOn(false);
  };

  return (
    <Screen>
      <View style={{ backgroundColor: t.lake, borderRadius: 16, padding: 14, flexDirection: 'row', gap: 12, alignItems: 'center' }}>
        <View style={{ flex: 1, gap: 4 }}>
          <Text style={{ color: '#fff', fontWeight: '800', fontSize: 17 }}>Automatic check-in</Text>
          <Text style={{ color: '#d7e6f0', fontSize: 14 }}>
            When you press Emergency, your people are told where you are and how you're doing. Nothing to type.
          </Text>
        </View>
        <Switch value={auto} onValueChange={(v) => setSetting(db, 'autoCheckin', v)} accessibilityLabel="Automatic check-in" />
      </View>

      <H>My people</H>
      {people.length === 0 && <P mute>Add the people you'd want to reach in an emergency: household, family, your out-of-area contact, neighbours, and local places like a muster point.</P>}
      {(Object.keys(CIRCLES) as Circle[]).map((c) => {
        const list = people.filter((p) => p.circle === c);
        if (!list.length) return null;
        return (
          <View key={c} style={{ gap: 6 }}>
            <P mute size={13}>{CIRCLES[c]}</P>
            {list.map((p) => <PersonRow key={p.id} p={p} onLongPress={() => removePerson(db, p.id)} />)}
          </View>
        );
      })}

      <Card style={{ gap: 10 }}>
        <H size={17}>Add someone</H>
        <Field label="Name" value={name} onChangeText={setName} placeholder="e.g. Jordan" />
        <Field label="How you know them" value={role} onChangeText={setRole} placeholder="e.g. Neighbour, 2 doors down" />
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
          {(Object.keys(CIRCLES) as Circle[]).map((c) => <Chip key={c} label={CIRCLES[c]} on={circle === c} onPress={() => setCircle(c)} />)}
        </View>
        <Chip label="I'll check on them" on={checkOn} onPress={() => setCheckOn(!checkOn)} />
        <Button label="Add" onPress={add} />
      </Card>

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

      <Card>
        <H size={17}>Be someone's buddy</H>
        <P mute size={14}>
          Some people nearby are new to the area or live alone and have no local network. When your community joins, you'll be able to offer to be their check-in buddy here.
        </P>
      </Card>
    </Screen>
  );
}
