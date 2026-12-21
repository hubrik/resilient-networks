// Messages from a group's organizers. Always labelled as theirs, so they
// cannot be taken for an official alert.
import { useSQLiteContext } from 'expo-sqlite';
import { useState } from 'react';
import { Text } from 'react-native';
import { getItems, getSetting, getShared, setSetting, useQuery } from '../db';
import { useEngine } from '../lib/sync';
import { useTheme } from '../lib/theme';
import { Confirm } from './Page';
import { useNow } from './LateCard';
import { when } from './PersonRow';
import { Button, Card, Field, H, P } from './ui';

const DAY = 86400_000;
const LABEL = 'From an organizer. Not an official alert.';

export function Notices({ group, organizer }: { group: string; organizer: boolean }) {
  const t = useTheme();
  const engine = useEngine();
  const now = useNow();
  const items = useQuery((d) => getItems(d, group, 'notice'), [], group).filter((i) => i.at > now - 30 * DAY).slice(0, 5);
  const [text, setText] = useState('');
  if (!engine || (!items.length && !organizer)) return null;
  return (
    <>
      <H size={17}>News from organizers</H>
      {items.map((i) => (
        <Card key={i.id}>
          <Text style={{ color: t.ink, fontSize: 16 }}>{i.data.what}</Text>
          <P mute size={13}>{when(i.at)}. {LABEL}</P>
          {organizer && <Confirm label="Take down" sure="Remove this message for everyone?" onConfirm={() => engine.removeItem(i.id)} />}
        </Card>
      ))}
      {organizer && (
        <Card style={{ gap: 10 }}>
          <Field label="Write to everyone in the group" value={text} onChangeText={setText} multiline maxLength={500} />
          <P mute size={14}>Do not repeat evacuation orders here: people see those in Official alerts, in the agency&apos;s own words.</P>
          <Button label="Send" onPress={() => {
            if (!text.trim()) return;
            void engine.saveItem(group, 'notice', { what: text.trim() });
            setText('');
          }} />
        </Card>
      )}
    </>
  );
}

/** New messages, on the home screen until read. */
export function FreshNotices() {
  const db = useSQLiteContext();
  const t = useTheme();
  const now = useNow();
  const seen = useQuery((d) => getSetting<string[]>(d, 'noticesSeen', []), []);
  const fresh = useQuery((d) => getShared(d, 'notice'), []).filter((i) => i.owner && i.at > now - 7 * DAY && !seen.includes(i.id)).slice(0, 3);
  return fresh.map((i) => (
    <Card key={i.id}>
      <Text style={{ color: t.ink, fontWeight: '800' }}>{i.group}</Text>
      <P>{i.data.what}</P>
      <P mute size={13}>{when(i.at)}. {LABEL}</P>
      <Button ghost label="Got it" onPress={() => void setSetting(db, 'noticesSeen', [...seen, i.id].slice(-100))} />
    </Card>
  ));
}
