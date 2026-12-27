// Home: what needs you first, then what to do next, most important first.
import { Redirect, router } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { Text, View } from 'react-native';
import { AlertsCard } from '../components/AlertsCard';
import { DrillCards } from '../components/DrillCard';
import { LateCard, useNow } from '../components/LateCard';
import { Links, type LinkRow } from '../components/List';
import { NextUp, TextButton } from '../components/NextUp';
import { FreshNotices } from '../components/Notices';
import { Confirm } from '../components/Page';
import { when } from '../lib/when';
import { RollcallPrompt } from '../components/RollcallPrompt';
import { Screen } from '../components/Screen';
import { Button, P } from '../components/ui';
import { RECOVERY_STEPS } from '../content/recover';
import { getAnswers, getSetting, getUnanswered, setAnswer, setSetting, useQuery } from '../db';
import { useAlerts } from '../lib/alerts';
import { isEvacuation, touches } from '../lib/core/alerts.ts';
import type { MyTimer } from '../lib/core/engine.ts';
import { useRegion } from '../lib/region';
import { getGroupRows, type GroupRow } from '../lib/roster';
import { useTheme } from '../lib/theme';
import { getMyTodos } from '../lib/todo';
import { named } from '../lib/core/kind.ts';

export default function Home() {
  const region = useRegion();
  const timer = useQuery((d) => getSetting<MyTimer | null>(d, 'timer', null), null);
  const recovering = useQuery((d) => getSetting(d, 'recovering', false), false);
  const asked = useQuery(getUnanswered, []).length > 0;
  // Told to leave, or to be ready to, here or at a place that matters: getting ready for later can wait.
  const danger = useAlerts().alerts.some((a) => touches(a) && isEvacuation(a));
  const groups = useQuery(getGroupRows, []);
  const asking = groups.filter((g) => g.asking);

  if (region.ready && !region.id) return <Redirect href="/welcome" />;

  const waiting = groups.filter((g) => g.joining);
  const timed = !!timer && !timer.done;
  const trip: LinkRow = { href: '/timer', icon: 'timer-outline', title: timed ? 'Timed check-in is on' : 'Going somewhere?', detail: timed ? `Check in by ${when(timer.due)}` : 'Let your people know when to expect you' };
  return (
    <Screen title="Home" logo>
      <RollcallPrompt />
      <LateCard />
      {asking.length > 0 && <Links rows={asking.map((g) => how(g, 'How everyone is'))} />}
      <AlertsCard />
      <DrillCards />
      <FreshNotices />
      {waiting.length > 0 && <Links rows={waiting.map((g) => ({ key: g.id, href: `/everyone?group=${g.id}`, icon: 'person-add-outline', title: g.joining === 1 ? 'Someone would like to join' : `${g.joining} people would like to join`, detail: `${named(g)}. Confirm that you know them` }))} />}
      <Promised />
      {recovering ? <><Recovering groups={groups} /><Links rows={[trip]} /></>
        : asked || danger ? <><P mute>Getting ready can wait. Your next step will be here when you want it.</P><Links rows={[trip]} /></>
          : <NextUp also={trip} />}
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

const how = (g: GroupRow, title: string): LinkRow => ({ key: g.id, href: `/everyone?group=${g.id}`, icon: 'people-outline', title, detail: `${named(g)}: ${g.summary}` });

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
