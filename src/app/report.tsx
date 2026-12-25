// Report a person, or something they wrote. It opens an email to the people who
// run the app: they cannot read groups, so nothing goes that is not shown here.
import * as Clipboard from 'expo-clipboard';
import { useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Linking } from 'react-native';
import { useBoard } from '../components/Board';
import { Choice } from '../components/Choice';
import { LockGate } from '../components/LockGate';
import { close, Confirm, Page } from '../components/Page';
import { Button, Card, Field, H, P } from '../components/ui';
import { getGroup, useQuery } from '../db';
import { CONTACT, REASONS, mailto, reportText } from '../lib/core/report.ts';

export default function ReportPage() {
  const { group = '', user = '', item = '' } = useLocalSearchParams<{ group?: string; user?: string; item?: string }>();
  return <Page title="Report"><LockGate><Body gid={group} user={user} item={item} /></LockGate></Page>;
}

function Body({ gid, user, item }: { gid: string; user: string; item: string }) {
  const { group } = useQuery((d) => getGroup(d, gid), { group: null, members: [] }, gid);
  const { engine, nameOf, of } = useBoard(gid, false);
  const found = of('notice', 'reply').find((i) => i.id === item);
  const words = String((found?.kind === 'reply' ? found.data.say : found?.data.what) ?? '');
  const [reason, setReason] = useState('');
  const [include, setInclude] = useState(true);
  const [more, setMore] = useState('');
  const [note, setNote] = useState('');
  if (!group || !user) return <P>This is not here any more.</P>;

  const name = nameOf(user);
  const text = reportText({ reason, user, group: group.remote_id ?? '', more, words: include ? words : '' });
  return (
    <>
      <P>If someone is in danger, call 911 first. Nobody watches our email for emergencies.</P>
      <H size={17}>What is wrong?</H>
      {REASONS.map((r) => <Choice key={r} title={r} on={reason === r} onPress={() => setReason(r)} />)}
      {!!reason && (
        <>
          {!!words && <Choice many title="Include what they wrote" detail="We cannot read it unless you send it to us." on={include} onPress={() => setInclude(!include)} />}
          <Field label="Anything to add (optional)" value={more} onChangeText={setMore} multiline maxLength={1000} />
          <H size={17}>What we will get</H>
          <Card><P size={14}>{text}</P></Card>
          <P mute size={14}>This opens an email for you to send. We will also see your email address. {name} is not told.</P>
          <Button label="Open the email" icon="mail-outline" onPress={() => void Linking.openURL(mailto('Resilient Networks: report', text)).catch(() => setNote(`No email app opened. Copy the report, and send it to ${CONTACT}.`))} />
          <Button label="Copy the report" ghost onPress={() => void Clipboard.setStringAsync(`To: ${CONTACT}\n\n${text}`).then(() => setNote('Copied, with the address to send it to.')).catch(() => {})} />
          {!!note && <P>{note}</P>}
        </>
      )}
      <H size={17}>You can also</H>
      <P>Ask an organizer to take it down, or to remove {name} from the group.</P>
      {!!engine && <Confirm label={`Block ${name}`} sure="You will not see anything they send, and any direct connection ends. They stay in the group and are not told." onConfirm={() => { void engine.setBlocked(user, true); close(); }} />}
    </>
  );
}
