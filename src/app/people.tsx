// People: who needs help now, then two ways in, my people and my groups.
import Ionicons from '@expo/vector-icons/Ionicons';
import { router, type Href } from 'expo-router';
import { Pressable, Text, View } from 'react-native';
import { LateCard } from '../components/LateCard';
import { Links } from '../components/List';
import { LockGate } from '../components/LockGate';
import { RollcallPrompt } from '../components/RollcallPrompt';
import { Screen } from '../components/Screen';
import { H } from '../components/ui';
import { getPeople, useQuery, type Person } from '../db';
import { personRow } from '../lib/people';
import { getGroupRows, groupRow, type GroupRow } from '../lib/roster';
import { useTheme } from '../lib/theme';

export default function People() {
  return (
    <Screen title="People" action={{ icon: 'add', label: 'Add or join', href: '/add' }}>
      <RollcallPrompt />
      <LateCard />
      <LockGate><Network /></LockGate>
    </Screen>
  );
}

function Network() {
  const t = useTheme();
  const people = useQuery(getPeople, null as Person[] | null);
  const groups = useQuery(getGroupRows, null as GroupRow[] | null);
  if (!people || !groups) return null;
  const urgent = [
    ...people.filter((p) => p.status === 'help').map((p) => ({ ...personRow(p, t), icon: 'person-outline' as const })),
    ...groups.filter((g) => g.look === 'help').map((g) => groupRow(g, t)),
  ];
  const joining = groups.reduce((n, g) => n + g.joining, 0);
  return (
    <>
      {urgent.length > 0 && (
        <>
          <H size={18}>Needs help</H>
          <Links rows={urgent} />
        </>
      )}
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 12 }}>
        <Tile href="/my-people" icon="person-outline" label="My people" n={people.length} note={people.length ? '' : 'Add someone'} />
        <Tile href="/groups" icon="people-outline" label="Groups" n={groups.length} note={!groups.length ? 'Join or start one' : joining ? `${joining} would like to join` : ''} />
      </View>
    </>
  );
}

/** A large button that opens a list, with how many are in it. */
function Tile({ href, icon, label, n, note }: { href: Href; icon: keyof typeof Ionicons.glyphMap; label: string; n: number; note: string }) {
  const t = useTheme();
  return (
    <Pressable
      onPress={() => router.push(href)}
      accessibilityRole="button"
      accessibilityLabel={[`${label}, ${n}`, note].filter(Boolean).join('. ')}
      style={({ pressed }) => ({ flexGrow: 1, flexBasis: 150, minHeight: 160, padding: 16, gap: 8, borderRadius: 20, backgroundColor: t.bg, opacity: pressed ? 0.6 : 1 })}
    >
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
        <Ionicons name={icon} size={40} color={t.lakeText} />
        <Ionicons name="chevron-forward" size={22} color={t.mute} />
      </View>
      <Text style={{ fontSize: 36, fontWeight: '800', color: t.ink }}>{n}</Text>
      <Text style={{ fontSize: 18, fontWeight: '700', color: t.ink }}>{label}</Text>
      {!!note && <Text style={{ fontSize: 14, color: t.mute }}>{note}</Text>}
    </Pressable>
  );
}
