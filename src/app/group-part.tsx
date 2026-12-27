// One part of a group, opened from its page: people, news, plans, work, or the list of what needs you.
import Ionicons from '@expo/vector-icons/Ionicons';
import { router, useLocalSearchParams } from 'expo-router';
import { Pressable, Text, View } from 'react-native';
import { Links } from '../components/List';
import { LockGate } from '../components/LockGate';
import { Page } from '../components/Page';
import { Button, Card, H, P } from '../components/ui';
import { useGroupParts, type Part } from '../lib/groupparts';
import type { Look } from '../lib/roster';
import { useTheme } from '../lib/theme';
import { when } from '../lib/when';

export default function GroupPart() {
  const { group: id = '', part = 'people' } = useLocalSearchParams<{ group?: string; part?: Part | 'needs' }>();
  const parts = useGroupParts(id);
  if (!parts) return <Page title="Group"><P>This group is not on this phone.</P></Page>;
  const needs = [...parts.urgent, ...parts.others];
  const rows = part === 'needs' ? needs : parts.rows[part] ?? [];
  return (
    <Page title={part === 'needs' ? 'Needs you' : parts.label[part] ?? 'Group'} group={parts.roster.group}>
      <LockGate>
        {part === 'people' && parts.seesPeople && <HowEveryoneIs id={id} parts={parts} />}
        {rows.length > 0 ? <Links rows={rows} /> : <P mute>{part === 'needs' ? 'Nothing needs you now.' : 'Nothing here yet.'}</P>}
      </LockGate>
    </Page>
  );
}

function HowEveryoneIs({ id, parts }: { id: string; parts: NonNullable<ReturnType<typeof useGroupParts>> }) {
  const { engine, roster: { live: { rollcall }, organizer, lines, pending, count } } = parts;
  if (!engine) return null;
  return (
    <>
      {lines.length > 0
        ? <Counts count={count} onPress={() => router.push(`/everyone?group=${id}`)} />
        : <P mute>{pending.length ? 'No one else has joined yet.' : 'It is just you so far.'}</P>}
      {rollcall && (
        <Card>
          <H size={17}>Asking everyone now</H>
          <P size={15}>Started {when(rollcall.started_at)}. Each person answers with one tap.</P>
          {organizer && <Button label="Stop asking" ghost onPress={() => engine.endRollcall(rollcall.id)} />}
        </Card>
      )}
      {organizer && !rollcall && lines.length > 0 && <Button label="Check on everyone" onPress={() => engine.startRollcall(id)} />}
    </>
  );
}

/** The three numbers. Tapping them opens the list of people. */
function Counts({ count, onPress }: { count: (l: Look) => number; onPress: () => void }) {
  const t = useTheme();
  const parts: [Look, string, string][] = [['safe', 'Safe', t.safeText], ['waiting', 'No word yet', t.ink], ['help', count('help') === 1 ? 'Needs help' : 'Need help', t.redText]];
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={`${parts.map(([k, label]) => `${count(k)} ${label.toLowerCase()}`).join(', ')}. See each person`}
      style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', backgroundColor: t.bg, borderRadius: 16, padding: 14, opacity: pressed ? 0.6 : 1 })}
    >
      {parts.map(([k, label, color]) => (
        <View key={k} style={{ flex: 1, alignItems: 'center' }}>
          <Text style={{ fontSize: 28, fontWeight: '800', color: count(k) ? color : t.mute }}>{count(k)}</Text>
          <Text style={{ fontSize: 14, color: t.mute, textAlign: 'center' }}>{label}</Text>
        </View>
      ))}
      <Ionicons name="chevron-forward" size={20} color={t.mute} />
    </Pressable>
  );
}
