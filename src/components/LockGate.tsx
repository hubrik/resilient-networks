// Optional app lock for the sections with personal details. The Emergency
// button and the guides never ask for anything.
import { useEffect, useState, type ReactNode } from 'react';
import { AppState } from 'react-native';
import { getSetting, useQuery } from '../db';
import { confirmOwner } from '../lib/account';
import { Button, H, P } from './ui';

const GRACE = 2 * 60_000;
let open = false;
let leftAt = 0;
AppState.addEventListener('change', (s) => {
  if (s === 'background') leftAt = Date.now();
  if (s === 'active' && leftAt && Date.now() - leftAt > GRACE) open = false;
});
export const unlock = () => {
  open = true;
};

export function LockGate({ children }: { children: ReactNode }) {
  const lock = useQuery<boolean | null>((d) => getSetting(d, 'appLock', false), null);
  const [, redraw] = useState(0);
  useEffect(() => {
    const sub = AppState.addEventListener('change', () => redraw((n) => n + 1));
    return () => sub.remove();
  }, []);
  if (lock === null) return null;
  if (!lock || open) return <>{children}</>;
  return (
    <>
      <H>Locked</H>
      <P>Your people and records are locked. Emergency works without unlocking.</P>
      <Button
        label="Unlock"
        onPress={async () => {
          if (await confirmOwner('Unlock Resilient Networks')) {
            unlock();
            redraw((n) => n + 1);
          }
        }}
      />
    </>
  );
}
