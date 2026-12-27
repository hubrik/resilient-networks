// Practice mode: run a scenario with a group. The app guides the organizer
// moment by moment and tracks who has checked in, including people without a
// phone. Nothing is sent as a real alert.
import { router, useLocalSearchParams } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { useState } from 'react';
import { Pressable, ScrollView, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { randomUUID } from 'expo-crypto';
import { practiceGaps, PracticePlan } from '../components/PracticePlan';
import { useNow } from '../components/LateCard';
import { Toggle } from '../components/Page';
import { Button, Card, Field, H, KEYBOARD, P } from '../components/ui';
import { SCENARIOS, type Scenario } from '../content/scenarios';
import { NO_LIVE, endDrill, getGroup, getGroups, getLive, getShared, startDrill, useQuery, type Status } from '../db';
import { practicesFor, practicesOf } from '../lib/core/gaps.ts';
import { drillAnswers, openDrill } from '../lib/core/together.ts';
import { useOwners } from '../lib/plans';
import { useEngine } from '../lib/sync';
import { useTheme } from '../lib/theme';
import { named } from '../lib/core/kind.ts';

const NEXT: Record<Status, Status> = { unknown: 'safe', safe: 'help', help: 'unknown' };
const LABEL: Record<Status, string> = { unknown: 'No word yet', safe: 'Safe', help: 'Needs help' };

export default function Practice() {
  const db = useSQLiteContext();
  const t = useTheme();
  const params = useLocalSearchParams<{ group?: string; plan?: string; side?: string }>();
  const owners = useOwners();
  const [ticked, setTicked] = useState<Record<string, boolean>>({});
  const groups = useQuery(getGroups, []);
  const [groupId, setGroupId] = useState<string | undefined>(params.group);
  const data = useQuery((d) => (groupId ? getGroup(d, groupId) : Promise.resolve({ group: null, members: [] })), { group: null, members: [] }, groupId);
  const live = useQuery((d) => (groupId ? getLive(d, groupId) : Promise.resolve(NO_LIVE)), NO_LIVE, groupId);
  // Everyone: people added on this phone, members who joined from theirs, and paper members.
  const roster = [
    ...data.members,
    ...live.members.filter((m) => !m.me && m.status === 'active').map((m) => ({ id: m.user_id, name: m.name || 'Member', no_phone: 0 })),
    ...live.paper.map((x) => ({ id: x.id, name: x.name, no_phone: 1 })),
  ];
  const [scenario, setScenario] = useState<Scenario | null>(null);
  const [drillId, setDrillId] = useState<number | null>(null);
  const [moment, setMoment] = useState(0);
  const [roll, setRoll] = useState<Record<string, Status>>({});
  const [notes, setNotes] = useState<Record<number, string>>({});
  const [done, setDone] = useState(false);
  const engine = useEngine();
  // Whose plan is tried out. Practising with no group is practising at home.
  const owner = owners?.find((o) => (groupId ? o.id === groupId : o.mine));
  const now = useNow();
  const items = useQuery((d) => getShared(d, 'drill', 'drillin'), []);
  const [everyone, setEveryone] = useState(true);
  // The drill on everyone's phones, when an organizer runs one for a shared group.
  const [shared, setShared] = useState<string | null>(null);
  const canShare = !!engine && !!data.group && data.group.state === 'active' && data.group.role === 'organizer' && !data.group.broadcast;
  const running = canShare && groupId ? openDrill(items, groupId, now) : undefined;
  const answers = shared ? drillAnswers(items, shared) : {};
  const statusOf = (id: string): Status => answers[id] ?? roll[id] ?? 'unknown';
  const tell = (s: Scenario, id: string, at: number, started: number, ended = false) =>
    engine!.saveItem(groupId!, 'drill', { what: s.title, scenario: s.id, moment: at, started, ended }, id);
  const startedAt = () => items.find((i) => i.id === shared)?.data.started ?? now;
  const found = scenario && owner ? practiceGaps(scenario, owner, ticked) : { roles: [], jobs: [] };
  // Opened from a plan, only what tries out that plan.
  const offered = !owner ? SCENARIOS : params.plan ? practicesOf(params.plan, params.side, owner.side) : practicesFor(owner.side);
  const go = (n: number) => {
    setMoment(n);
    // The debrief is spoken, so the practice is over for everyone's phones when it starts.
    const last = scenario ? scenario.moments.length - 1 : 0;
    if (shared && scenario) void tell(scenario, shared, Math.min(n, last), startedAt(), n > last);
  };

  const begin = async (s: Scenario) => {
    setScenario(s);
    setDrillId(await startDrill(db, groupId ?? null, s.id));
    if (!canShare || !everyone) return;
    // One practice at a time in a group.
    if (running) await engine!.saveItem(groupId!, 'drill', { ...running.data, ended: true }, running.id);
    const id = randomUUID();
    await tell(s, id, 0, now);
    setShared(id);
  };
  const resume = async () => {
    const s = SCENARIOS.find((x) => x.id === running?.data.scenario);
    if (!running || !s) return;
    setScenario(s);
    setMoment(Math.min(running.data.moment ?? 0, s.moments.length - 1));
    setShared(running.id);
    setDrillId(await startDrill(db, groupId ?? null, s.id));
  };
  const finish = async () => {
    if (drillId === null || !scenario) return;
    const safe = roster.filter((m) => statusOf(m.id) === 'safe').length;
    const text = [`Checked in safe: ${safe} of ${roster.length}`, ...(found.roles.length ? [`Roles nobody had: ${found.roles.join(', ')}`] : []), ...(found.jobs.length ? [`Not done: ${found.jobs.join(' ')}`] : []), ...scenario.debrief.map((q, i) => `${q} ${notes[i] ?? ''}`)].join('\n');
    await endDrill(db, drillId, text);
    setDone(true);
  };

  let body;
  if (!scenario) {
    body = (
      <>
        <Text accessibilityRole="header" maxFontSizeMultiplier={1.7} style={{ fontSize: 28, fontWeight: '800', color: t.ink }}>Practice together</Text>
        <P>Pick who is practicing, then a scenario. The app walks you through it one moment at a time. Nothing real is sent.</P>
        <H size={17}>Who is practicing?</H>
        {groups.length === 0 && <P mute>Start a group in People first, or practice at home.</P>}
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
          <Pressable onPress={() => setGroupId(undefined)} accessibilityRole="button" accessibilityState={{ selected: !groupId }} style={{ borderWidth: 2, borderColor: !groupId ? t.fire : t.line, borderRadius: 14, padding: 12 }}>
            <Text style={{ color: t.ink, fontWeight: '700' }}>Just me</Text>
            <P mute size={13}>At home, on this phone</P>
          </Pressable>
          {groups.map((g) => (
            <Pressable key={g.id} onPress={() => setGroupId(g.id)} accessibilityRole="button" accessibilityState={{ selected: groupId === g.id }} style={{ borderWidth: 2, borderColor: groupId === g.id ? t.fire : t.line, borderRadius: 14, padding: 12 }}>
              <Text style={{ color: t.ink, fontWeight: '700' }}>{g.name}</Text>
              <P mute size={13}>{g.type}</P>
            </Pressable>
          ))}
        </View>
        {running && <Button label={`Continue: ${running.data.what}`} color={t.fire} onPress={resume} />}
        {canShare && <Toggle label="Everyone's phones follow along" hint="Each person sees the scenario, marked PRACTICE, and answers from their own phone. Answers given offline arrive when their phone reconnects." value={everyone} onChange={setEveryone} />}
        <H size={17}>Choose a scenario</H>
        {offered.length === 0 && <P mute>There is no practice for this plan with them. Pick someone else above.</P>}
        {offered.map((s) => (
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
    const safe = roster.filter((m) => statusOf(m.id) === 'safe').length;
    body = (
      <>
        <Text accessibilityRole="header" maxFontSizeMultiplier={1.7} style={{ fontSize: 28, fontWeight: '800', color: t.ink }}>Practice complete</Text>
        {roster.length > 0 && <P>{safe} of {roster.length} people checked in safe.</P>}
        <P>Your notes are saved. Fix one thing before the next drill, and put it on the calendar.</P>
        <Button label="Write what I learned" onPress={() => router.replace(`/lessons?group=${groupId ?? ''}&what=${encodeURIComponent(`Practice: ${scenario.title}`)}`)} />
        {!!scenario.plan && owner?.canEdit && <Button label="Change the plan" ghost onPress={() => router.replace(`/change-plan?id=${scenario.plan!.id}&group=${owner.id}`)} />}
        <Button label="Done" ghost onPress={() => router.back()} />
      </>
    );
  } else if (moment < scenario.moments.length) {
    const m = scenario.moments[moment];
    body = (
      <>
        <P mute>{scenario.title} · {m.label}</P>
        <Text accessibilityRole="header" maxFontSizeMultiplier={1.7} style={{ fontSize: 26, lineHeight: 31, fontWeight: '800', color: t.ink }}>{m.text}</Text>
        <Card><P>{m.ask}</P></Card>
        <Button label="Open the Emergency guide (practice)" color={t.red} onPress={() => router.push(`/emergency?practice=1&start=${scenario.tree}`)} />
        {owner && <PracticePlan scenario={scenario} n={moment} owner={owner} ticked={ticked} onTick={(k) => setTicked((x) => ({ ...x, [k]: !x[k] }))} />}
        {roster.length > 0 && (
          <>
            <H size={17}>Check-ins</H>
            <P mute size={13}>{shared ? 'Answers from other phones appear by themselves. Tap a name to fill in anyone you checked in person.' : 'Tap a name to update it. People without a phone are checked on in person.'}</P>
            {roster.map((p) => {
              const st = statusOf(p.id);
              return (
                <Pressable key={p.id} disabled={!!answers[p.id]} onPress={() => setRoll((r) => ({ ...r, [p.id]: NEXT[st] }))} accessibilityRole="button" accessibilityLabel={`${p.name}: ${LABEL[st]}`}>
                  <Card style={{ flexDirection: 'row', alignItems: 'center' }}>
                    <View style={{ flex: 1 }}>
                      <Text style={{ fontWeight: '700', color: t.ink }}>{p.name}</Text>
                      {!!answers[p.id] && <P mute size={13}>Answered from their phone</P>}
                      {!!p.no_phone && <P mute size={13}>No smartphone: check in person</P>}
                    </View>
                    <Text style={{ fontWeight: '700', color: st === 'safe' ? t.safeText : st === 'help' ? t.redText : t.mute }}>{LABEL[st]}</Text>
                  </Card>
                </Pressable>
              );
            })}
          </>
        )}
        <Button label={moment === scenario.moments.length - 1 ? 'Go to debrief' : 'Next moment'} onPress={() => go(moment + 1)} />
      </>
    );
  } else {
    body = (
      <>
        <Text accessibilityRole="header" maxFontSizeMultiplier={1.7} style={{ fontSize: 26, fontWeight: '800', color: t.ink }}>Debrief</Text>
        <P>Talk it through together. Jot down what you agree on.</P>
        {(found.roles.length > 0 || found.jobs.length > 0) && (
          <Card>
            <H size={17}>Not covered this time</H>
            {found.roles.length > 0 && <P>{`Roles: ${found.roles.join(', ')}. Could one person hold two? If not, move what matters most to the top of the plan.`}</P>}
            {found.jobs.slice(0, 5).map((j) => <P key={j}>{`• ${j}`}</P>)}
            {found.jobs.length > 5 && <P mute size={14}>{`And ${found.jobs.length - 5} more jobs.`}</P>}
          </Card>
        )}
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
        <Text style={{ flex: 1, color: '#fff', fontWeight: '800', fontSize: 18 }}>PRACTICE{data.group ? ` · ${named(data.group)}` : ''}</Text>
        <Pressable onPress={() => router.back()} accessibilityRole="button" style={{ minHeight: 44, paddingHorizontal: 12, borderRadius: 12, backgroundColor: '#ffffff26', justifyContent: 'center' }}>
          <Text maxFontSizeMultiplier={1.5} style={{ color: '#fff', fontWeight: '700' }}>Close</Text>
        </Pressable>
      </View>
      <ScrollView style={{ backgroundColor: t.card }} contentContainerStyle={{ padding: 16, gap: 14, paddingBottom: 48 }} {...KEYBOARD}>
        {body}
      </ScrollView>
    </SafeAreaView>
  );
}
