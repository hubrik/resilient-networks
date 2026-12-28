// Settings: everything about how the app behaves, in one place, opened from the menu.
import { useLocalSearchParams } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { useState } from 'react';
import { Links, type LinkRow } from '../components/List';
import { LockGate, unlock } from '../components/LockGate';
import { Page, Toggle } from '../components/Page';
import { P } from '../components/ui';
import { UpdateCard } from '../components/UpdateToast';
import { getSetting, setSetting, useQuery } from '../db';
import { confirmOwner } from '../lib/account';
import { disablePush, enablePush, pushPossible, type PushState } from '../lib/push';
import { useRegion } from '../lib/region';
import { enableReminders, remindersPossible } from '../lib/reminders';
import { useEngine } from '../lib/sync';
import { VERSION } from '../lib/update';

const PUSH: Record<PushState, string> = {
  on: '', later: 'On. This finishes when you have a connection.', unavailable: 'Notifications are not available in this version of the app.',
  denied: "Notifications are turned off in your phone's settings for this app.",
};

const PARTS = { alerts: 'Notifications and reminders', emergency: 'Emergency options' } as const;
type Part = keyof typeof PARTS;

/** `part` opens one page of switches; without it, this lists them. */
export default function Settings() {
  const { part } = useLocalSearchParams<{ part?: string }>();
  const p = part === 'alerts' || part === 'emergency' ? part : null;
  return <Page title={p ? PARTS[p] : 'Settings'}><LockGate>{p ? <Switches part={p} /> : <Menu />}</LockGate></Page>;
}

function Menu() {
  const db = useSQLiteContext();
  const region = useRegion();
  const lock = useQuery((d) => getSetting(d, 'appLock', false), false);
  return (
    <>
      <UpdateCard />
      <Links
        rows={[
          { href: '/sharing', title: "What I'm sharing", detail: 'Who sees your check-ins and where you are', icon: 'eye-outline' },
          ...(pushPossible || remindersPossible ? [{ href: '/settings?part=alerts', title: PARTS.alerts, icon: 'notifications-outline' } as LinkRow] : []),
          { href: '/settings?part=emergency', title: PARTS.emergency, detail: 'Voice guidance and battery saver', icon: 'warning-outline' },
          { href: '/region', title: 'Region', detail: region.name, icon: 'location-outline' },
          { href: '/account', title: 'Backup and new phone', detail: 'If you lose or change this phone', icon: 'phone-portrait-outline' },
          { href: '/privacy', title: 'How privacy works here', icon: 'lock-closed-outline' },
          { href: '/help', title: 'Help and contact', detail: 'Email us, common questions, privacy policy', icon: 'help-circle-outline' },
        ]}
      />
      <Toggle label="App lock" hint="Face, fingerprint or passcode to open your people and records. Emergency never asks, and still shows your people's names and status." value={lock} onChange={async (v) => {
        if (!(await confirmOwner(v ? 'Turn on app lock' : 'Turn off app lock'))) return;
        unlock();
        await setSetting(db, 'appLock', v);
      }} />
      {!!VERSION && <P mute size={14}>Version {VERSION}</P>}
    </>
  );
}

function Switches({ part }: { part: Part }) {
  const db = useSQLiteContext();
  const engine = useEngine();
  const set = useQuery(async (d) => ({
    lowPower: await getSetting(d, 'lowPower', false), voice: await getSetting(d, 'voice', false),
    push: await getSetting(d, 'push', false), remind: await getSetting(d, 'reminders', false), seasonal: await getSetting(d, 'seasonal', true),
  }), { lowPower: false, voice: false, push: false, remind: false, seasonal: true });
  const [note, setNote] = useState('');
  const setPush = async (on: boolean) => {
    setNote('');
    if (!on) return disablePush(db).catch(() => {});
    setNote(engine ? PUSH[await enablePush(db, engine.ensureUser).catch(() => 'later' as const)] : PUSH.unavailable);
  };
  if (part === 'emergency') return (
    <>
      <Toggle label="Voice guidance" hint="Read every emergency screen out loud, hands-free." value={set.voice} onChange={(v) => setSetting(db, 'voice', v)} />
      <Toggle label="Battery saver" hint="Black screens in an emergency and fewer updates, to make your battery last." value={set.lowPower} onChange={(v) => setSetting(db, 'lowPower', v)} />
    </>
  );
  return (
    <>
      {pushPossible && <Toggle label="When someone checks in" hint="Or needs help, or asks how everyone is. The alert never says who or what." value={set.push} onChange={setPush} />}
      {remindersPossible && <Toggle label="Reminders" hint="Your timed check-ins, someone who is late to check in, meetings, and things in your kit that expire. Set by this phone, so they work offline." value={set.remind} onChange={async (v) => {
        setNote('');
        if (!v) return setSetting(db, 'reminders', false);
        if (!(await enableReminders(db).catch(() => false))) setNote(PUSH.denied);
      }} />}
      {remindersPossible && set.remind && <Toggle label="Seasonal check-ups" hint="Four a year: spring, wildfire season, before winter, and a privacy check in January." value={set.seasonal} onChange={(v) => setSetting(db, 'seasonal', v)} />}
      {!!note && <P mute size={14}>{note}</P>}
    </>
  );
}
