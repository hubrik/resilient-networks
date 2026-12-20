// One group: who is in it, what you share with it, and practice.
import { router, useLocalSearchParams } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { useEffect, useState } from 'react';
import { ScrollView, Switch, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Button, Card, Chip, H, P } from '../../components/ui';
import { deleteGroup, getGroup, getPeople, setGroupShare, toggleMember, useQuery } from '../../db';
import { useTheme } from '../../lib/theme';
import { fetchGroupStatus, pushSharing, shareGroup, syncConfigured, type RemoteStatus } from '../../lib/sync';

export default function GroupScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const db = useSQLiteContext();
  const t = useTheme();
  const { group, members } = useQuery((d) => getGroup(d, id), { group: null, members: [] });
  const people = useQuery(getPeople, []);
  const [live, setLive] = useState<RemoteStatus[]>([]);
  const [msg, setMsg] = useState('');
  const remoteId = group?.remote_id;
  useEffect(() => {
    if (remoteId) fetchGroupStatus(db, remoteId).then(setLive);
  }, [db, remoteId]);
  if (!group) return null;
  const goOnline = async () => {
    try {
      const code = await shareGroup(db, group.id, group.name, group.kind);
      setMsg(`Shared. Invite code: ${code}`);
    } catch (e) {
      setMsg((e as Error).message);
    }
  };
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

        {syncConfigured() && (
          <Card>
            {group.invite_code ? (
              <>
                <Text style={{ fontWeight: '700', color: t.ink }}>Invite code: {group.invite_code}</Text>
                <P mute size={13}>Share this code. People enter it in My people to join from their own phones.</P>
              </>
            ) : (
              <>
                <P>This group is only on your phone. Share it so members can join from their own phones and see each other's check-ins.</P>
                <Button label="Share this group online" onPress={goOnline} />
              </>
            )}
            {!!msg && <P mute size={13}>{msg}</P>}
          </Card>
        )}
        {live.length > 0 && (
          <>
            <H size={17}>Latest check-ins</H>
            {live.map((s) => (
              <Card key={s.user_id} style={{ flexDirection: 'row', alignItems: 'center' }}>
                <View style={{ flex: 1 }}>
                  <Text style={{ fontWeight: '700', color: t.ink }}>{s.display_name || 'Member'}</Text>
                  <P mute size={13}>{new Date(s.created_at).toLocaleString()}</P>
                </View>
                <Text style={{ fontWeight: '700', color: s.status === 'help' ? t.red : s.status === 'safe' ? t.safe : t.mute }}>
                  {s.status === 'help' ? 'Needs help' : s.status === 'safe' ? 'Safe' : 'Opened Emergency'}
                </Text>
              </Card>
            ))}
          </>
        )}

        <H size={17}>What this group can see</H>
        {share.map(([k, label, hint]) => (
          <Card key={k} style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
            <View style={{ flex: 1 }}>
              <Text style={{ fontWeight: '700', color: t.ink }}>{label}</Text>
              <P mute size={13}>{hint}</P>
            </View>
            <Switch
              value={!!group[k]}
              onValueChange={async (v) => {
                await setGroupShare(db, group.id, k, v);
                if (group.remote_id) {
                  const next = { share_status: !!group.share_status, share_location: !!group.share_location, share_needs: !!group.share_needs, [k]: v };
                  void pushSharing(group.remote_id, next);
                }
              }}
              accessibilityLabel={label}
            />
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
