// Settings: everything about how the app behaves, in one place, behind the gear on Home.
import { useSQLiteContext } from 'expo-sqlite';
import { useState } from 'react';
import { Links } from '../components/List';
import { LockGate, unlock } from '../components/LockGate';
import { Page, Toggle } from '../components/Page';
import { H, P } from '../components/ui';
import { getSetting, setSetting, useQuery } from '../db';
import { confirmOwner } from '../lib/account';
import { disablePush, enablePush, pushPossible, type PushState } from '../lib/push';
import { useRegion } from '../lib/region';
import { enableReminders, remindersPossible } from '../lib/reminders';
import { useEngine } from '../lib/sync';

const PUSH: Record<PushState, string> = {
  on: '', later: 'On. This finishes when you have a connection.', unavailable: 'Notifications are not available in this version of the app.',
  denied: "Notifications are turned off in your phone's settings for this app.",
};

export default function Settings() {
  return <Page title="Settings"><LockGate><Body /></LockGate></Page>;
}

function Body() {
  const db = useSQLiteContext();
  const engine = useEngine();
  const region = useRegion();
  const set = useQuery(async (d) => ({
    lowPower: await getSetting(d, 'lowPower', false), voice: await getSetting(d, 'voice', false), lock: await getSetting(d, 'appLock', false),
    push: await getSetting(d, 'push', false), remind: await getSetting(d, 'reminders', false), seasonal: await getSetting(d, 'seasonal', true),
  }), { lowPower: false, voice: false, lock: false, push: false, remind: false, seasonal: true });
  const [note, setNote] = useState('');
  const setPush = async (on: boolean) => {
    setNote('');
    if (!on) return disablePush(db).catch(() => {});
    setNote(engine ? PUSH[await enablePush(db, engine.ensureUser).catch(() => 'later' as const)] : PUSH.unavailable);
  };
  return (
    <>
      <Links
        rows={[
          { href: '/sharing', title: "What I'm sharing", detail: 'Who sees your check-ins and where you are', icon: 'eye-outline' },
          { href: '/region', title: 'Region', detail: region.name, icon: 'location-outline' },
          { href: '/account', title: 'Account, backup and new phone', icon: 'phone-portrait-outline' },
          { href: '/privacy', title: 'How privacy works here', icon: 'lock-closed-outline' },
        ]}
      />
      {(pushPossible || remindersPossible) && <H size={17}>Notifications</H>}
      {pushPossible && <Toggle label="When someone checks in" hint="Or needs help, or asks how everyone is. The alert never says who or what." value={set.push} onChange={setPush} />}
      {remindersPossible && <Toggle label="Reminders" hint="Your timed check-ins, someone who is late to check in, meetings, and things in your kit that expire. Set by this phone, so they work offline." value={set.remind} onChange={async (v) => {
        setNote('');
        if (!v) return setSetting(db, 'reminders', false);
        if (!(await enableReminders(db).catch(() => false))) setNote(PUSH.denied);
      }} />}
      {remindersPossible && set.remind && <Toggle label="Seasonal check-ups" hint="Four a year: spring, wildfire season, before winter, and a privacy check in January." value={set.seasonal} onChange={(v) => setSetting(db, 'seasonal', v)} />}
      {!!note && <P mute size={14}>{note}</P>}
      <H size={17}>In an emergency</H>
      <Toggle label="Voice guidance" hint="Read every emergency screen out loud, hands-free." value={set.voice} onChange={(v) => setSetting(db, 'voice', v)} />
      <Toggle label="Battery saver" hint="Black screens in an emergency and fewer updates, to make your battery last." value={set.lowPower} onChange={(v) => setSetting(db, 'lowPower', v)} />
      <H size={17}>This phone</H>
      <Toggle label="App lock" hint="Face, fingerprint or passcode to open your people and records. Emergency never asks, and still shows your people's names and status." value={set.lock} onChange={async (v) => {
        if (!(await confirmOwner(v ? 'Turn on app lock' : 'Turn off app lock'))) return;
        unlock();
        await setSetting(db, 'appLock', v);
      }} />
    </>
  );
}
