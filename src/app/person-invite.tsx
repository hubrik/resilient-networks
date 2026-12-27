// Invite one person to one or more of the groups I organize.
import { useLocalSearchParams } from 'expo-router';
import * as SMS from 'expo-sms';
import { useSQLiteContext } from 'expo-sqlite';
import { useState } from 'react';
import { Share } from 'react-native';
import { Links } from '../components/List';
import { LockGate } from '../components/LockGate';
import { MyName, useMyName } from '../components/MyName';
import { Page, Row } from '../components/Page';
import { Button, Card, CheckRow, P } from '../components/ui';
import { kindOf } from '../content/kinds';
import { getPeople, useQuery } from '../db';
import { getInvitable, type Invitable } from '../db/shared';
import { inviteText } from '../lib/core/invitetext.ts';
import { linkFor } from '../lib/invites';
import { syncConfigured, useEngine } from '../lib/sync';
import { useTheme } from '../lib/theme';
import { named } from '../lib/core/kind.ts';

export default function PersonInvite() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const person = useQuery(getPeople, []).find((p) => p.id === id);
  return <Page title={person ? `Invite ${person.name}` : 'Invite to a group'}>{person && <LockGate><Body id={id} name={person.name} phone={person.phone} /></LockGate>}</Page>;
}

function Body({ id, name, phone }: { id: string; name: string; phone: string | null }) {
  const db = useSQLiteContext();
  const t = useTheme();
  const engine = useEngine();
  const me = useMyName();
  const groups = useQuery((d) => getInvitable(d, id), null as Invitable[] | null, id);
  const [picked, setPicked] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState('');
  if (!engine || !syncConfigured()) return <P>Inviting is not available right now.</P>;
  if (!groups) return null;
  if (!groups.length) return (
    <>
      <P>You can invite people to groups you organize, and you do not organize one yet.</P>
      <Links rows={[{ href: '/new-group', title: 'Start a group', detail: 'Family, street or community', icon: 'add-circle-outline' }]} />
    </>
  );
  const free = groups.filter((g) => !g.there);
  const chosen = free.filter((g) => picked.includes(g.id));

  /** Makes one invitation for each group, and takes them all back if the message was not sent. */
  const send = async (how: (body: string) => Promise<boolean>) => {
    if (busy) return;
    setBusy(true);
    setNote('');
    const made: string[] = [];
    const undo = async () => { for (const i of made) await engine.cancelInvite(i); };
    try {
      const list = [];
      for (const g of chosen) {
        const inv = await engine.invite(g.id, { code: true, single: true, name: `For ${name}`, approval: !!kindOf(g.kind)?.confirm });
        made.push(inv);
        const row = await db.getFirstAsync<{ code: string | null }>('SELECT code FROM invites WHERE id = ?', inv);
        list.push({ group: g.name, link: linkFor((await engine.invitePayload(inv))!), code: row?.code ?? null });
      }
      if (await how(inviteText(list))) {
        setPicked([]);
        setNote(`If you sent the message, ${name} can join from the link in it. Each invitation works once.`);
      } else await undo();
    } catch {
      await undo().catch(() => {});
      setNote('That did not work. Try again.');
    } finally {
      setBusy(false);
    }
  };
  const text = async (body: string) => (await SMS.sendSMSAsync([phone!], body)).result !== 'cancelled';
  const share = async (message: string) => (await Share.share({ message })).action !== Share.dismissedAction;

  return (
    <>
      <MyName />
      {!!me && (
        <>
          <P>{free.length ? `Choose the groups to invite ${name} to.` : `${name} is already in every group you organize, or waiting to be let in.`}</P>
          {free.map((g) => <CheckRow key={g.id} plain label={named(g)} checked={picked.includes(g.id)} onToggle={() => setPicked(picked.includes(g.id) ? picked.filter((x) => x !== g.id) : [...picked, g.id])} />)}
          {groups.filter((g) => g.there).map((g) => <Row key={g.id} title={g.name} detail={`${g.type} · ${g.there === 'active' ? 'Already in this group' : 'Waiting for an organizer to let them in'}`} />)}
          {!!note && <Card><P>{note}</P></Card>}
          {chosen.length > 0 && (
            <>
              {!!phone && (
                <Button label={chosen.length > 1 ? `Text ${chosen.length} invitations` : 'Text the invitation'} icon="chatbubble-outline" color={t.fire} onPress={async () => {
                  if (!(await SMS.isAvailableAsync().catch(() => false))) return setNote('This device cannot send texts. Share the invitation another way instead.');
                  await send(text);
                }} />
              )}
              <Button label={phone ? 'Share another way' : 'Share the invitation'} icon="share-outline" ghost={!!phone} color={t.fire} onPress={() => send(share)} />
              <P mute size={14}>You see the message before it is sent. Invitations last 7 days and work for one person.</P>
            </>
          )}
        </>
      )}
    </>
  );
}
