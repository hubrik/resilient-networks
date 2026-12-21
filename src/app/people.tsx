// People: my network, my groups, and settings about them.
import { router, type Href } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import { LockGate, unlock } from '../components/LockGate';
import { Row, Toggle } from '../components/Page';
import { LateCard } from '../components/LateCard';
import { PersonRow } from '../components/PersonRow';
import { RollcallPrompt } from '../components/RollcallPrompt';
import { Button, Card, Chip, Field, H, P, Screen } from '../components/ui';
import { ORGANIZE } from '../content/organize';
import { CIRCLES, type Circle } from '../content/recover';
import { progress } from '../content/steps';
import { GROUP_KINDS, addGroup, getAnswers, getGroups, getPeople, getSetting, setSetting, useQuery, type Group } from '../db';
import { confirmOwner } from '../lib/account';
import { disablePush, enablePush, pushPossible, type PushState } from '../lib/push';
import { enableReminders, remindersPossible } from '../lib/reminders';
import { useEngine } from '../lib/sync';
import { useTheme } from '../lib/theme';

export default function People() {
  return (
    <Screen>
      <RollcallPrompt />
      <LateCard />
      <LockGate><Network /></LockGate>
    </Screen>
  );
}

const STATE: Record<Group['state'], string> = {
  local: 'only on this phone', joining: 'joining when connected', pending: 'waiting for an organizer', active: 'shared', left: 'no longer a member',
};
const PUSH: Record<PushState, string> = {
  on: '', later: 'On. This finishes when you have a connection.', unavailable: 'Notifications are not available in this version of the app.',
  denied: "Notifications are turned off in your phone's settings for this app.",
};

function Network() {
  const db = useSQLiteContext();
  const t = useTheme();
  const engine = useEngine();
  const people = useQuery(getPeople, []);
  const groups = useQuery(getGroups, []);
  const answers = useQuery(getAnswers, {});
  const set = useQuery(async (d) => ({
    auto: await getSetting(d, 'autoCheckin', true), lowPower: await getSetting(d, 'lowPower', false), voice: await getSetting(d, 'voice', false),
    lock: await getSetting(d, 'appLock', false), push: await getSetting(d, 'push', false), hood: await getSetting(d, 'neighbourhood', ''),
    remind: await getSetting(d, 'reminders', false), seasonal: await getSetting(d, 'seasonal', true),
  }), { remind: false, seasonal: true, auto: true, lowPower: false, voice: false, lock: false, push: false, hood: '' });
  const [note, setNote] = useState('');
  const orgDone = ORGANIZE.filter((s) => progress(s, answers).complete).length;
  const setPush = async (on: boolean) => {
    if (!on) return disablePush(db).catch(() => {});
    setNote(engine ? PUSH[await enablePush(db, engine.ensureUser).catch(() => 'later' as const)] : PUSH.unavailable);
  };

  return (
    <>
      <H>My people</H>
      {people.length === 0 && <P mute>Add the people you'd want to reach in an emergency: household, family, your out-of-area contact, neighbours, and local places like a muster point.</P>}
      {(Object.keys(CIRCLES) as Circle[]).map((c) => {
        const list = people.filter((p) => p.circle === c);
        if (!list.length) return null;
        return (
          <View key={c} style={{ gap: 6 }}>
            <P mute size={13}>{CIRCLES[c]}</P>
            {list.map((p) => <PersonRow key={p.id} p={p} onPress={() => router.push(`/person/${p.id}`)} />)}
          </View>
        );
      })}
      <Button label="Add from my contacts" color={t.fire} onPress={() => router.push('/person/new?pick=1')} />
      <View style={{ flexDirection: 'row', gap: 10 }}>
        <Button label="Add by hand" ghost style={{ flex: 1 }} onPress={() => router.push('/person/new')} />
        <Button label="Connect phones" ghost style={{ flex: 1 }} onPress={() => router.push('/connect')} />
      </View>

      <H>My groups</H>
      <P mute size={14}>Any size: your household, your street, Heddlestone, all the way up to a city or region. You choose what each group can see.</P>
      {groups.map((g) => (
        <Pressable key={g.id} onPress={() => router.push(`/group/${g.id}`)} accessibilityRole="button">
          <Row title={g.name} detail={`${g.kind} · ${STATE[g.state]}`} right={<Text style={{ color: t.fireText, fontWeight: '700' }}>Open</Text>} />
        </Pressable>
      ))}
      <Button label="Join a group" onPress={() => router.push('/join')} />
      <NewGroup hood={set.hood} />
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
      {([['/sharing', "What I'm sharing"], ['/account', 'Account, backup and new phone'], ['/privacy', 'Privacy']] as [Href, string][]).map(([href, label]) => (
        <Button key={label} label={label} ghost onPress={() => router.push(href)} />
      ))}
      <Toggle label="Automatic check-in" hint="When you open Emergency, your groups and connected people see that you did, and when." value={set.auto} onChange={(v) => setSetting(db, 'autoCheckin', v)} />
      {pushPossible && <Toggle label="Notifications" hint="When someone checks in, needs help or starts a roll call. The alert never says who or what." value={set.push} onChange={setPush} />}
      {remindersPossible && <Toggle label="Reminders" hint="Your timed check-ins, someone who is late to check in, meetings, and things in your kit that expire. Set by this phone, so they work offline." value={set.remind} onChange={async (v) => {
        if (!v) return setSetting(db, 'reminders', false);
        if (!(await enableReminders(db).catch(() => false))) setNote(PUSH.denied);
      }} />}
      {remindersPossible && set.remind && <Toggle label="Seasonal check-ups" hint="Four a year: spring, wildfire season, before winter, and a privacy check in January." value={set.seasonal} onChange={(v) => setSetting(db, 'seasonal', v)} />}
      {!!note && <P mute size={14}>{note}</P>}
      <Toggle label="App lock" hint="Face, fingerprint or passcode to open your people and records. Emergency never asks, and still shows your people's names and status." value={set.lock} onChange={async (v) => {
        if (!(await confirmOwner(v ? 'Turn on app lock' : 'Turn off app lock'))) return;
        unlock();
        await setSetting(db, 'appLock', v);
      }} />
      <Toggle label="Battery saver" hint="Black screens in an emergency and fewer updates, to make your battery last." value={set.lowPower} onChange={(v) => setSetting(db, 'lowPower', v)} />
      <Toggle label="Voice guidance" hint="Read every emergency screen out loud, hands-free." value={set.voice} onChange={(v) => setSetting(db, 'voice', v)} />
    </>
  );
}

/** Its own component, so typing redraws only this. */
function NewGroup({ hood }: { hood: string }) {
  const db = useSQLiteContext();
  const [gName, setGName] = useState('');
  const [gKind, setGKind] = useState<string>('Family');
  const newGroup = async () => {
    if (!gName.trim()) return;
    const id = await addGroup(db, gName.trim(), gKind);
    setGName('');
    router.push(`/group/${id}`);
  };
  return (
    <Card style={{ gap: 10 }}>
      <Field label="Or start one" value={gName} onChangeText={setGName} placeholder={`e.g. ${hood || 'Our street'}`} />
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
        {GROUP_KINDS.map((k) => <Chip key={k} label={k} on={gKind === k} onPress={() => setGKind(k)} />)}
      </View>
      <Button label="Create group" onPress={newGroup} />
    </Card>
  );
}
