// One screen for the drive out: big, short and in order.
import { router } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { useState } from 'react';
import { ScrollView, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { close } from '../components/Page';
import { useGoHome } from '../lib/nav';
import { when } from '../components/PersonRow';
import { Button, Card, CheckRow, LinkButton, P } from '../components/ui';
import { getAnswers, getPeople, getSetting, setSetting, useQuery } from '../db';
import type { MyTimer } from '../lib/core/engine.ts';
import { enqueue } from '../lib/outbox';
import { useRegion } from '../lib/region';
import { useEngine } from '../lib/sync';
import { useTheme } from '../lib/theme';
import { useEmergencyOpen, useLocationSharing } from '../lib/whereabouts';

export default function Evacuate() {
  const db = useSQLiteContext();
  const t = useTheme();
  const engine = useEngine();
  const goHome = useGoHome();
  const a = useQuery(getAnswers, {});
  const home = useQuery(getPeople, []).filter((p) => p.circle === 'household' || p.i_check_on);
  const timer = useQuery((d) => getSetting<MyTimer | null>(d, 'timer', null), null);
  const inBC = useRegion().id?.startsWith('ca-bc');
  const place = useLocationSharing();
  const [tick, setTick] = useState<Record<string, boolean>>({});
  const [arrived, setArrived] = useState(false);
  useEmergencyOpen(!arrived);
  const s = (step: string, key: string) => String(a[step]?.[key] ?? '');
  const pets = ((a.household?.pets as string[] | undefined) ?? []).some((p) => p !== 'None');
  const row = (id: string, label: string) => <CheckRow key={id} big label={label} checked={!!tick[id]} onToggle={() => setTick((x) => ({ ...x, [id]: !x[id] }))} />;
  const big = { fontSize: 24, fontWeight: '800' as const, color: t.ink };
  const line = (label: string, v: string) => <Card><P mute size={14}>{label}</P><Text style={big}>{v || 'Not set yet'}</Text></Card>;
  const on = !!timer && !timer.done;
  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: t.red }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', padding: 12 }}>
        <Text accessibilityRole="header" maxFontSizeMultiplier={1.5} style={{ flex: 1, color: '#fff', fontSize: 20, fontWeight: '800' }}>Leaving now</Text>
        <Button label="Close" color="#00000033" onPress={close} max={1.5} />
      </View>
      <ScrollView style={{ backgroundColor: t.emergencyBg }} contentContainerStyle={{ padding: 18, gap: 14, paddingBottom: 48 }}>
        {arrived ? (
          <>
            <Text style={big}>Glad you made it.</Text>
            <P>Your groups will see that you are safe. Register with your local reception centre or evacuee service if there is one, so officials know too.</P>
            <Button label="Next: recovery steps" onPress={() => { void setSetting(db, 'recovering', true); goHome('/'); }} />
          </>
        ) : (
          <>
            <P>Follow officials if they send you another way. Never drive through water or fire.</P>
            {line('Take this route', s('routes', 'main'))}
            {line('If it is blocked', s('routes', 'second'))}
            {line('Go to', s('plan', 'meetFar') || s('plan', 'meet'))}
            <Button label="Which way to my places" ghost onPress={() => router.push('/places')} />
            {row('bag', 'Grab-and-go kit, medication, glasses')}
            {row('fuel', 'Enough fuel or charge to get there')}
            {pets && row('pets', 'Pets, leash or carrier')}
            {home.map((p) => row(p.id, `${p.name} is with me, or I know where they are`))}
            {row('door', 'Windows and doors closed')}
            <Button label={on ? `Checking in by ${when(timer.due)}` : 'Tell my people if I do not arrive'} color={t.lake} onPress={() => router.push('/timer')} />
            {inBC && <LinkButton link={{ label: 'Road conditions: DriveBC', url: 'https://www.drivebc.ca/' }} />}
            <Button label="I have arrived and I'm safe" color={t.safe} style={{ minHeight: 72 }} onPress={() => {
              void enqueue(db, 'checkin', "I have arrived and I'm safe.");
              void engine?.endTimer();
              setArrived(true);
            }} />
            <P mute size={14}>{place.active ? `Sharing where you are with ${place.groups} ${place.groups === 1 ? 'group' : 'groups'} until you arrive or close this.` : 'Not sharing where you are.'} Do not use your phone while driving: ask a passenger, or stop somewhere safe.</P>
          </>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}
