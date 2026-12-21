// "If I have not checked in by then, tell my people."
import { useSQLiteContext } from 'expo-sqlite';
import { useState } from 'react';
import { Text, View } from 'react-native';
import { Page } from '../components/Page';
import { when } from '../components/PersonRow';
import { Button, Card, Chip, Field, H, P } from '../components/ui';
import { getSetting, reachable, useQuery } from '../db';
import type { MyTimer } from '../lib/core/engine.ts';
import { enqueue } from '../lib/outbox';
import { textKeyContacts } from '../lib/sms';
import { enableReminders } from '../lib/reminders';
import { useEngine } from '../lib/sync';
import { useTheme } from '../lib/theme';
import { useLocationSharing } from '../lib/whereabouts';

const HOURS = [1, 2, 4, 8, 12, 24];
export default function Timer() {
  const db = useSQLiteContext();
  const t = useTheme();
  const engine = useEngine();
  const timer = useQuery((d) => getSetting<MyTimer | null>(d, 'timer', null), null);
  const reach = useQuery(reachable, 0);
  const place = useLocationSharing();
  const seen = useQuery(async (d) => {
    const mine = await getSetting<MyTimer | null>(d, 'timer', null);
    if (!mine) return [];
    const rows = await d.getAllAsync<{ name: string }>(
      `SELECT DISTINCT coalesce(nullif(m.name, ''), (SELECT p.name FROM people p WHERE p.remote_user = s.user_id LIMIT 1), 'A member') AS name
       FROM timer_seen s LEFT JOIN members m ON m.group_id = s.group_id AND m.user_id = s.user_id WHERE s.at >= ?`, mine.at);
    return rows.map((r) => r.name);
  }, []);
  const [hours, setHours] = useState(2);
  const [note, setNote] = useState('');
  const [now] = useState(Date.now);
  const [said, setSaid] = useState('');
  const on = !!timer && !timer.done;
  if (!engine) return <Page title="Timed check-in"><P>Getting ready…</P></Page>;
  return (
    <Page title="Timed check-in">
      {on ? (
        <>
          <Card style={{ borderWidth: 2, borderColor: timer.due < now ? t.red : t.lake }}>
            <P mute>{timer.due < now ? 'You were due to check in' : 'Check in by'}</P>
            <Text style={{ fontSize: 28, fontWeight: '800', color: t.ink }}>{when(timer.due)}</Text>
            {!!timer.note && <P>{timer.note}</P>}
          </Card>
          <Button label="I'm safe" color={t.safe} style={{ minHeight: 72 }} onPress={() => {
            void enqueue(db, 'checkin', "I'm safe.");
            setSaid('Done. Your people will see that you are safe.');
          }} />
          <View style={{ flexDirection: 'row', gap: 10 }}>
            <Button label="1 more hour" ghost style={{ flex: 1 }} onPress={() => engine.startTimer(Math.max(timer.due, Date.now()) + 3600_000, timer.note)} />
            <Button label="Cancel it" ghost style={{ flex: 1 }} onPress={() => engine.endTimer()} />
          </View>
          <Card style={{ borderLeftWidth: 5, borderLeftColor: seen.length ? t.safe : t.fire }}>
            <Text style={{ fontWeight: '800', color: t.ink }}>{seen.length ? `On the phone of: ${seen.join(', ')}` : "No one's phone has this yet"}</Text>
            <P size={15}>{seen.length
              ? 'If you do not check in, their app shows it a few minutes after that time, even if your phone is off.'
              : 'It arrives when they next open the app. Text someone now and ask them to open it, so you know someone will be told.'}</P>
          </Card>
          <Button label="Text my key contacts instead" ghost onPress={() => textKeyContacts(db, `I will check in by ${when(timer.due)}. If you have not heard from me by then, please call me. ${timer.note}`.trim()).then((r) => setSaid(r === 'sent' ? 'Text sent.' : r === 'no-contacts' ? 'No key contacts with a phone number yet. Add them in People.' : ''), () => {})} />
          {!!said && <P>{said}</P>}
          <P mute size={14}>Extending or cancelling needs a connection to reach them. They get a sound only if they turned on Reminders.</P>
        </>
      ) : (
        <>
          {!!said && <Card><P>{said}</P></Card>}
          <P>Driving out, working alone or heading into the backcountry? Choose a time. If you have not checked in by then, your people are told.</P>
          <H size={17}>I will check in within</H>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
            {HOURS.map((h) => <Chip key={h} label={h === 1 ? '1 hour' : `${h} hours`} on={hours === h} onPress={() => setHours(h)} />)}
          </View>
          <Field label="Where to and how (they will see this)" value={note} onChangeText={setNote} maxLength={200} placeholder="e.g. Driving to Castlegar on Highway 3A, blue Subaru" />
          <Button label="Start" color={t.fire} onPress={async () => {
            setSaid('');
            await engine.startTimer(Date.now() + hours * 3600_000, note.trim());
            await enableReminders(db).catch(() => false);
          }} />
          {!reach && <Card><P>You are not in a shared group or connected to anyone yet, so no one would be told. Invite someone in People first.</P></Card>}
          <P mute size={14}>
            This is not a rescue service. It needs a connection now, and your people need to open their app once after you start it. You will see whose phone has it. {place.groups > 0 ? 'While it runs, the groups you chose also see where you are.' : 'It does not share where you are, unless you turn that on for a group.'}
          </P>
        </>
      )}
    </Page>
  );
}
