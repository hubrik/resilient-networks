// One screen for the drive out: big, short and in order.
import { router, useLocalSearchParams } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { useState } from 'react';
import { Linking } from 'react-native';
import { EmergencyScreen, Fact, Head, Panel, Status, Step, Steps } from '../components/EmergencyKit';
import { GoTo } from '../components/GoTo';
import { close } from '../components/Page';
import { useGoHome } from '../lib/nav';
import { when } from '../lib/when';
import { Button, LinkButton, P } from '../components/ui';
import { getAnswers, getPeople, getSetting, setSetting, useQuery } from '../db';
import type { MyTimer } from '../lib/core/engine.ts';
import { useWhereTo } from '../lib/goto';
import { useHere } from '../lib/here';
import { enqueue } from '../lib/outbox';
import { getHomePets } from '../lib/pets';
import { useRegion } from '../lib/region';
import { useEngine } from '../lib/sync';
import { useTheme } from '../lib/theme';
import { useEmergencyOpen, useLocationSharing } from '../lib/whereabouts';

export default function Evacuate() {
  const db = useSQLiteContext();
  // The danger they are leaving, so that this screen names the same place as the one before it.
  const { plan = 'wildfire', near } = useLocalSearchParams<{ plan?: string; near?: string }>();
  const { here, recent } = useHere();
  const spot = recent ? here : null;
  const to = useWhereTo(spot).to(plan, !near);
  const lowPower = useQuery((d) => getSetting(d, 'lowPower', false), false);
  const t = useTheme(lowPower);
  const engine = useEngine();
  const goHome = useGoHome();
  const a = useQuery(getAnswers, {});
  const home = useQuery(getPeople, []).filter((p) => p.circle === 'household' || p.i_check_on);
  const timer = useQuery((d) => getSetting<MyTimer | null>(d, 'timer', null), null);
  const inBC = useRegion().id?.startsWith('ca-bc');
  const place = useLocationSharing();
  const [tick, setTick] = useState<Record<string, boolean>>({});
  const [note, setNote] = useState('');
  const [arrived, setArrived] = useState(false);
  useEmergencyOpen(!arrived);
  const s = (step: string, key: string) => String(a[step]?.[key] ?? '');
  const pets = ((a.household?.pets as string[] | undefined) ?? []).some((p) => p !== 'None');
  const homePets = useQuery(getHomePets, []);
  const job = (key: string, label: string, go?: { label: string; onPress: () => void }) => ({ key, label, go });
  const call = (phone: string) => Linking.openURL(`tel:${phone.replace(/[^\d+]/g, '')}`).catch(() => setNote('This device cannot make calls.'));
  const jobs = [
    job('bag', 'Grab-and-go bag, medication, glasses', { label: 'Open my bag list', onPress: () => router.push('/step/bag?now=1') }),
    job('fuel', 'Enough fuel or charge to get there'),
    ...homePets.map((p) => job(p.id, `${p.what}: ${p.type === 'Dog' ? 'leash' : p.type === 'Livestock' ? 'halter or trailer' : 'carrier'}, food and medication`, { label: `Open ${p.what}'s details`, onPress: () => router.push(`/pet/${p.id}`) })),
    ...(pets && !homePets.length ? [job('pets', 'Pets, leash or carrier')] : []),
    ...home.map((p) => job(p.id, `${p.name} is with me, or I know where they are`, p.phone ? { label: `Call ${p.name}`, onPress: () => call(p.phone!) } : undefined)),
    job('door', 'Windows and doors closed'),
  ];
  const on = !!timer && !timer.done;
  return (
    <EmergencyScreen id={arrived ? 'arrived' : 'drive'} saver={lowPower} title="Leaving now" icon="car" onClose={close}>
      {arrived ? (
        <>
          <Head icon="shield-checkmark" text="Glad you made it." />
          <P>Your groups will see that you are safe. Register with your local reception centre or evacuee service if there is one, so officials know too.</P>
          <Button label="Next: recovery steps" icon="arrow-forward" color={t.lake2} style={{ minHeight: 60 }} onPress={() => { void setSetting(db, 'recovering', true); goHome('/'); }} />
        </>
      ) : (
        <>
          <P>Follow officials if they send you another way. Never drive through water or fire.</P>
          <Panel title="Your way out">
            <Fact big first icon="navigate" label="Take this route" value={s('routes', 'main')} />
            <Fact big icon="git-branch" label="If it is blocked" value={s('routes', 'second')} />
            <GoTo big to={to} leaving={!near} here={spot} label="Go to" />
          </Panel>
          <Button label="Which way to my places" icon="compass" ghost onPress={() => router.push('/places')} />
          <Steps title="Before you go">
            {jobs.map(({ key, label, go }, n) => <Step key={key} n={n + 1} label={label} go={go} checked={!!tick[key]} onToggle={() => setTick((x) => ({ ...x, [key]: !x[key] }))} />)}
          </Steps>
          {!!note && <P>{note}</P>}
          <Button label={on ? `Checking in by ${when(timer.due)}` : 'Tell my people if I do not arrive'} icon="timer" color={t.lake2} style={{ minHeight: 60 }} onPress={() => router.push('/timer')} />
          {inBC && <LinkButton link={{ label: 'Road conditions: DriveBC', url: 'https://www.drivebc.ca/' }} />}
          <Button big label="I have arrived and I'm safe" icon="shield-checkmark" color={t.safe} style={{ minHeight: 72, borderRadius: 20 }} onPress={() => {
            void enqueue(db, 'checkin', "I have arrived and I'm safe.");
            void engine?.endTimer();
            setArrived(true);
          }} />
          <Status icon="location">{place.active ? `Sharing where you are with ${place.groups} ${place.groups === 1 ? 'group' : 'groups'} until you arrive or close this.` : 'Not sharing where you are.'} Do not use your phone while driving: ask a passenger, or stop somewhere safe.</Status>
        </>
      )}
    </EmergencyScreen>
  );
}
