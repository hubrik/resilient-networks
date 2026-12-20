// One group: who is in it, what you share with it, and practice.
import { router, useLocalSearchParams } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { ScrollView, Switch, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Button, Card, Chip, H, P } from '../../components/ui';
import { deleteGroup, getGroup, getPeople, setGroupShare, toggleMember, useQuery } from '../../db';
import { useTheme } from '../../lib/theme';

export default function GroupScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const db = useSQLiteContext();
  const t = useTheme();
  const { group, members } = useQuery((d) => getGroup(d, id), { group: null, members: [] });
  const people = useQuery(getPeople, []);
  if (!group) return null;
  const isIn = new Set(members.map((m) => m.id));

  const share: [keyof typeof group & ('share_status' | 'share_location' | 'share_needs'), string, string][] = [
    ['share_status', 'My safe or needs-help status', 'So they know how you are in an emergency.'],
    ['share_location', 'My location during an emergency', 'Only while Emergency is open, never at other times.'],
    ['share_needs', 'My needs and offers', 'For sharing food, tools and help in recovery.'],
  ];

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: t.card }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', padding: 12, borderBottomWidth: 1, borderColor: t.line }}>
        <View style={{ flex: 1 }}>
          <H size={18}>{group.name}</H>
          <P mute size={13}>{group.kind} · {group.members} people</P>
        </View>
        <Button label="Close" ghost onPress={() => router.back()} />
      </View>
      <ScrollView contentContainerStyle={{ padding: 16, gap: 14, paddingBottom: 40 }}>
        <Button label="Run a practice with this group" color={t.fire} onPress={() => router.push(`/practice?group=${group.id}`)} />

        <H size={17}>What this group can see</H>
        {share.map(([k, label, hint]) => (
          <Card key={k} style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
            <View style={{ flex: 1 }}>
              <Text style={{ fontWeight: '700', color: t.ink }}>{label}</Text>
              <P mute size={13}>{hint}</P>
            </View>
            <Switch value={!!group[k]} onValueChange={(v) => setGroupShare(db, group.id, k, v)} accessibilityLabel={label} />
          </Card>
        ))}

        <H size={17}>Members</H>
        {people.length === 0 ? (
          <P mute>Add people in My people, then choose who belongs to this group.</P>
        ) : (
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
            {people.map((p) => (
              <Chip key={p.id} label={p.name + (p.no_phone ? ' (no phone)' : '')} on={isIn.has(p.id)} onPress={() => toggleMember(db, group.id, p.id, !isIn.has(p.id))} />
            ))}
          </View>
        )}
        <P mute size={13}>Inviting people to join from their own phones comes with the group sync service.</P>

        <Button
          label="Delete group"
          ghost
          onPress={async () => {
            await deleteGroup(db, group.id);
            router.back();
          }}
        />
      </ScrollView>
    </SafeAreaView>
  );
}
