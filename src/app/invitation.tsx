// One invitation: its code or poster, its name, and who joined with it.
import { useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { Share, Text, View } from 'react-native';
import { useInviting, type Made } from '../components/Invite';
import { LockGate } from '../components/LockGate';
import { close, Confirm, Page, Row } from '../components/Page';
import { Qr } from '../components/Qr';
import { Button, Card, Field, H, P } from '../components/ui';
import { getInvite, getInviteUses, nameInvite, useQuery, type Invite } from '../db';
import { daysLeft, titleOf, wayOf } from '../lib/core/invite.ts';
import { inviteText } from '../lib/core/invitetext.ts';
import { named } from '../lib/core/kind.ts';
import { printPoster } from '../lib/print';
import { useTheme } from '../lib/theme';

export default function Invitation() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const invite = useQuery((d) => getInvite(d, id), null, id);
  if (!invite) return null;
  return <Body key={invite.id} invite={invite} />;
}

function Body({ invite: i }: { invite: Invite }) {
  const t = useTheme();
  const x = useInviting(i.group_id);
  const uses = useQuery((d) => getInviteUses(d, i.id), null as Awaited<ReturnType<typeof getInviteUses>> | null, i.id);
  const [made, setMade] = useState<Made | null>(null);
  const { ready, read, setNote } = x;
  useEffect(() => {
    if (ready) read(i.id).then(setMade).catch(() => setNote('This invitation could not be opened.'));
    // `read` is made again on each draw. What it reads never changes.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ready, i.id]);
  if (!x.group || !x.engine) return null;
  const { group, engine } = x;
  const way = wayOf(i);
  const code = !!i.code && <Text accessibilityLabel={i.code.split('').join(' ')} style={{ color: '#000', fontSize: 28, fontWeight: '800', letterSpacing: 2, textAlign: 'center' }}>{i.code}</Text>;

  return (
    <Page title={titleOf(i)} sub={named(group)}>
      <LockGate>
        {made && (
          // White like the paper, in dark mode too.
          <View style={{ backgroundColor: '#fff', borderRadius: 16, padding: 14, gap: 6 }}>
            {way === 'poster' && <Text style={{ color: '#000', fontSize: 24, fontWeight: '800', textAlign: 'center' }}>Join {group.name}</Text>}
            <Qr text={made.link} label={`Code to join ${group.name}`} />
            {code}
          </View>
        )}
        {made && way === 'poster' && <Button label="Print the poster" icon="print-outline" color={t.fire} onPress={x.guard(() => printPoster(group.name, made.link, made.code!))} />}
        {made && way === 'distance' && (
          <Button label="Share it again" icon="share-outline" color={t.fire} onPress={x.guard(async () => {
            await Share.share({ message: inviteText([{ group: group.name, link: made.link, code: made.code }], daysLeft(i)) });
          })} />
        )}
        {!!x.note && <Card><P>{x.note}</P></Card>}
        <Field label="Name" defaultValue={i.name} onChangeText={(v) => void nameInvite(x.db, i.id, v)} placeholder="e.g. Community hall door" maxLength={60} />
        <P mute size={13}>Only you see this name.</P>

        <H size={17}>{uses?.length ? `${uses.length} ${uses.length === 1 ? 'person' : 'people'} joined with this` : 'Who joined with this'}</H>
        {uses?.map((u) => <Row key={u.user_id} title={u.name || (u.status ? 'Someone without a name yet' : 'Someone who has left the group')} detail={u.status === 'pending' ? 'Waiting for an organizer to say yes' : undefined} />)}
        {uses?.length === 0 && <P mute>Nobody yet. People show here once their phone and yours have both been online.</P>}

        <P mute size={13}>Works until {new Date(i.expires_at).toLocaleDateString(undefined, { month: 'long', day: 'numeric' })}.{i.approval === null ? '' : i.approval ? ' You confirm each person first.' : ' Anyone with it joins right away.'}</P>
        <Confirm label="Cancel this invitation" sure="It stops working for new people. Those who have joined stay in the group." onConfirm={() => void engine.cancelInvite(i.id).then(close)} />
      </LockGate>
    </Page>
  );
}
