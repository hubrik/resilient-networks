// Phone to phone by Bluetooth (docs/phone-to-phone.md, step 2). Off unless
// the person turns it on in Sharing. Then, while the app is open and there is
// no signal (or Emergency is open), each phone both advertises and looks for
// nearby phones, and swaps sealed check-ins with each one it finds.
//
// The framing and the exchange live in core/nearby.ts and are tested in Node;
// this file only moves frames over the radio.
import Constants, { ExecutionEnvironment } from 'expo-constants';
import * as Crypto from 'expo-crypto';
import { useSQLiteContext } from 'expo-sqlite';
import { useEffect, useState, useSyncExternalStore } from 'react';
import { AppState, Platform } from 'react-native';
import type * as Ble from 'munim-bluetooth';
import { useOnline } from '../components/ui';
import { getSetting, useQuery } from '../db';
import type { Engine } from './core/engine.ts';
import { guest, host, MIN_FRAME, newSession, type ExchangeResult } from './core/nearby.ts';
import { useEngine } from './sync';

// Our own service. Advertising carries only this, never a name.
const SERVICE = '7d7b7116-eada-4e58-9bab-909de5817756';
const CHAR = 'e84ff1af-7760-45b2-8f1e-2473825184fa';
const SCAN_MS = 10_000;
const EVERY = 60_000;
const EVERY_SAVER = 180_000;
const COOLDOWN = 120_000;
const PER_ROUND = 3;

let ble: typeof Ble | null | undefined;
/** The native module, or null where it is not built in (Expo Go, web). */
function load(): typeof Ble | null {
  if (ble !== undefined) return ble;
  ble = null;
  if (Platform.OS === 'web' || Constants.executionEnvironment === ExecutionEnvironment.StoreClient) return ble;
  try {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    ble = require('munim-bluetooth') as typeof Ble;
  } catch {
    ble = null;
  }
  return ble;
}
export const bluetoothPossible = () => !!load();

/** Asks for Bluetooth when the person turns this on. */
export async function enableBluetooth(): Promise<'ok' | 'unavailable' | 'denied' | 'off'> {
  const b = load();
  if (!b) return 'unavailable';
  try {
    if (!(await b.requestBluetoothPermission(['scan', 'connect', 'advertise']))) return 'denied';
    if (!(await b.isBluetoothEnabled()) && !(await b.requestEnable())) return 'off';
    return 'ok';
  } catch {
    return 'unavailable';
  }
}

// Small shared state: whether Emergency is open, and the last swap.
function store<T>(initial: T) {
  let value = initial;
  const subs = new Set<() => void>();
  return {
    get: () => value,
    set: (v: T) => {
      value = v;
      subs.forEach((f) => f());
    },
    sub: (f: () => void) => {
      subs.add(f);
      return () => void subs.delete(f);
    },
  };
}
const emergency = store(0);
const last = store<(ExchangeResult & { at: number }) | null>(null);

/** Call from Emergency: keeps Bluetooth swapping on while it is open, even with signal. */
export function useBluetoothWhileOpen(on: boolean) {
  useEffect(() => {
    if (!on) return;
    emergency.set(emergency.get() + 1);
    return () => emergency.set(emergency.get() - 1);
  }, [on]);
}
export const useLastSwap = () => useSyncExternalStore(last.sub, last.get);

export function BluetoothBridge() {
  const db = useSQLiteContext();
  const engine = useEngine();
  const online = useOnline();
  const on = useQuery((d) => getSetting(d, 'nearbyBluetooth', false), false);
  const open = useSyncExternalStore(emergency.sub, emergency.get) > 0;
  const [active, setActive] = useState(AppState.currentState === 'active');
  useEffect(() => {
    const sub = AppState.addEventListener('change', (s) => setActive(s === 'active'));
    return () => sub.remove();
  }, []);
  const run = !!engine && on && active && (!online || open);
  useEffect(() => {
    if (!run || !engine) return;
    return start(engine, () => getSetting(db, 'lowPower', false));
  }, [run, engine, db]);
  return null;
}

/** Starts advertising and looking. Returns a function that stops both. */
function start(engine: Engine, saver: () => Promise<boolean>): () => void {
  const b = load();
  if (!b) return () => {};
  let stopped = false;
  const offs: (() => void)[] = [];
  const wakers = new Set<() => void>();
  const sleep = (ms: number) =>
    new Promise<void>((r) => {
      const wake = () => {
        clearTimeout(t);
        wakers.delete(wake);
        r();
      };
      const t = setTimeout(wake, ms);
      wakers.add(wake);
    });
  const done = (r: ExchangeResult) => {
    if (r.opened || r.kept || r.gave) last.set({ ...r, at: Date.now() });
  };
  const same = (a: string, x: string) => a.toLowerCase() === x;

  // Others connect to us.
  const onWrite = host(engine, (f) => b.updateCharacteristicValueBytes(SERVICE, CHAR, f, true), { onDone: done });
  try {
    b.setServices([{ uuid: SERVICE, characteristics: [{ uuid: CHAR, properties: ['write', 'writeWithoutResponse', 'notify'], permissions: ['write'] }] }]);
    b.startAdvertising({ serviceUUIDs: [SERVICE] });
  } catch {
    // Some phones cannot advertise. They can still connect to others.
  }
  offs.push(
    b.addEventListener('peripheralWriteRequest', (e) => {
      if (same(e.serviceUUID, SERVICE) && same(e.characteristicUUID, CHAR)) onWrite(b.hexToBytes(e.value));
    }),
  );

  // We connect to others.
  const links = new Map<string, (f: Uint8Array) => void>();
  offs.push(
    b.addCharacteristicNotificationListener((list) => {
      for (const n of list) if (same(n.characteristicUUID, CHAR)) links.get(n.deviceId)?.(new Uint8Array(n.value));
    }),
  );
  const found = new Set<string>();
  offs.push(b.addScanResultsListener((list) => list.forEach((d) => found.add(d.id))));
  const tried = new Map<string, number>();

  const visit = async (id: string) => {
    await b.connect(id, { timeoutMs: 10_000 });
    try {
      const services = await b.discoverServices(id);
      if (!services.some((s) => same(s.uuid, SERVICE))) return;
      await b.requestMTU(id, 247).catch(() => 0);
      const size = await b.getMaximumWriteLength(id, 'withoutResponse').catch(() => MIN_FRAME);
      const g = guest(engine, (f) => b.writeCharacteristicBytes(id, SERVICE, CHAR, f, 'writeWithoutResponse'), {
        session: newSession((n) => Crypto.getRandomBytes(n)),
        frameSize: size,
        timeoutMs: 45_000,
      });
      links.set(id, g.onFrame);
      await b.subscribeToCharacteristic(id, SERVICE, CHAR);
      done(await g.run());
    } finally {
      links.delete(id);
      try {
        b.disconnect(id);
      } catch {
        // already gone
      }
    }
  };

  void (async () => {
    while (!stopped) {
      found.clear();
      try {
        b.startScan({ serviceUUIDs: [SERVICE], scanMode: 'balanced' });
        await sleep(SCAN_MS);
        b.stopScan();
      } catch {
        // Bluetooth off or not allowed: try again next round.
      }
      const now = Date.now();
      const next = [...found].filter((id) => now - (tried.get(id) ?? 0) > COOLDOWN).slice(0, PER_ROUND);
      for (const id of next) {
        if (stopped) break;
        tried.set(id, Date.now());
        await visit(id).catch(() => {});
      }
      if (tried.size > 200) for (const [id, at] of tried) if (now - at > COOLDOWN) tried.delete(id);
      if (!stopped) await sleep((await saver()) ? EVERY_SAVER : EVERY);
    }
  })();

  return () => {
    stopped = true;
    wakers.forEach((w) => w());
    offs.forEach((f) => f());
    for (const id of links.keys()) {
      try {
        b.disconnect(id);
      } catch {
        // already gone
      }
    }
    try {
      b.stopScan();
      b.stopAdvertising();
    } catch {
      // nothing to stop
    }
  };
}
