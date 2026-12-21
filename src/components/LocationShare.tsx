// Whether one group may see where you are, and how closely.
import { useState } from 'react';
import { View } from 'react-native';
import { useEngine } from '../lib/sync';
import { allowLocation } from '../lib/whereabouts';
import { Card, Chip, P } from './ui';

export function LocationShare({ id, level }: { id: string; level: number }) {
  const engine = useEngine();
  const [note, setNote] = useState('');
  if (!engine) return null;
  const set = async (n: 0 | 1 | 2) => {
    if (n && !(await allowLocation())) return setNote("Location is turned off for this app in your phone's settings.");
    setNote('');
    await engine.shareLocation(id, n);
  };
  return (
    <Card>
      <P>Where I am, in an emergency or a timed check-in</P>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
        {(['Never', 'Roughly, within 1 km', 'Exactly'] as const).map((label, n) => <Chip key={label} label={label} on={level === n} onPress={() => set(n as 0 | 1 | 2)} />)}
      </View>
      {!!note && <P mute size={14}>{note}</P>}
    </Card>
  );
}
