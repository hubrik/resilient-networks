// Who has my rescue sheet. One person at a time, over the private connection between two phones.
import { router } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { useState } from 'react';
import { Text, View } from 'react-native';
import { Links } from '../components/List';
import { LockGate } from '../components/LockGate';
import { Page } from '../components/Page';
import { Button, Card, Chip, H, P } from '../components/ui';
import { useQuery } from '../db';
import { giveSheet, sentSheets, sheetPeople, type How } from '../lib/core/sheet.ts';
import { useEngine } from '../lib/sync';
import { useTheme } from '../lib/theme';
import { getSheet, shownSheet } from '../lib/vital';

export default function SheetShare() {
  return <Page title="Send my rescue sheet"><LockGate><Body /></LockGate></Page>;
}

type Person = Awaited<ReturnType<typeof sheetPeople>>[number];
const WORDS: Record<How, string> = { full: 'Full sheet', short: 'Short sheet' };
function Body() {
  const people = useQuery(sheetPeople, null as Person[] | null);
  const ready = useQuery(async (d) => (await getSheet(d)).checked > 0, null as boolean | null);
  if (!people || ready === null) return null;
  if (!ready) return <><P>Fill in your rescue sheet first.</P><Button label="Fill it in" onPress={() => router.replace('/sheet')} /></>;
  return (
    <>
      <P>Send it now, so they have it before anything goes wrong. It then opens on their phone with no signal.</P>
      <Card>
        <P>It says who needs help and how to get into your home. Choose people you would trust with a key.</P>
        <P size={15}>If someone controls or frightens you, talk to a support worker before you send or take back a sheet, on a device that person cannot reach. In BC, VictimLinkBC answers day and night at 1-800-563-0808.</P>
      </Card>
      <Links rows={[{ href: '/sheet-view', title: 'What they would see', detail: 'The full sheet and the short one', icon: 'eye-outline' }]} />
      <H size={17}>People I'm connected to</H>
      {!people.length && (
        <>
          <P>Nobody yet. Connect your two phones first. That makes a private line for the two of you.</P>
          <Button label="Connect in person" onPress={() => router.push('/connect')} />
        </>
      )}
      {people.map((p) => <One key={p.group} p={p} />)}
      <P mute size={14}>Never to a group, and never to its organizers. Changes you make later reach everyone listed here. Taking it back removes it when their phone next connects. They may have copied it before then.</P>
    </>
  );
}

function One({ p }: { p: Person }) {
  const db = useSQLiteContext();
  const t = useTheme();
  const engine = useEngine();
  const sent = useQuery(sentSheets, {} as Awaited<ReturnType<typeof sentSheets>>)[p.group];
  const [ask, setAsk] = useState<How | 'none' | null>(null);
  const [note, setNote] = useState('');
  if (!engine) return null;
  const now: How | 'none' = sent?.how ?? 'none';
  const go = async () => {
    const to = ask!;
    setAsk(null);
    setNote('');
    await giveSheet(db, engine, p.group, to === 'none' ? null : await shownSheet(db, to)).catch((e: Error) => setNote(e.message));
  };
  const label = (x: How | 'none') => (x === 'none' ? 'Nothing' : WORDS[x]);
  return (
    <Card style={{ gap: 10 }}>
      <Text style={{ fontWeight: '800', fontSize: 17, color: t.ink }}>{p.name}</Text>
      <P mute size={14}>
        {!sent ? 'Has nothing from this sheet.'
          : sent.arrived ? `Has your ${WORDS[sent.how].toLowerCase()} on their phone.`
            : `${WORDS[sent.how]} sent, but not on their phone yet. Ask them to open the app. If it still does not arrive, their app needs an update before it can read a sheet.`}
      </P>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
        {(['none', 'short', 'full'] as const).map((x) => <Chip key={x} label={label(x)} on={(ask ?? now) === x} onPress={() => setAsk(x === now ? null : x)} />)}
      </View>
      {ask && (
        <>
          <P>{ask === 'none' ? `Take it back from ${p.name}?` : sent ? `Change what ${p.name} has to the ${WORDS[ask].toLowerCase()}?` : `Send the ${WORDS[ask].toLowerCase()} to ${p.name}?`}</P>
          {ask !== 'none' && !p.verified && <P size={15}>You have not checked in person that this is their phone. When you are together, compare the pictures on their page in My people.</P>}
          <View style={{ flexDirection: 'row', gap: 8 }}>
            <Button label="Go back" ghost style={{ flex: 1 }} onPress={() => setAsk(null)} />
            <Button label={ask === 'none' ? 'Take it back' : sent ? 'Change it' : 'Send it'} color={t.fire} style={{ flex: 1 }} onPress={() => void go()} />
          </View>
        </>
      )}
      {!!note && <P>{note}</P>}
    </Card>
  );
}
