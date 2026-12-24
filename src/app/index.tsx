// Home: what needs you first, then one next step.
import { Redirect, router } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { Pressable, Text, View } from 'react-native';
import Svg, { Circle, Path, Polyline } from 'react-native-svg';
import { AlertsCard } from '../components/AlertsCard';
import { DrillCards } from '../components/DrillCard';
import { Fixes } from '../components/Fixes';
import { LateCard, useNow } from '../components/LateCard';
import { Links, type LinkRow } from '../components/List';
import { FreshNotices } from '../components/Notices';
import { Confirm } from '../components/Page';
import { when } from '../lib/when';
import { RollcallPrompt } from '../components/RollcallPrompt';
import { Screen } from '../components/Screen';
import { Button, P } from '../components/ui';
import { RECOVERY_STEPS } from '../content/recover';
import { progress } from '../content/steps';
import { getAnswers, getSetting, getUnanswered, setAnswer, setSetting, useQuery } from '../db';
import type { MyTimer } from '../lib/core/engine.ts';
import { useRegion } from '../lib/region';
import { getGroupRows, type GroupRow } from '../lib/roster';
import { useTheme } from '../lib/theme';
import { getMyTodos } from '../lib/todo';

const TRAIL = [[40, 230], [150, 205], [70, 175], [190, 150], [120, 118], [230, 95], [262, 52]];

function Trail({ pct }: { pct: number }) {
  const seg = pct * (TRAIL.length - 1);
  const i = Math.min(TRAIL.length - 2, Math.floor(seg));
  const f = seg - i;
  const x = TRAIL[i][0] + (TRAIL[i + 1][0] - TRAIL[i][0]) * f;
  const y = TRAIL[i][1] + (TRAIL[i + 1][1] - TRAIL[i][1]) * f;
  const walked = [...TRAIL.slice(0, i + 1), [x, y]].map((p) => p.join(',')).join(' ');
  return (
    <Svg viewBox="0 0 400 250" preserveAspectRatio="xMidYMax slice" height={150} width="100%">
      <Path d="M0 250V150l90-70 60 40 112-90 80 70 58-30v180z" fill="#0c3a5b" />
      <Path d="M262 30l26 22-12-3-14 10-12-9-14 4z" fill="#e8f1f7" />
      <Path d="M0 250v-20c90 10 180-8 260 0s110-6 140-2v22z" fill="#2b7fb4" />
      <Polyline points={TRAIL.map((p) => p.join(',')).join(' ')} fill="none" stroke="#ffffff55" strokeWidth={3} strokeDasharray="6 6" />
      <Polyline points={walked} fill="none" stroke="#ff5a1f" strokeWidth={4} strokeLinecap="round" />
      <Circle cx={x} cy={y} r={9} fill="#ff5a1f" stroke="#fff" strokeWidth={3} />
    </Svg>
  );
}

export default function Home() {
  const region = useRegion();
  const timer = useQuery((d) => getSetting<MyTimer | null>(d, 'timer', null), null);
  const recovering = useQuery((d) => getSetting(d, 'recovering', false), false);
  const asked = useQuery(getUnanswered, []).length > 0;
  const groups = useQuery(getGroupRows, []);
  const asking = groups.filter((g) => g.asking);

  if (region.ready && !region.id) return <Redirect href="/welcome" />;

  const timed = !!timer && !timer.done;
  return (
    <Screen title="Home" logo action={{ icon: 'settings-outline', label: 'Settings', href: '/settings' }}>
      <RollcallPrompt />
      <LateCard />
      {asking.length > 0 && <Links rows={asking.map((g) => how(g, 'How everyone is'))} />}
      <AlertsCard />
      <DrillCards />
      <FreshNotices />
      {recovering ? <Recovering groups={groups} />
        : asked ? <P mute>Getting ready can wait. Your next step will be here when you want it.</P>
          : <NextStep />}
      {!asked && !recovering && <Fixes />}
      <Promised />
      <Links rows={[{ href: '/timer', icon: 'timer-outline', title: timed ? 'Timed check-in is on' : 'Going somewhere?', detail: timed ? `Check in by ${when(timer.due)}` : 'Let your people know when to expect you' }]} />
    </Screen>
  );
}

/** What this person said they would do for a group, once it is nearly due. */
function Promised() {
  const now = useNow();
  const soon = useQuery(getMyTodos, []).filter((x) => x.due && x.due < now + 3 * 86400_000).slice(0, 2);
  if (!soon.length) return null;
  return <Links rows={soon.map((x) => ({ key: x.ref, href: `/todo?group=${x.group}`, icon: 'checkbox-outline', title: x.title, detail: `${x.due! < new Date(now).setHours(0, 0, 0, 0) ? 'Was due' : 'Due'} ${new Date(x.due!).toLocaleDateString(undefined, { weekday: 'long', month: 'short', day: 'numeric' })}` }))} />;
}

const how = (g: GroupRow, title: string): LinkRow => ({ key: g.id, href: `/everyone?group=${g.id}`, icon: 'people-outline', title, detail: `${g.name}: ${g.summary}` });

/** The one thing to do next, on the trail to the summit. */
function NextStep() {
  const t = useTheme();
  const answers = useQuery(getAnswers, {});
  const { steps, ready } = useRegion();
  if (!ready || !steps.length) return null;
  const states = steps.map((s) => ({ s, p: progress(s, answers) }));
  const done = states.filter((x) => x.p.complete).length;
  const next = states.find((x) => !x.p.complete);
  return (
    <View style={{ borderRadius: 20, overflow: 'hidden', backgroundColor: t.lake2 }}>
      <View style={{ padding: 18, paddingBottom: 4, gap: 6 }}>
        <Text style={{ color: '#fff', fontSize: 15 }}>{next ? `Your next step, about ${next.s.minutes} min` : 'All steps done'}</Text>
        <Text accessibilityRole="header" style={{ color: '#fff', fontSize: 25, fontWeight: '800' }}>{next ? next.s.title : "You're ready"}</Text>
        <Text style={{ color: '#fff', fontSize: 16 }}>{next ? next.s.summary : 'Check your kit each spring.'}</Text>
      </View>
      <Trail pct={done / steps.length} />
      <View style={{ backgroundColor: '#0c3a5b', padding: 18, paddingTop: 10, paddingBottom: 8, gap: 4 }}>
        {next && <Button label={next.p.done ? 'Continue' : 'Start'} color={t.fire} onPress={() => router.push(`/step/${next.s.id}`)} />}
        <TextButton label={`${done} of ${steps.length} steps done. See all`} onPress={() => router.push('/steps')} />
      </View>
    </View>
  );
}

/** After an emergency, recovery takes the place of getting ready. */
function Recovering({ groups }: { groups: GroupRow[] }) {
  const db = useSQLiteContext();
  const t = useTheme();
  const a = useQuery(getAnswers, {}).recovery ?? {};
  const i = RECOVERY_STEPS.findIndex((_, n) => !a[`r${n}`]);
  const done = RECOVERY_STEPS.filter((_, n) => a[`r${n}`]).length;
  return (
    <>
      <View style={{ borderRadius: 20, backgroundColor: t.lake, padding: 18, paddingBottom: 8, gap: 10 }}>
        <Text style={{ color: '#fff', fontSize: 15 }}>Recovering, one step at a time</Text>
        <Text accessibilityRole="header" style={{ color: '#fff', fontSize: 25, lineHeight: 30, fontWeight: '800' }}>{i < 0 ? 'You have done every step' : RECOVERY_STEPS[i]}</Text>
        {i === 0 && <Button label="Take photos" color={t.fire} onPress={() => router.push('/recover?part=record')} />}
        {i >= 0 && <Button label="This is done" color={i === 0 ? '#ffffff22' : t.fire} onPress={() => void setAnswer(db, 'recovery', `r${i}`, true)} />}
        <TextButton label={`${done} of ${RECOVERY_STEPS.length} steps done. See all`} onPress={() => router.push('/recover?part=steps')} />
      </View>
      <Links
        rows={[
          { href: '/recover?part=support', icon: 'heart-outline', title: 'Help you can get', detail: 'Money, a place to stay, someone to talk to' },
          ...groups.filter((g) => g.state === 'active' && !g.asking && !(g.broadcast && g.role !== 'organizer')).slice(0, 3).map((g) => how(g, 'How everyone is')),
        ]}
      />
      <Confirm
        label="Things are back to normal"
        sure="Home goes back to getting ready, and the recovery steps are unticked for next time. Your damage record stays."
        onConfirm={async () => {
          for (let n = 0; n < RECOVERY_STEPS.length; n++) await setAnswer(db, 'recovery', `r${n}`, false);
          await setSetting(db, 'recovering', false);
        }}
      />
    </>
  );
}

function TextButton({ label, onPress }: { label: string; onPress: () => void }) {
  return (
    <Pressable onPress={onPress} accessibilityRole="button" style={({ pressed }) => ({ minHeight: 44, alignItems: 'center', justifyContent: 'center', opacity: pressed ? 0.6 : 1 })}>
      <Text style={{ color: '#fff', fontSize: 16, fontWeight: '700', textAlign: 'center' }}>{label}</Text>
    </Pressable>
  );
}
