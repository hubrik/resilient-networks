// Invite people to a group: QR code, link, or a short code and poster.
import { useLocalSearchParams } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { useState } from 'react';
import { Share, Text, View } from 'react-native';
import * as SMS from 'expo-sms';
import { MyName, useMyName } from '../components/MyName';
import { Page, Row, Toggle } from '../components/Page';
import { Qr } from '../components/Qr';
import { Button, Card, Chip, H, P } from '../components/ui';
import { kindOf } from '../content/kinds';
import { getGroup, getInvites, getPeople, useQuery } from '../db';
import { linkFor } from '../lib/invites';
import { printPoster } from '../lib/print';
import { useEngine } from '../lib/sync';
import { useTheme } from '../lib/theme';

export default function Invite() {
  const { group: id } = useLocalSearchParams<{ group: string }>();
  const db = useSQLiteContext();
  const t = useTheme();
  const engine = useEngine();
  const name = useMyName();
  const { group } = useQuery((d) => getGroup(d, id), { group: null, members: [] });
  const invites = useQuery((d) => getInvites(d, id), []);
  const people = useQuery(getPeople, []).filter((p) => p.phone && !p.no_phone && p.circle !== 'resources');
  const [asks, setApproval] = useState<boolean | null>(null);
  const [to, setTo] = useState<string[]>([]);
  const [show, setShow] = useState<{ link: string; code: string | null } | null>(null);
  const [note, setNote] = useState('');
  if (!group || !engine) return null;
  const approval = asks ?? !!kindOf(group.kind)?.confirm;

  const make = async (o: { inPerson?: boolean; code?: boolean; days?: number }) => {
    const inv = await engine.invite(id, { ...o, approval });
    const link = linkFor((await engine.invitePayload(inv))!);
    const row = await db.getFirstAsync<{ code: string | null }>('SELECT code FROM invites WHERE id = ?', inv);
    return { link, code: row?.code ?? null };
  };
  const text = (i: { link: string; code: string | null }) =>
    `Join ${group.name} on Resilient Networks, so we can check on each other in an emergency.\n${i.link}${i.code ? `\nOr open the app and type the code ${i.code}` : ''}\nThis invitation expires in 7 days.`;
  const guard = (fn: () => Promise<void>) => () => {
    setNote('');
    fn().catch(() => setNote('That did not work. Try again.'));
  };

  return (
    <Page title={`Invite to ${group.name}`}>
      <MyName />
      {!!name && (
        <>
          <Toggle label="I confirm each person first" hint="People who join wait until an organizer says yes. Good for posters and larger groups." value={approval} onChange={setApproval} />
          <H size={17}>Together in person</H>
          <Button label="Show a code to scan" icon="qr-code-outline" color={t.fire} onPress={guard(async () => setShow(await make({ inPerson: true, days: 1 })))} />
          {show && (
            <>
              <Qr text={show.link} label={`Code to join ${group.name}`} />
              <P mute size={14}>Everyone can scan this same code today, even with no internet. They open the app, then People, tap +, then Join a group.</P>
            </>
          )}
          <H size={17}>From a distance</H>
          {people.length > 0 && (
            <>
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
                {people.map((p) => <Chip key={p.id} label={p.name} on={to.includes(p.id)} onPress={() => setTo(to.includes(p.id) ? to.filter((x) => x !== p.id) : [...to, p.id])} />)}
              </View>
              {to.length > 0 && (
                <Button label={`Text ${to.length} ${to.length === 1 ? 'person' : 'people'}`} icon="chatbubble-outline" onPress={guard(async () => {
                  if (!(await SMS.isAvailableAsync())) return setNote('This device cannot send texts. Use the link instead.');
                  await SMS.sendSMSAsync(people.filter((p) => to.includes(p.id)).map((p) => p.phone!), text(await make({ code: true })));
                })} />
              )}
              <P mute size={13}>You see and can change the message before it is sent. With several people it may open as a group text, where they see each other's numbers.</P>
            </>
          )}
          <Button label="Share a link" icon="share-outline" ghost onPress={guard(async () => void (await Share.share({ message: text(await make({ code: true })) })))} />
          <H size={17}>On a poster, or read aloud</H>
          <P mute size={14}>Makes a page with a QR code and a short code that lasts 30 days. Anyone who sees it can ask to join, so turning on “I confirm each person first” is a good idea.</P>
          <Button label="Print a poster" icon="print-outline" ghost onPress={guard(async () => {
            const i = await make({ code: true, days: 30 });
            await printPoster(group.name, i.link, i.code!);
          })} />
        </>
      )}
      {!!note && <Card><P>{note}</P></Card>}
      {invites.length > 0 && <H size={17}>Invitations that still work</H>}
      {invites.map((i) => (
        <Row
          key={i.id}
          title={i.code ?? (i.in_person ? 'Code shown in person' : 'Link')}
          detail={`Until ${new Date(i.expires_at).toLocaleDateString()}`}
          right={<Button label="Cancel" ghost onPress={() => void engine.cancelInvite(i.id)} />}
        />
      ))}
      <Text style={{ color: t.mute, fontSize: 13 }}>Links and codes stop working for new people when they expire or you cancel them.</Text>
    </Page>
  );
}
