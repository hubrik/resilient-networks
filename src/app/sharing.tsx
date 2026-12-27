// "What I'm sharing": every group and person, and exactly what each one gets.
import { router } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { useState } from 'react';
import { Pressable, Text } from 'react-native';
import { LockGate } from '../components/LockGate';
import { useMyName } from '../components/MyName';
import { Page, Toggle } from '../components/Page';
import { when } from '../lib/when';
import { Button, Card, H, P } from '../components/ui';
import { kindOf } from '../content/kinds';
import { SharedPets } from '../components/Pets';
import { getConnections, getGroups, getSetting, setGroupShare, setSetting, useQuery } from '../db';
import { LocationShare } from '../components/LocationShare';
import { bluetoothPossible, enableBluetooth } from '../lib/bluetooth';
import { useEngine } from '../lib/sync';
import { sentSheets } from '../lib/core/sheet.ts';
import { useTheme } from '../lib/theme';
import { Links } from '../components/List';

export default function Sharing() {
  return <Page title="What I'm sharing"><LockGate><Body /></LockGate></Page>;
}

function Body() {
  const db = useSQLiteContext();
  const t = useTheme();
  const engine = useEngine();
  const name = useMyName();
  const groups = useQuery(getGroups, []).filter((g) => g.state !== 'local' && g.state !== 'left');
  const connections = useQuery(getConnections, []);
  const auto = useQuery((d) => getSetting(d, 'autoCheckin', true), true);
  const carry = useQuery((d) => getSetting(d, 'carryForOthers', false), false);
  const bt = useQuery((d) => getSetting(d, 'nearbyBluetooth', false), false);
  const [btNote, setBtNote] = useState('');
  const last = useQuery((d) => getSetting(d, 'lastSync', 0), 0);
  const sheets = useQuery(sentSheets, {} as Awaited<ReturnType<typeof sentSheets>>);
  const none = !groups.length && !connections.length;
  return (
    <>
      {none ? (
        <P>Nothing. Everything you have entered is only on this phone. Sharing starts when you join or invite someone.</P>
      ) : (
        <P>Everyone below sees your name{name ? ` (${name})` : ''}. Turn check-ins off for anyone, any time.</P>
      )}
      {groups.length > 0 && <H size={17}>Groups</H>}
      {groups.map((g) => (
        <Card key={g.id}>
          <Pressable onPress={() => router.push(`/group/${g.id}`)} accessibilityRole="button" style={{ minHeight: 44, justifyContent: 'center' }}>
            <Text style={{ fontWeight: '800', color: t.ink }}>{g.name}</Text>
            <P mute size={13}>{`${g.type} · ${g.broadcast ? 'Seen by organizers' : 'Seen by every member'}`}</P>
          </Pressable>
          <Toggle label="My check-ins" value={!!g.share_status} onChange={(v) => setGroupShare(db, g.id, 'share_status', v)} />
          {engine && !g.broadcast && !kindOf(g.kind)?.noLocation && <LocationShare id={g.id} level={g.share_location} />}
          {engine && <SharedPets group={g.id} />}
          {!!g.household && engine && <Toggle label="My household plan and kit list" value onChange={() => engine.setHousehold(g.id, false)} />}
        </Card>
      ))}
      {connections.length > 0 && <H size={17}>People I'm connected to</H>}
      {connections.map((c) => (
        <Toggle key={c.id} label={c.name ?? 'A code no one has used yet'} hint={sheets[c.id] ? `My check-ins. They also have my ${sheets[c.id].how} rescue sheet.` : 'My check-ins'} value={!!c.share_status} onChange={(v) => setGroupShare(db, c.id, 'share_status', v)} />
      ))}
      {connections.length > 0 && <Links rows={[{ href: '/sheet-share', title: 'My rescue sheet', detail: connections.filter((c) => sheets[c.id]).map((c) => c.name ?? 'Someone').join(', ') || 'Nobody has it', icon: 'home-outline' }]} />}
      <H size={17}>Everywhere</H>
      <Toggle label="Automatic check-in" hint="When you open Emergency, the groups and people above see that you did, and when." value={auto} onChange={(v) => setSetting(db, 'autoCheckin', v)} />
      <Toggle label="Carry check-ins for others" hint="With no signal, this phone holds other people's check-ins and sends them on when it can. You cannot read them. Uses a little storage." value={carry} onChange={(v) => setSetting(db, 'carryForOthers', v)} />
      {bluetoothPossible() && (
        <Toggle
          label="Pass check-ins by Bluetooth"
          hint="With no signal, or while Emergency is open, this phone swaps check-ins with nearby phones that have this on. Only the person's own groups can read them. Works while the app is open, and uses some battery."
          value={bt}
          onChange={async (v) => {
            setBtNote('');
            if (!v) return setSetting(db, 'nearbyBluetooth', false);
            const r = await enableBluetooth();
            if (r === 'ok' || r === 'off') await setSetting(db, 'nearbyBluetooth', true);
            setBtNote(r === 'off' ? 'Turn Bluetooth on in your phone settings for this to work.' : r === 'denied' ? 'Bluetooth was not allowed. You can allow it in your phone settings.' : r === 'unavailable' ? 'Bluetooth is not available on this phone.' : '');
          }}
        />
      )}
      {!!btNote && <P mute size={14}>{btNote}</P>}
      <H size={17}>Never shared</H>
      <P>Your contacts and their numbers, your private notes, your emergency cards, what you wrote under “If I die”, your documents and inventory, and your damage record. Your rescue sheet goes only to people you choose one at a time. Trip details go with a timed check-in to the people and groups that get your check-ins, except groups where only organizers see members. Your location goes only to groups where you turn it on, and only while Emergency or a timed check-in is open.</P>
      <P mute size={14}>Check-ins already sent stay with the people who received them, and are deleted from our computers after 30 days. A location is taken back when you close Emergency, and is deleted everywhere after three days.{last ? ` Last update: ${when(last)}.` : ''}</P>
      <Button label="How privacy works here" ghost onPress={() => router.push('/privacy')} />
    </>
  );
}
