// Phone to phone with no signal: show your waiting check-ins as a QR code, or
// scan someone else's. Whoever reaches a connection first hands them in.
// See docs/phone-to-phone.md.
import { useEffect, useState } from 'react';
import { Page } from '../components/Page';
import { Qr, Scanner } from '../components/Qr';
import { Button, P } from '../components/ui';
import { when } from '../components/PersonRow';
import { getSetting, useQuery } from '../db';
import { bluetoothPossible, useLastSwap } from '../lib/bluetooth';
import { decodeCarried, encodeCarried } from '../lib/core/engine.ts';
import { router } from 'expo-router';
import { useEngine } from '../lib/sync';
import { useTheme } from '../lib/theme';

export default function PassOn() {
  const t = useTheme();
  const engine = useEngine();
  const [mode, setMode] = useState<'show' | 'scan'>('show');
  const [text, setText] = useState<string | null>(null);
  const [count, setCount] = useState(0);
  const [note, setNote] = useState('');
  const bt = useQuery((d) => getSetting(d, 'nearbyBluetooth', false), false);
  const swap = useLastSwap();
  useEffect(() => {
    if (!engine || mode !== 'show') return;
    void engine.relayPack().then((items) => {
      setCount(items.length);
      setText(items.length ? encodeCarried(items) : null);
    });
  }, [engine, mode]);
  if (!engine) return <Page title="Pass it on"><P>This is not available right now.</P></Page>;
  return (
    <Page title="Pass it on" closeLabel="Close">
      <P>No signal? Another phone can carry your check-in. It stays sealed: only your groups can read it. Whoever gets a connection first sends it on.</P>
      {bluetoothPossible() &&
        (bt ? (
          <P mute size={14}>Bluetooth passing is on: nearby phones with it on swap check-ins by themselves.{swap ? ` Last swap ${when(swap.at)}.` : ''}</P>
        ) : (
          <Button ghost label="Pass on by Bluetooth instead" onPress={() => router.push('/sharing')} />
        ))}
      {mode === 'show' ? (
        <>
          {text ? (
            <>
              <Qr text={text} label="Code with your waiting check-ins" />
              <P mute size={14}>{count === 1 ? 'One check-in' : `${count} check-ins`} in this code. Ask someone nearby to scan it from Emergency.</P>
            </>
          ) : (
            <P>Nothing to pass on. Tap I'm safe or I need help first.</P>
          )}
          <Button label="Scan someone else's" color={t.fire} onPress={() => { setNote(''); setMode('scan'); }} />
        </>
      ) : (
        <>
          <Scanner onText={async (data) => {
            const items = decodeCarried(data);
            if (!items) return setNote('That is not a check-in code.');
            const r = await engine.relayTake(items, { carry: true });
            setNote(r.opened ? `Got it: ${r.opened === 1 ? 'a check-in' : `${r.opened} check-ins`} from your people.` : r.kept ? 'Got it. This phone will send it on when it has a connection.' : 'Already on this phone.');
          }} />
          {!!note && <P>{note}</P>}
          <Button label="Show mine" onPress={() => setMode('show')} />
        </>
      )}
    </Page>
  );
}
