// Someone's timed check-in: their trip details, and once they are late, what to do and what to say.
import { useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Linking, Share, Text, View } from 'react-native';
import { useNow } from '../components/LateCard';
import { Links } from '../components/List';
import { LockGate } from '../components/LockGate';
import { Page } from '../components/Page';
import { Button, Card, H, LinkButton, P } from '../components/ui';
import { Lines } from '../components/Vital';
import { getPeople, useQuery } from '../db';
import { overdue } from '../lib/core/plan.ts';
import { gotSheets, type Shown } from '../lib/core/sheet.ts';
import { overdueWords, readTrip, tripLines } from '../lib/core/trip.ts';
import { useRegion } from '../lib/region';
import { getTimers } from '../lib/reminders';
import { useTheme } from '../lib/theme';
import { when } from '../lib/when';
import { openMap } from '../lib/whereabouts';

type Timer = Awaited<ReturnType<typeof getTimers>>[number];
export default function Overdue() {
  const { group = '', user = '' } = useLocalSearchParams<{ group?: string; user?: string }>();
  // A connection may have more than a group was sent, so take the copy with trip details.
  const x = useQuery(async (d) => {
    const all = (await getTimers(d)).filter((i) => i.user_id === user);
    return all.find((i) => i.trip) ?? all.find((i) => i.group_id === group) ?? null;
  }, null as Timer | null, `${group}|${user}`);
  const now = useNow();
  const late = !!x && overdue(x, x.safeAt, now);
  return (
    <Page title={!x ? 'Timed check-in' : late ? `${x.name} is overdue` : `${x.name}'s trip`}>
      <LockGate>{!x ? <P>This check-in is over. They checked in, or cancelled it.</P> : late ? <Late x={x} /> : <Early x={x} />}</LockGate>
    </Page>
  );
}

/** They are not late, so the details wait behind one more tap. */
function Early({ x }: { x: Timer }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <P>{x.name} plans to check in by {when(x.due)}{x.note ? `: ${x.note}` : '.'}</P>
      {!open && <P mute>They sent these in case they are late. There is no need to read them before then.</P>}
      {open ? <Lines rows={tripLines(readTrip(x.trip))} /> : <Button label="Open anyway" ghost onPress={() => setOpen(true)} />}
    </>
  );
}

function Late({ x }: { x: Timer }) {
  const t = useTheme();
  const inBC = useRegion().id?.startsWith('ca-bc');
  const phone = useQuery(getPeople, []).find((p) => p.remote_user === x.user_id)?.phone;
  const got = useQuery(async (d) => (await gotSheets(d)).find((s) => s.user === x.user_id) ?? null, null as { group: string; user: string; sheet: Shown } | null, x.user_id);
  const place = useQuery((d) => d.getFirstAsync<{ lat: number; lon: number; exact: number; at: number }>('SELECT * FROM locations WHERE user_id = ? AND lat IS NOT NULL ORDER BY exact DESC, at DESC', x.user_id), null, x.user_id);
  const heard = useQuery((d) => d.getFirstAsync<{ at: number }>('SELECT max(at) AS at FROM checkins WHERE user_id = ?', x.user_id), null, x.user_id);
  const [note, setNote] = useState('');
  const dial = (tel: string) => void Linking.openURL(`tel:${tel.replace(/[^\d+]/g, '')}`).catch(() => setNote('This device cannot make calls. Use another phone.'));
  const words = overdueWords({
    name: x.name, due: when(x.due), started: when(x.at), note: x.note, trip: readTrip(x.trip), sheet: got?.sheet,
    heard: heard?.at && heard.at > x.at ? `They last sent word ${when(heard.at)}, from the app.` : `They started this check-in ${when(x.at)}.`,
  });
  const steps: [string, string][] = [
    ['Call or text them', 'Their phone may only be off, or out of range.'],
    ['Ask the people around them', 'Whoever they live with, or were meeting.'],
    ['Still nothing, and you are worried? Call the police', `Call 911 if they may be in danger, hurt, or lost outdoors. Otherwise call the local police line.${inBC ? ' In BC there is no waiting period to report someone missing.' : ''} Police call in search and rescue.`],
  ];
  return (
    <>
      <P>They planned to check in by {when(x.due)}{x.note ? `: ${x.note}` : '.'}</P>
      <Card style={{ gap: 14 }}>
        {steps.map(([a, b], i) => (
          <View key={a} style={{ flexDirection: 'row', gap: 10 }}>
            <Text style={{ width: 22, fontWeight: '800', fontSize: 18, color: t.redText }}>{i + 1}</Text>
            <View style={{ flex: 1 }}><Text style={{ fontWeight: '800', fontSize: 17, color: t.ink }}>{a}</Text><P size={15}>{b}</P></View>
          </View>
        ))}
      </Card>
      {!!phone && <Button label={`Call ${x.name}`} icon="call" onPress={() => dial(phone)} />}
      <Button label="Call 911" icon="call" color={t.red} onPress={() => dial('911')} />
      {!!note && <P>{note}</P>}
      <H size={18}>What to say</H>
      <P mute size={14}>Read these out. Police ask for them in about this order.</P>
      <Lines rows={words} />
      {!!place && <Button label={`${place.exact ? 'Where they were' : 'Roughly where they were'}, ${when(place.at)}`} icon="location-outline" ghost onPress={() => openMap(place.lat, place.lon, x.name)} />}
      {!!got && <Links rows={[{ href: `/sheet-view?from=${got.group}`, title: `${x.name}'s rescue sheet`, detail: got.sheet.photo ? 'With a photo police can use' : 'What they look like, and their home', icon: 'home-outline' }]} />}
      <Button label="Send these words to someone" icon="share-outline" ghost onPress={() => void Share.share({ message: words.map(([a, b]) => `${a}: ${b}`).join('\n') }).catch(() => {})} />
      {inBC && <LinkButton link={{ label: 'RCMP in BC: report a missing person', url: 'https://rcmp.ca/en/bc/contact/report-missing-persons' }} />}
      <P mute size={13}>Not yet reviewed by police or search and rescue.</P>
    </>
  );
}
