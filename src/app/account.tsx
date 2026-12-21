// The optional account, the recovery kit, moving phones, export and delete.
import { router, useLocalSearchParams } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { useState } from 'react';
import { Text, View } from 'react-native';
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

export default function Account() {
  const { recover } = useLocalSearchParams<{ recover?: string }>();
  return recover ? <Recover /> : <Page title="Account and backup"><LockGate><Body /></LockGate></Page>;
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
      setNote(/fetch|network request/i.test(m) ? 'Could not reach the server. Try again when you have a connection.' : m);
    } finally {
      setBusy(false);
    }
  };
  return { note, setNote, run, busy };
}
const emailProps = { keyboardType: 'email-address', autoCapitalize: 'none', autoCorrect: false, autoComplete: 'email' } as const;
const codeProps = { keyboardType: 'number-pad', autoComplete: 'one-time-code', textContentType: 'oneTimeCode', maxLength: 10 } as const;

function Body() {
  const db = useSQLiteContext();
  const t = useTheme();
  const engine = useEngine();
  const online = useOnline();
  const { restart } = useStorage();
  const account = useQuery((d) => getSetting(d, 'account', ''), '');
  const { note, setNote, run } = useTry();
  const [email, setEmail] = useState('');
  const [code, setCode] = useState('');
  const [sent, setSent] = useState(false);
  const [words, setWords] = useState('');

  return (
    <>
      <P>You do not need an account. Add an email if you want a way back into your groups after losing this phone.</P>
      {syncConfigured() && engine && (account ? (
        <Card><P>Your email: {account}</P></Card>
      ) : (
        <Card style={{ gap: 10 }}>
          <Field label="Email" value={email} onChangeText={setEmail} {...emailProps} />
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
                setNote('Email added. Now save your recovery kit below: you need both to get back in.');
              })} />
              <Button label="Use a different email" ghost onPress={() => setSent(false)} />
            </>
          )}
          {!online && <P mute size={14}>This needs a connection.</P>}
        </Card>
      ))}

      {engine && (
        <>
          <H size={17}>Recovery kit</H>
          <P>Twelve words that unlock your groups on a new phone. Print them or write them down. We cannot recover them for you, because we never see them.</P>
          {words ? (
            <Card>
              <View style={{ flexDirection: 'row', flexWrap: 'wrap' }}>
                {words.split(' ').map((w, i) => <Text key={i} style={{ width: '50%', fontSize: 18, lineHeight: 30, fontWeight: '700', color: t.ink }}>{i + 1}. {w}</Text>)}
              </View>
              <Button label="Print" onPress={run(() => printRecovery(words, account).then(() => {}))} />
              <Button label="Hide" ghost onPress={() => setWords('')} />
            </Card>
          ) : (
            <Button label="Show my recovery kit" onPress={run(async () => {
              if (await confirmOwner('Show your recovery kit')) setWords(recoveryWords(engine.me));
            })} />
          )}
          {!account && <P mute size={14}>The kit works together with an email, so add one above as well.</P>}
        </>
      )}

      <H size={17}>New phone</H>
      <P>Have both phones? Move everything directly, screen to camera. No internet or account needed.</P>
      <Button label="Move to a new phone" onPress={() => router.push('/move')} />
      <Button label="I have a recovery kit" ghost onPress={() => router.push('/account?recover=1')} />

      <H size={17}>Your data</H>
      <Button label="Export my data" ghost onPress={run(async () => {
        if (await confirmOwner('Export your data')) await shareExport(db);
      })} />
      <P mute size={14}>A readable file with everything except your keys. It is not encrypted, so choose carefully where you save it. Damage photos are not included; save those from Recover.</P>
      <Confirm
        label="Delete everything"
        sure={'This erases your plan, people, records and groups from this phone, and your account from the server. It cannot be undone.' + (online ? '' : ' You are offline: this phone is erased now, and the server when you next open the app with a connection.')}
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
    <Page title="Use a recovery kit" onClose={close}>
      <P>This brings back your groups and connections. If this phone is already in groups, they are replaced. Notes and photos that were only on the lost phone cannot be brought back.</P>
      <Field label="Your email" value={email} onChangeText={setEmail} {...emailProps} />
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
