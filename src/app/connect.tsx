// Connect two phones, face to face. Works with no connection.
import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { MyName, useMyName } from '../components/MyName';
import { Page } from '../components/Page';
import { Qr, Scanner } from '../components/Qr';
import { Button, H, P } from '../components/ui';
import { useQuery } from '../db';
import { whoJoined } from '../db/connected';
import { CONNECTION, decodeInvite } from '../lib/core/invite.ts';
import { linkFor, markScanned } from '../lib/invites';
import { syncNow, useEngine } from '../lib/sync';
import { useTheme } from '../lib/theme';

/** While a code is on the screen, someone is waiting to see that it worked. */
const LOOK_EVERY = 5_000;

export default function Connect() {
  /** The person whose page this was opened from, if any. */
  const { from } = useLocalSearchParams<{ from?: string }>();
  const t = useTheme();
  const engine = useEngine();
  const name = useMyName();
  const [mode, setMode] = useState<'choose' | 'show' | 'scan'>('choose');
  const [code, setCode] = useState('');
  const [shown, setShown] = useState('');
  const [note, setNote] = useState('');
  // Show an unused code again rather than making a new one each time.
  const unused = useQuery(
    (d) => d.getFirstAsync<{ id: string }>(
      `SELECT i.id FROM invites i JOIN groups g ON g.id = i.group_id WHERE g.kind = ? AND i.cancelled = 0 AND i.expires_at > ?
       AND NOT EXISTS (SELECT 1 FROM published p WHERE p.group_id = g.id AND p.key = 'joined') ORDER BY i.created_at DESC`, CONNECTION, Date.now() + 86400_000), null,
  );
  const joined = useQuery((d) => whoJoined(d, shown), null as string | null, shown);
  useEffect(() => {
    if (mode !== 'show') return;
    const timer = setInterval(() => void syncNow(), LOOK_EVERY);
    return () => clearInterval(timer);
  }, [mode]);
  const next = from ? `&from=${from}` : '';
  useEffect(() => {
    if (joined) router.replace(`/connected?id=${joined}${next}`);
  }, [joined, next]);
  if (!engine) return <Page title="Connect in person"><P>Connecting is not available right now.</P></Page>;
  const show = async () => {
    const id = unused?.id ?? (await engine.newConnection());
    const p = await engine.invitePayload(id);
    if (p) setCode(linkFor(p));
    setShown(id);
    setMode('show');
  };
  return (
    <Page title="Connect in person">
      <P>Do this side by side. One phone shows a code and the other scans it. It works with no internet; check-ins start once both phones have been online.</P>
      <MyName />
      {!!name && mode === 'choose' && (
        <>
          <Button label="Show my code" color={t.fire} onPress={show} />
          <Button label="Scan their code" onPress={() => setMode('scan')} />
        </>
      )}
      {mode === 'show' && (
        <>
          <Qr text={code} label="Code to connect with me" />
          <P>Ask them to open People, tap +, then Connect in person, then Scan their code. The phone’s own camera app cannot confirm that you are together.</P>
          <P mute size={14}>This page changes when they have connected and both phones are online. The code works once, for one person.</P>
        </>
      )}
      {mode === 'scan' && (
        <>
          <Scanner onText={(text) => {
            const p = decodeInvite(text);
            if (!p) return setNote('That is not a Resilient Networks code.');
            markScanned(text);
            router.replace(`/join?i=${text.trim().split('i=').pop()}${next}`);
          }} />
          {!!note && <P>{note}</P>}
        </>
      )}
      <H size={17}>What they will see</H>
      <P mute size={14}>Your name, and your check-ins: “I'm safe”, “I need help”, and when you open Emergency. Not your location, plan or other people. You can disconnect at any time.</P>
    </Page>
  );
}
