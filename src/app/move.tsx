// Move everything to a new phone: the old one shows a loop of codes, the new
// one reads them with its camera. Works with no connection.
import { router } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { useEffect, useRef, useState } from 'react';
import { View } from 'react-native';
import { Confirm, Page } from '../components/Page';
import { Qr, Scanner } from '../components/Qr';
import { Button, Card, P } from '../components/ui';
import { useStorage } from '../db/provider';
import { confirmOwner, eraseOldPhone, packForNewPhone, stopMoving, unpackOnNewPhone } from '../lib/account';
import { FrameReader, toFrames } from '../lib/core/frames.ts';
import { useEngine } from '../lib/sync';
import { useTheme } from '../lib/theme';

const FRAME_MS = 250;

export default function Move() {
  const db = useSQLiteContext();
  const t = useTheme();
  const engine = useEngine();
  const { restart } = useStorage();
  const [mode, setMode] = useState<'choose' | 'old' | 'new'>('choose');
  const [frames, setFrames] = useState<string[]>([]);
  const [i, setI] = useState(0);
  const [got, setGot] = useState({ n: 0, of: 0 });
  const [note, setNote] = useState('');
  const reader = useRef(new FrameReader());
  const done = useRef(false);

  useEffect(() => {
    if (!frames.length) return;
    const timer = setInterval(() => setI((n) => (n + 1) % frames.length), FRAME_MS);
    return () => clearInterval(timer);
  }, [frames]);
  // Leaving this screen without erasing means this phone carries on.
  useEffect(() => () => stopMoving(), []);

  const start = async () => {
    if (!engine || !(await confirmOwner('Move to a new phone'))) return;
    try {
      setFrames(toFrames(await packForNewPhone(db, engine.me)));
      setMode('old');
    } catch {
      stopMoving();
      setNote('That did not work. Try again.');
    }
  };
  const read = async (text: string) => {
    if (done.current) return;
    const all = reader.current.add(text);
    setGot({ n: reader.current.received, of: reader.current.total });
    if (!all) return;
    done.current = true;
    try {
      await unpackOnNewPhone(db, all);
      setNote('done');
    } catch (e) {
      done.current = false;
      reader.current = new FrameReader();
      setNote((e as Error).message);
    }
  };

  if (note === 'done') {
    return (
      <Page title="Moved" closeLabel={null}>
        <P>Everything is on this phone now. On the old phone, tap “Erase this phone”. Your groups update here the next time you are online.</P>
        <P mute size={14}>Damage photos and photos of your people stay on the old phone. Save any you need before erasing it.</P>
        <Button label="Done" color={t.fire} onPress={() => { router.replace('/'); restart(); }} />
      </Page>
    );
  }
  return (
    <Page title="Move to a new phone">
      {mode === 'choose' && (
        <>
          <P>Install the app on the new phone and open this screen on both. Put them side by side.</P>
          <Button label="This is my old phone" color={t.fire} onPress={start} />
          <Button label="This is my new phone" onPress={() => setMode('new')} />
          <P mute size={14}>Everything on the new phone's copy of the app is replaced.</P>
        </>
      )}
      {mode === 'old' && (
        <>
          <P>Point the new phone's camera at this code and hold still. It changes quickly; that is normal. Do not let anyone film it: it contains your keys.</P>
          <Qr text={frames[i]} label="Moving code" />
          <P mute size={14}>{frames.length} parts, about {Math.ceil((frames.length * FRAME_MS) / 1000)} seconds each time around.</P>
          <Confirm label="Erase this phone" sure="Only do this once the new phone says “Moved”. It erases the app's information here, including damage photos." onConfirm={async () => {
            await eraseOldPhone(db);
            router.replace('/');
            restart();
          }} />
          <P mute size={14}>If the new phone did not finish, just close this screen and keep using this one. Do not use both.</P>
        </>
      )}
      {mode === 'new' && (
        <>
          <Scanner onText={read} />
          <P>{got.of ? `${got.n} of ${got.of} parts` : 'Point the camera at the moving code on your old phone.'}</P>
          <View style={{ height: 8, borderRadius: 4, backgroundColor: t.line, overflow: 'hidden' }}>
            <View style={{ height: 8, width: `${got.of ? (got.n / got.of) * 100 : 0}%`, backgroundColor: t.safe }} />
          </View>
        </>
      )}
      {!!note && <Card><P>{note}</P></Card>}
    </Page>
  );
}
