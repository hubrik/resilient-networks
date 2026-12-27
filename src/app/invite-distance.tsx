// Invite people who are somewhere else: by text, with a link, or with a code read out over the phone.
import { useLocalSearchParams } from 'expo-router';
import * as SMS from 'expo-sms';
import { useState } from 'react';
import { Share, Text, View } from 'react-native';
import { InvitePage, ToInvitation, useInviting, useStillWorks } from '../components/Invite';
import { Button, Card, Chip, H, P } from '../components/ui';
import { getPeople, useQuery } from '../db';
import { inviteText } from '../lib/core/invitetext.ts';
import { useTheme } from '../lib/theme';

export default function InviteDistance() {
  const { group: id } = useLocalSearchParams<{ group: string }>();
  const t = useTheme();
  const x = useInviting(id);
  const people = useQuery(getPeople, []).filter((p) => p.phone && !p.no_phone && p.circle !== 'resources');
  const [to, setTo] = useState<string[]>([]);
  const [aloud, setAloud] = useState<{ id: string; code: string } | null>(null);
  const works = useStillWorks(aloud?.id);
  const message = async (name = '') => inviteText([{ group: x.group!.name, ...(await x.make({ code: true, name })) }]);

  return (
    <InvitePage x={x} title="Invite from a distance">
      {people.length > 0 && (
        <>
          <H size={17}>Who would you like to text?</H>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
            {people.map((p) => <Chip key={p.id} label={p.name} on={to.includes(p.id)} onPress={() => setTo(to.includes(p.id) ? to.filter((i) => i !== p.id) : [...to, p.id])} />)}
          </View>
          {to.length > 0 && (
            <>
              <Button label={`Text ${to.length} ${to.length === 1 ? 'person' : 'people'}`} icon="chatbubble-outline" color={t.fire} onPress={x.guard(async () => {
                if (!(await SMS.isAvailableAsync())) return x.setNote('This device cannot send texts. Use the link instead.');
                const them = people.filter((p) => to.includes(p.id));
                await SMS.sendSMSAsync(them.map((p) => p.phone!), await message(`Text to ${them.map((p) => p.name).join(', ')}`));
              })} />
              <P mute size={13}>You see the message before it is sent.{to.length > 1 ? ' It may open as a group text, where they see each other’s numbers.' : ''}</P>
            </>
          )}
        </>
      )}
      <Button label="Share a link" icon="share-outline" ghost onPress={x.guard(async () => void (await Share.share({ message: await message() })))} />
      {aloud && works ? (
        <>
          <Card style={{ alignItems: 'center' }}>
            <Text accessibilityLabel={aloud.code.split('').join(' ')} style={{ color: t.ink, fontSize: 30, fontWeight: '800', letterSpacing: 2, textAlign: 'center' }}>{aloud.code}</Text>
            <P mute size={14}>In the app, they open People, tap +, then Join a group, and type this code. They need internet. It works for 7 days.</P>
          </Card>
          <ToInvitation id={aloud.id} />
        </>
      ) : (
        <Button label="Read out a code" icon="call-outline" ghost onPress={x.guard(async () => {
          const made = await x.make({ code: true, name: 'Code read out' });
          setAloud({ id: made.id, code: made.code! });
        })} />
      )}
    </InvitePage>
  );
}
