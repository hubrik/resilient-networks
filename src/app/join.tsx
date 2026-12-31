// Accept an invitation: scanned, opened from a link, or typed as a short code.
// Shows who is asking, and what they will see, before anything is shared.
import { router, useLocalSearchParams } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { useEffect, useState } from 'react';
import { MyName, useMyName } from '../components/MyName';
import { close, Page, Toggle } from '../components/Page';
import { Scanner } from '../components/Qr';
import { Button, Card, Field, H, P, useOnline } from '../components/ui';
import { kindOf } from '../content/kinds';
import type { InvitePreview } from '../lib/core/engine.ts';
import { afterLevel, levelOf } from '../lib/core/levels.ts';
import { CONNECTION, decodeInvite } from '../lib/core/invite.ts';
import { onward, useGoHome } from '../lib/nav';
import { markScanned, wasScanned } from '../lib/invites';
import { syncConfigured, useEngine } from '../lib/sync';
import { useTheme } from '../lib/theme';

export default function Join() {
  const params = useLocalSearchParams<{ i?: string; '#'?: string; from?: string; /** From the search for groups. */ code?: string; name?: string; type?: string; /** Part of the first setup. */ welcome?: string }>();
  const db = useSQLiteContext();
  const t = useTheme();
  const engine = useEngine();
  const goHome = useGoHome();
  const online = useOnline();
  const name = useMyName();
  const [scan, setScan] = useState(false);
  const [found, setFound] = useState('');
  const [code, setCode] = useState(params.code ?? '');
  const [preview, setPreview] = useState<InvitePreview | null>(null);
  const [share, setShare] = useState(true);
  const [note, setNote] = useState('');
  const raw = found || params.i || params['#'] || '';
  const p = raw ? decodeInvite(raw) : null;

  // Found in the search: the code is known, so nobody has to type it.
  useEffect(() => {
    if (engine && params.code) engine.previewCode(params.code).then(setPreview).catch((e: Error) => setNote(/fetch|network/i.test(e.message) ? 'Could not connect. Try again when you have internet.' : e.message));
  }, [engine, params.code]);

  if (!engine || !syncConfigured()) return <Page title="Join a group"><P>Joining is not available in this version of the app.</P></Page>;
  const run = async (fn: () => Promise<void>) => {
    try {
      setNote('');
      await fn();
    } catch (e) {
      const m = (e as Error).message;
      setNote(/fetch|network/i.test(m) ? 'Could not connect. Try again when you have internet.' : m);
    }
  };

  if (p || preview) {
    const connection = p?.k === CONNECTION;
    const kind = p?.k ?? preview!.kind;
    const wide = kind === 'City or region' || !!preview?.broadcast || !!p?.q;
    const { noLocation } = kindOf(kind) ?? {};
    const title = connection ? `${p!.n || 'Someone'} wants to connect` : p?.g || params.name || preview?.label || kind;
    return (
      <Page title={connection ? 'Connect' : 'Join a group'} closeLabel="Not now">
        <H size={24}>{title}</H>
        {!connection && <P>{[params.type ?? kind, p?.n && `invited by ${p.n}`, preview?.members && `${preview.members} ${preview.members === 1 ? 'member' : 'members'}`].filter(Boolean).join(' · ')}</P>}
        {p && !wasScanned(p) && <P mute size={14}>Only accept if you were expecting this. Anyone can write any name in an invitation.</P>}
        <Card>
          <H size={17}>{connection ? 'What they will see' : wide ? 'What the organizers will see' : 'What members will see'}</H>
          <P>{'\u2022'} The name you chose</P>
          <P>{'\u2022'} Your check-ins, if you leave the switch below on</P>
          <P mute size={14}>{noLocation || wide ? 'Never your contacts, notes or location.' : 'Never your contacts or notes, and your location only if you turn it on later.'} Only the people in the group can read it. We cannot.</P>
          {wide && <P mute size={14}>Members do not see each other here.</P>}
          {kind === 'Organization' && <P mute size={14}>Joining is your choice, and so is each check-in.</P>}
        </Card>
        <Toggle label="Share my check-ins" hint="“I'm safe”, “I need help”, and when I open Emergency. You can change this any time." value={share} onChange={setShare} />
        {preview?.needs_approval && <P mute size={14}>An organizer will confirm you before you can see the group.</P>}
        <MyName />
        {!!name && (
          <Button label={connection ? 'Connect' : 'Join'} color={t.fire} onPress={() => run(async () => {
            const id = p ? await engine.acceptPayload(p, wasScanned(p), share) : await engine.acceptCode(code, preview!, share);
            const level = levelOf(kind);
            if (!connection) return params.welcome && level ? onward(afterLevel(level)) : router.replace(`/group/${id}`);
            const who = await db.getFirstAsync<{ id: string }>('SELECT id FROM people WHERE remote_user IN (?, ?)', p!.u, `key:${p!.v}`);
            if (who) router.replace(`/connected?id=${who.id}${params.from ? `&from=${params.from}` : ''}`);
            else goHome('/people');
          })} />
        )}
        {!online && <P mute size={14}>You are offline. That is fine: it finishes by itself when you have a connection.</P>}
        {!!note && <Card><P>{note}</P></Card>}
      </Page>
    );
  }

  if (params.code && !note) return <Page title="Join a group"><P mute>One moment…</P></Page>;
  return (
    <Page title="Join a group" onClose={close}>
      {!!raw && <Card><P>That invitation could not be read. Ask for a new one, or type the short code.</P></Card>}
      {scan ? (
        <Scanner onText={(text) => {
          if (!decodeInvite(text)) return setNote('That is not a Resilient Networks code.');
          markScanned(text);
          setNote('');
          setFound(text);
        }} />
      ) : (
        <Button label="Scan a code" color={t.fire} onPress={() => setScan(true)} />
      )}
      <Field label="Or type a short code" value={code} onChangeText={setCode} autoCapitalize="characters" autoCorrect={false} placeholder="e.g. 7F3AK-9CKMP" />
      <Button label="Find the group" onPress={() => run(async () => {
        if (!online) throw new Error('Short codes need a connection. Scanning a code works without one.');
        setPreview(await engine.previewCode(code));
      })} />
      {!!note && <Card><P>{note}</P></Card>}
    </Page>
  );
}
