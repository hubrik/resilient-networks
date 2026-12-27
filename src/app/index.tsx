// Home: anything urgent, one thing to do next, and one row for everything that can wait.
import { Redirect, router } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { Text, View } from 'react-native';
import { AlertsCard } from '../components/AlertsCard';
import { DrillCards } from '../components/DrillCard';
import { LateCard } from '../components/LateCard';
import { Links, type LinkRow } from '../components/List';
import { NextUp, TextButton } from '../components/NextUp';
import { UrgentNotices } from '../components/Notices';
import { Confirm } from '../components/Page';
import { RollcallPrompt } from '../components/RollcallPrompt';
import { Screen } from '../components/Screen';
import { Button, P } from '../components/ui';
import { RECOVERY_STEPS } from '../content/recover';
import { getAnswers, setAnswer, setSetting, useQuery } from '../db';
import { useMore } from '../lib/more';
import { useRegion } from '../lib/region';
import type { GroupRow } from '../lib/roster';
import { useTheme } from '../lib/theme';
import { named } from '../lib/core/kind.ts';

export default function Home() {
  const region = useRegion();
  const { found, groups, recovering, ready, running, row } = useMore();
  const asking = groups.filter((g) => g.asking);

  if (region.ready && !region.id) return <Redirect href="/welcome" />;

  return (
    <Screen title="Home" logo>
      <RollcallPrompt />
      <LateCard />
      {asking.length > 0 && <Links rows={asking.map((g) => how(g, 'How everyone is'))} />}
      <AlertsCard />
      <DrillCards />
      <UrgentNotices />
      {running && <Links rows={[running]} />}
      {recovering ? <Recovering groups={groups} />
        : !ready ? <P mute>Getting ready can wait. Your next step will be here when you want it.</P>
          : found && <NextUp found={found} />}
      {row && <Links rows={[row]} />}
    </Screen>
  );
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
