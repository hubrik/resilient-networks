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
import { GROUP_KINDS, addGroup, addPerson, getAnswers, getGroups, getPeople, getSetting, removePerson, setSetting, useQuery } from '../db';
import { useTheme } from '../lib/theme';
import { joinGroup, setDisplayName, syncConfigured } from '../lib/sync';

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
  const [noPhone, setNoPhone] = useState(false);
  const groups = useQuery(getGroups, []);
  const lowPower = useQuery((d) => getSetting(d, 'lowPower', false), false);
  const voice = useQuery((d) => getSetting(d, 'voice', false), false);
  const [gName, setGName] = useState('');
  const [gKind, setGKind] = useState<string>('Family');
  const [code, setCode] = useState('');
  const [myName, setMyName] = useState('');
  const [joinMsg, setJoinMsg] = useState('');
  const join = async () => {
    try {
      if (myName.trim()) await setDisplayName(myName.trim());
      await joinGroup(db, code.trim());
      setJoinMsg('Joined. Your check-ins will now reach this group.');
      setCode('');
    } catch (e) {
      setJoinMsg((e as Error).message);
    }
  };
  const newGroup = async () => {
    if (!gName.trim()) return;
    const id = await addGroup(db, gName.trim(), gKind);
    setGName('');
    router.push(`/group/${id}`);
  };

  const add = async () => {
    if (!name.trim()) return;
    await addPerson(db, { name: name.trim(), role: role.trim(), circle, iCheckOn: checkOn, noPhone });
    setName('');
    setRole('');
    setCheckOn(false);
    setNoPhone(false);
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
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
          <Chip label="I'll check on them" on={checkOn} onPress={() => setCheckOn(!checkOn)} />
          <Chip label="No smartphone" on={noPhone} onPress={() => setNoPhone(!noPhone)} />
        </View>
        <Button label="Add" onPress={add} />
      </Card>

      <H>Your groups</H>
      <P mute size={14}>Any size: your family, extended family, your street, Heddlestone, all the way up to a city or region. You choose what each group can see.</P>
      {groups.map((g) => (
        <Pressable key={g.id} onPress={() => router.push(`/group/${g.id}`)} accessibilityRole="button">
          <Card style={{ flexDirection: 'row', alignItems: 'center' }}>
            <View style={{ flex: 1 }}>
              <Text style={{ fontWeight: '700', color: t.ink }}>{g.name}</Text>
              <P mute size={13}>{g.kind} · {g.members} people</P>
            </View>
            <Text style={{ color: t.fire, fontWeight: '700' }}>Open</Text>
          </Card>
        </Pressable>
      ))}
      <Card style={{ gap: 10 }}>
        <Field label="New group name" value={gName} onChangeText={setGName} placeholder="e.g. Heddlestone" />
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
          {GROUP_KINDS.map((k) => <Chip key={k} label={k} on={gKind === k} onPress={() => setGKind(k)} />)}
        </View>
        <Button label="Create group" onPress={newGroup} />
      </Card>
      {syncConfigured() && (
        <Card style={{ gap: 10 }}>
          <H size={17}>Join a group</H>
          <Field label="Your name, as the group will see it" value={myName} onChangeText={setMyName} placeholder="e.g. Rik" />
          <Field label="Invite code" value={code} onChangeText={setCode} autoCapitalize="characters" placeholder="e.g. 7F3A9C" />
          <Button label="Join" onPress={join} />
          {!!joinMsg && <P mute size={13}>{joinMsg}</P>}
        </Card>
      )}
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

      <H>Settings</H>
      <Card style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
        <View style={{ flex: 1 }}>
          <Text style={{ fontWeight: '700', color: t.ink }}>Battery saver</Text>
          <P mute size={13}>Black screens and no animation in an emergency, to make your battery last.</P>
        </View>
        <Switch value={lowPower} onValueChange={(v) => setSetting(db, 'lowPower', v)} accessibilityLabel="Battery saver" />
      </Card>
      <Card style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
        <View style={{ flex: 1 }}>
          <Text style={{ fontWeight: '700', color: t.ink }}>Voice guidance</Text>
          <P mute size={13}>Read every emergency screen out loud, hands-free.</P>
        </View>
        <Switch value={voice} onValueChange={(v) => setSetting(db, 'voice', v)} accessibilityLabel="Voice guidance" />
      </Card>

      <Card>
        <H size={17}>Be someone's buddy</H>
        <P mute size={14}>
          Some people nearby are new to the area or live alone and have no local network. When your community joins, you'll be able to offer to be their check-in buddy here.
        </P>
      </Card>
    </Screen>
  );
}
