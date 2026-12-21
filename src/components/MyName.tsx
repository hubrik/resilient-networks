import { useSQLiteContext } from 'expo-sqlite';
import { useState } from 'react';
import { getSetting, setSetting, useQuery } from '../db';
import { Button, Card, Field } from './ui';

export const useMyName = () => useQuery<string | null>((d) => getSetting(d, 'myName', ''), null);

export async function saveMyName(db: ReturnType<typeof useSQLiteContext>, name: string) {
  await setSetting(db, 'myNameAt', Date.now());
  await setSetting(db, 'myName', name.trim().slice(0, 60));
}

/** Asks for a name, once, just before it is first needed. */
export function MyName() {
  const db = useSQLiteContext();
  const name = useMyName();
  const [v, setV] = useState('');
  if (name !== '') return null;
  return (
    <Card style={{ gap: 10 }}>
      <Field label="Your first name, so people know who you are" value={v} onChangeText={setV} autoComplete="given-name" placeholder="e.g. Sam" />
      <Button label="Save name" onPress={() => v.trim() && void saveMyName(db, v)} />
    </Card>
  );
}
