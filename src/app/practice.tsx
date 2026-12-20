// Practice mode: run a scenario with a group. The app guides the organizer
// moment by moment and tracks who has checked in, including people without a
// phone. Nothing is sent as a real alert.
import { router, useLocalSearchParams } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { useState } from 'react';
import { Pressable, ScrollView, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Button, Card, Field, H, P } from '../components/ui';
import { SCENARIOS, type Scenario } from '../content/scenarios';
import { endDrill, getGroup, getGroups, startDrill, useQuery, type Status } from '../db';
import { useTheme } from '../lib/theme';

const NEXT: Record<Status, Status> = { unknown: 'safe', safe: 'help', help: 'unknown' };
const LABEL: Record<Status, string> = { unknown: 'No word yet', safe: 'Safe', help: 'Needs help' };

export default function Practice() {
  const db = useSQLiteContext();
  const t = useTheme();
  const params = useLocalSearchParams<{ group?: string }>();
  const groups = useQuery(getGroups, []);
  const [groupId, setGroupId] = useState<string | undefined>(params.group);
  const data = useQuery((d) => (groupId ? getGroup(d, groupId) : Promise.resolve({ group: null, members: [] })), { group: null, members: [] });
  const [scenario, setScenario] = useState<Scenario | null>(null);
  const [drillId, setDrillId] = useState<number | null>(null);
  const [moment, setMoment] = useState(0);
  const [roll, setRoll] = useState<Record<string, Status>>({});
  const [notes, setNotes] = useState<Record<number, string>>({});
  const [done, setDone] = useState(false);

  const begin = async (s: Scenario) => {
    setScenario(s);
    setDrillId(await startDrill(db, groupId ?? null, s.id));
  };
  const finish = async () => {
    if (drillId === null || !scenario) return;
    const safe = data.members.filter((m) => roll[m.id] === 'safe').length;
    const text = [`Checked in safe: ${safe} of ${data.members.length}`, ...scenario.debrief.map((q, i) => `${q} ${notes[i] ?? ''}`)].join('\n');
    await endDrill(db, drillId, text);
    setDone(true);
  };

  let body;
  if (!scenario) {
    body = (
      <>
        <Text style={{ fontSize: 28, fontWeight: '800', color: t.ink }}>Practice together</Text>
        <P>Pick who is practicing, then a scenario. The app walks you through it one moment at a time. Nothing real is sent.</P>
        <H size={17}>Who is practicing?</H>
        {groups.length === 0 && <P mute>Create a group in My people first, or practice on your own.</P>}
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
          {groups.map((g) => (
            <Pressable key={g.id} onPress={() => setGroupId(g.id)} style={{ borderWidth: 2, borderColor: groupId === g.id ? t.fire : t.line, borderRadius: 14, padding: 12 }}>
              <Text style={{ color: t.ink, fontWeight: '700' }}>{g.name}</Text>
              <P mute size={13}>{g.members} people</P>
            </Pressable>
          ))}
        </View>
        <H size={17}>Choose a scenario</H>
        {SCENARIOS.map((s) => (
          <Pressable key={s.id} onPress={() => begin(s)} accessibilityRole="button">
            <Card>
              <Text style={{ fontSize: 18, fontWeight: '800', color: t.ink }}>{s.title}</Text>
              <P mute>{s.summary}</P>
            </Card>
          </Pressable>
        ))}
      </>
    );
  } else if (done) {
    const safe = data.members.filter((m) => roll[m.id] === 'safe').length;
    body = (
      <>
        <Text style={{ fontSize: 28, fontWeight: '800', color: t.ink }}>Practice complete</Text>
        {data.members.length > 0 && <P>{safe} of {data.members.length} people checked in safe.</P>}
        <P>Your notes are saved. Fix one thing before the next drill, and put it on the calendar.</P>
        <Button label="Done" onPress={() => router.back()} />
      </>
    );
  } else if (moment < scenario.moments.length) {
    const m = scenario.moments[moment];
    body = (
      <>
        <P mute>{scenario.title} · {m.label}</P>
        <Text style={{ fontSize: 26, lineHeight: 31, fontWeight: '800', color: t.ink }}>{m.text}</Text>
        <Card><P>{m.ask}</P></Card>
        <Button label="Open the Emergency guide (practice)" color={t.red} onPress={() => router.push(`/emergency?practice=1&start=${scenario.tree}`)} />
        {data.members.length > 0 && (
          <>
            <H size={17}>Check-ins</H>
            <P mute size={13}>Tap a name to update it. People without a phone are checked on in person.</P>
            {data.members.map((p) => {
              const st = roll[p.id] ?? 'unknown';
              return (
                <Pressable key={p.id} onPress={() => setRoll((r) => ({ ...r, [p.id]: NEXT[st] }))} accessibilityRole="button" accessibilityLabel={`${p.name}: ${LABEL[st]}`}>
                  <Card style={{ flexDirection: 'row', alignItems: 'center' }}>
                    <View style={{ flex: 1 }}>
                      <Text style={{ fontWeight: '700', color: t.ink }}>{p.name}</Text>
                      {!!p.no_phone && <P mute size={13}>No smartphone: check in person</P>}
                    </View>
                    <Text style={{ fontWeight: '700', color: st === 'safe' ? t.safe : st === 'help' ? t.red : t.mute }}>{LABEL[st]}</Text>
                  </Card>
                </Pressable>
              );
            })}
          </>
        )}
        <Button label={moment === scenario.moments.length - 1 ? 'Go to debrief' : 'Next moment'} onPress={() => setMoment(moment + 1)} />
      </>
    );
  } else {
    body = (
      <>
        <Text style={{ fontSize: 26, fontWeight: '800', color: t.ink }}>Debrief</Text>
        <P>Talk it through together. Jot down what you agree on.</P>
        {scenario.debrief.map((q, i) => (
          <Field key={q} label={q} multiline value={notes[i] ?? ''} onChangeText={(v) => setNotes((n) => ({ ...n, [i]: v }))} />
        ))}
        <Button label="Save and finish" color={t.fire} onPress={finish} />
      </>
    );
  }

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: t.lake }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', padding: 12 }}>
        <Text style={{ flex: 1, color: '#fff', fontWeight: '800', fontSize: 18 }}>PRACTICE{data.group ? ` · ${data.group.name}` : ''}</Text>
        <Pressable onPress={() => router.back()} style={{ minHeight: 44, paddingHorizontal: 12, borderRadius: 12, backgroundColor: '#ffffff26', justifyContent: 'center' }}>
          <Text style={{ color: '#fff', fontWeight: '700' }}>Close</Text>
        </Pressable>
      </View>
      <ScrollView style={{ backgroundColor: t.card }} contentContainerStyle={{ padding: 16, gap: 14, paddingBottom: 48 }} keyboardShouldPersistTaps="handled">
        {body}
      </ScrollView>
    </SafeAreaView>
  );
}
