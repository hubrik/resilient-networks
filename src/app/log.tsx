// What a group's organizers did, for every member to see, and a copy of what
// the group keeps together.
import { useLocalSearchParams } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { useState } from 'react';
import { Text } from 'react-native';
import { LockGate } from '../components/LockGate';
import { Confirm, Page } from '../components/Page';
import { when } from '../components/PersonRow';
import { Card, H, P } from '../components/ui';
import { NO_LIVE, getGroup, getItems, getLive, useQuery } from '../db';
import { shareGroup } from '../lib/account';
import { useTheme } from '../lib/theme';

export default function Log() {
  return <Page title="What organizers did"><LockGate><Body /></LockGate></Page>;
}

function Body() {
  const { group: id = '' } = useLocalSearchParams<{ group?: string }>();
  const db = useSQLiteContext();
  const t = useTheme();
  const { group } = useQuery((d) => getGroup(d, id), { group: null, members: [] }, id);
  const { members, uid } = useQuery((d) => getLive(d, id), NO_LIVE, id);
  const items = useQuery((d) => getItems(d, id, 'log'), [], id);
  const [msg, setMsg] = useState('');
  const nameOf = (u: string) => (!u || u === uid ? 'You' : members.find((m) => m.user_id === u)?.name || 'A former organizer');
  return (
    <>
      <P>Everyone in the group can see this. Entries cannot be changed or taken down.</P>
      {items.length === 0 && <P mute>Nothing yet.</P>}
      {items.slice(0, 200).map((i) => (
        <Card key={i.id}>
          <Text style={{ color: t.ink, fontSize: 16, fontWeight: '700' }}>{i.data.what}</Text>
          <P mute size={13}>{nameOf(i.owner)}, {when(i.at)}</P>
        </Card>
      ))}
      {group?.role === 'organizer' && group.state === 'active' && (
        <>
          <H size={17}>Keep a copy</H>
          <P>Saves the member list, people without a smartphone, and what the group shares, in an open format. It leaves out check-ins, locations and requests for help.</P>
          <Confirm label="Export the group" sure="The copy is not encrypted, and it has names and phone numbers. Keep it somewhere safe." onConfirm={() => void shareGroup(db, id).catch(() => setMsg('Could not make the copy. Try again.'))} />
          {!!msg && <P>{msg}</P>}
        </>
      )}
    </>
  );
}
