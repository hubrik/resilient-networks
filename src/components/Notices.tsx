// Messages from a group's organizers. Always labelled as theirs, so they
// cannot be taken for an official alert.
import { useSQLiteContext } from 'expo-sqlite';
import { useEffect, useState } from 'react';
import { Text } from 'react-native';
import { getItems, getSetting, getShared, setSetting, useQuery, type Item } from '../db';
import { useEngine } from '../lib/sync';
import { useTheme } from '../lib/theme';
import { Confirm } from './Page';
import { useNow } from './LateCard';
import { when } from '../lib/when';
import { Button, Card, Field, P } from './ui';

const DAY = 86400_000;
const LABEL = 'From an organizer. Not an official alert.';

const useSeen = () => useQuery((d) => getSetting<string[]>(d, 'noticesSeen', []), []);
const latest = (items: Item[], now: number) => items.filter((i) => i.at > now - 30 * DAY).slice(0, 5);

/** One line for the group page: an unread message, or else the next meeting. */
export function useNews(group: string) {
  const now = useNow();
  const seen = useSeen();
  const items = useQuery((d) => getItems(d, group), [], group);
  const fresh = items.find((i) => i.kind === 'notice' && i.owner && i.at > now - 7 * DAY && !seen.includes(i.id));
  const next = items.filter((i) => i.kind === 'meeting' && (i.data.when ?? 0) > now).sort((a, b) => a.data.when! - b.data.when!)[0];
  return { summary: fresh ? `New: ${fresh.data.what.slice(0, 60)}${fresh.data.what.length > 60 ? '…' : ''}` : next ? `Next meeting ${when(next.data.when!)}` : 'Nothing new', next: !!next };
}

export function Notices({ group, organizer }: { group: string; organizer: boolean }) {
  const db = useSQLiteContext();
  const t = useTheme();
  const engine = useEngine();
  const now = useNow();
  const seen = useSeen();
  const items = latest(useQuery((d) => getItems(d, group, 'notice'), [], group), now);
  const [text, setText] = useState<string | null>(null);
  // Read here is read on the home screen too.
  const unread = items.filter((i) => i.owner && !seen.includes(i.id)).map((i) => i.id).join(' ');
  useEffect(() => {
    if (!unread) return;
    void getSetting<string[]>(db, 'noticesSeen', []).then((s) => setSetting(db, 'noticesSeen', [...new Set([...s, ...unread.split(' ')])].slice(-100)));
  }, [db, unread]);
  if (!engine) return null;
  return (
    <>
      {items.length === 0 && <P mute>No news yet.{organizer ? '' : ' Organizers write here.'}</P>}
      {items.map((i) => (
        <Card key={i.id}>
          <Text style={{ color: t.ink, fontSize: 16 }}>{i.data.what}</Text>
          <P mute size={13}>{when(i.at)}. {LABEL}</P>
          {organizer && <Confirm label="Take down" sure="Remove this message for everyone?" onConfirm={() => engine.removeItem(i.id)} />}
        </Card>
      ))}
      {organizer && (text === null ? <Button label="Write to everyone" ghost onPress={() => setText('')} /> : (
        <Card style={{ gap: 10 }}>
          <Field label="Write to everyone in the group" value={text} onChangeText={setText} multiline maxLength={500} />
          <P mute size={14}>Do not repeat evacuation orders here: people see those in Official alerts, in the agency&apos;s own words.</P>
          <Button label="Send" onPress={() => {
            if (!text.trim()) return;
            void engine.saveItem(group, 'notice', { what: text.trim() });
            setText(null);
          }} />
          <Button label="Cancel" ghost onPress={() => setText(null)} />
        </Card>
      ))}
    </>
  );
}

/** New messages, on the home screen until read. */
export function FreshNotices() {
  const db = useSQLiteContext();
  const t = useTheme();
  const now = useNow();
  const seen = useSeen();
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
