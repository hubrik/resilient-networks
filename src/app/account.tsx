// The optional account, the backup words, moving phones, export and delete.
import { router, useLocalSearchParams } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { useState } from 'react';
import { Text, View } from 'react-native';
import { Links } from '../components/List';
import { LockGate } from '../components/LockGate';
import { close, Confirm, Page } from '../components/Page';
import { Button, Card, Field, H, P, useOnline } from '../components/ui';
import { getSetting, useQuery } from '../db';
import { useStorage } from '../db/provider';
import { addEmail, confirmEmail, confirmOwner, deleteEverything, finishSignIn, requestSignIn, shareExport } from '../lib/account';
import { recoveryWords } from '../lib/core/crypto.ts';
import { printRecovery } from '../lib/print';
import { syncConfigured, useEngine } from '../lib/sync';
import { useTheme } from '../lib/theme';

const PARTS = { kit: 'Backup words and email', data: 'Your data' } as const;

/** `part` opens one page; without it, this lists them. */
export default function Account() {
  const { recover, part } = useLocalSearchParams<{ recover?: string; part?: string }>();
  if (recover) return <Recover />;
  if (part === 'kit' || part === 'data') return <Page title={PARTS[part]}><LockGate>{part === 'kit' ? <Kit /> : <Data />}</LockGate></Page>;
  return (
    <Page title="Backup and new phone">
      <P>You do not need an account. These help if you lose this phone or change it.</P>
      <Links
        rows={[
          { href: '/account?part=kit', title: PARTS.kit, detail: 'A way back into your groups', icon: 'key-outline' },
          { href: '/move', title: 'Move to a new phone', detail: 'Screen to camera, no internet needed', icon: 'phone-portrait-outline' },
          { href: '/account?recover=1', title: 'I have my 12 backup words', detail: 'Bring back my groups on this phone', icon: 'refresh-outline' },
          { href: '/account?part=data', title: PARTS.data, detail: 'Save a copy, or delete everything', icon: 'folder-outline' },
        ]}
      />
    </Page>
  );
}

/** Runs something that can fail and shows why. */
function useTry() {
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);
  const run = (fn: () => Promise<void>) => async () => {
    if (busy) return;
    setBusy(true);
    setNote('');
    try {
      await fn();
    } catch (e) {
      const m = (e as Error).message;
      setNote(/fetch|network request/i.test(m) ? 'Could not connect. Try again when you have internet.' : m);
    } finally {
      setBusy(false);
    }
  };
  return { note, setNote, run, busy };
}
/** Shown before someone asks for a code, so they know where their address goes. */
const CodeNote = () => <P mute size={14}>Resend, a company in the United States, sends the code. It keeps your address and the email for 30 days.</P>;
const emailProps = { keyboardType: 'email-address', autoCapitalize: 'none', autoCorrect: false, autoComplete: 'email' } as const;
const codeProps = { keyboardType: 'number-pad', autoComplete: 'one-time-code', textContentType: 'oneTimeCode', maxLength: 10 } as const;

function Kit() {
  const db = useSQLiteContext();
  const t = useTheme();
  const engine = useEngine();
  const online = useOnline();
  const account = useQuery((d) => getSetting(d, 'account', ''), '');
  const { note, setNote, run } = useTry();
  const [email, setEmail] = useState('');
  const [code, setCode] = useState('');
  const [sent, setSent] = useState(false);
  const [words, setWords] = useState('');

  return (
    <>
      <P>If you lose this phone, an email and 12 backup words together get you back into your groups.</P>
      {syncConfigured() && engine && <H size={17}>1. Your email</H>}
      {syncConfigured() && engine && (account ? (
        <Card><P>Your email: {account}</P></Card>
      ) : (
        <Card style={{ gap: 10 }}>
          <Field label="Email" value={email} onChangeText={setEmail} {...emailProps} />
          {!sent && <CodeNote />}
          {!sent ? (
            <Button label="Send me a code" onPress={run(async () => {
              await addEmail(engine, email.trim());
              setSent(true);
            })} />
          ) : (
            <>
              <Field label="Code from the email" value={code} onChangeText={setCode} {...codeProps} />
              <Button label="Confirm" onPress={run(async () => {
                await confirmEmail(db, email.trim(), code);
                setNote('Email added. Now save your backup words below: you need both to get back in.');
              })} />
              <Button label="Use a different email" ghost onPress={() => setSent(false)} />
            </>
          )}
          {!online && <P mute size={14}>This needs a connection.</P>}
        </Card>
      ))}

      {engine && (
        <>
          <H size={17}>2. Your backup words</H>
          <P>Print them or write them down, and keep them somewhere safe. We never see them, so we cannot give them back to you.</P>
          {words ? (
            <Card>
              <View style={{ flexDirection: 'row', flexWrap: 'wrap' }}>
                {words.split(' ').map((w, i) => <Text key={i} style={{ width: '50%', fontSize: 18, lineHeight: 30, fontWeight: '700', color: t.ink }}>{i + 1}. {w}</Text>)}
              </View>
              <Button label="Print" onPress={run(() => printRecovery(words, account).then(() => {}))} />
              <Button label="Hide" ghost onPress={() => setWords('')} />
            </Card>
          ) : (
            <Button label="Show my backup words" onPress={run(async () => {
              if (await confirmOwner('Show your backup words')) setWords(recoveryWords(engine.me));
            })} />
          )}
          {!account && <P mute size={14}>The words only work together with an email, so add one above as well.</P>}
        </>
      )}

      {!!note && <Card><P>{note}</P></Card>}
    </>
  );
}

function Data() {
  const db = useSQLiteContext();
  const online = useOnline();
  const { restart } = useStorage();
  const { note, run } = useTry();
  return (
    <>
      <Button label="Save a copy of my data" ghost onPress={run(async () => {
        if (await confirmOwner('Save a copy of your data')) await shareExport(db);
      })} />
      <P mute size={14}>Anyone who opens this file can read it, so choose carefully where you save it. Damage photos are not included. Save those from the damage record in Toolkit, After an emergency.</P>
      <Confirm
        label="Delete everything"
        sure={'This erases your plan, people, records and groups from this phone, and your account. It cannot be undone.' + (online ? '' : ' You are offline: this phone is erased now, and your account when you next open the app with a connection.')}
        onConfirm={run(async () => {
          if (!(await confirmOwner('Delete everything'))) return;
          await deleteEverything(db);
          router.replace('/');
          restart();
        })}
      />
      {!!note && <Card><P>{note}</P></Card>}
    </>
  );
}

function Recover() {
  const db = useSQLiteContext();
  const t = useTheme();
  const { restart } = useStorage();
  const { note, run } = useTry();
  const [email, setEmail] = useState('');
  const [sent, setSent] = useState(false);
  const [code, setCode] = useState('');
  const [words, setWords] = useState('');
  return (
    <Page title="Use my backup words" onClose={close}>
      <P>This brings back your groups and connections. If this phone is already in groups, they are replaced. Notes and photos that were only on the lost phone cannot be brought back.</P>
      <Field label="Your email" value={email} onChangeText={setEmail} {...emailProps} />
      {!sent && <CodeNote />}
      {!sent ? (
        <Button label="Send me a code" color={t.fire} onPress={run(async () => {
          await requestSignIn(email.trim());
          setSent(true);
        })} />
      ) : (
        <>
          <Field label="Code from the email" value={code} onChangeText={setCode} {...codeProps} />
          <Field label="Your 12 words, in order" value={words} onChangeText={setWords} multiline autoCapitalize="none" autoCorrect={false} />
          <Button label="Bring back my groups" color={t.fire} onPress={run(async () => {
            await finishSignIn(db, email.trim(), code, words);
            router.replace('/');
            restart();
          })} />
        </>
      )}
      {!!note && <Card><P>{note}</P></Card>}
    </Page>
  );
}
