// A rescue sheet to read: mine as others see it, or one that someone sent me. Works with no signal.
import { useLocalSearchParams } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { useState } from 'react';
import { View } from 'react-native';
import { LockGate } from '../components/LockGate';
import { Page } from '../components/Page';
import { Button, Chip, P } from '../components/ui';
import { SheetView } from '../components/Vital';
import { useQuery } from '../db';
import { gotSheets, type How, type Shown } from '../lib/core/sheet.ts';
import type { Photo } from '../lib/files';
import { printSheet } from '../lib/print';
import { useTheme } from '../lib/theme';
import { shownSheet } from '../lib/vital';

/** `from` is the connection a sheet came over. */
export default function SheetViewPage() {
  const { from } = useLocalSearchParams<{ from?: string }>();
  return from ? <Theirs from={from} /> : <Page title="My rescue sheet"><LockGate><Mine /></LockGate></Page>;
}

function Theirs({ from }: { from: string }) {
  const s = useQuery(async (d) => (await gotSheets(d)).find((x) => x.group === from)?.sheet ?? null, null as Shown | null, from);
  return (
    <Page title={s?.by ? `${s.by}'s rescue sheet` : 'Rescue sheet'}>
      <LockGate>
        {s ? (
          <>
            <P>They chose to send this to you. Keep it to yourself, and give it to rescuers or police if they need it.</P>
            <SheetView s={s} />
          </>
        ) : <P>This sheet is not on this phone. It may have been taken back.</P>}
      </LockGate>
    </Page>
  );
}

function Mine() {
  const db = useSQLiteContext();
  const t = useTheme();
  const [how, setHow] = useState<How>('full');
  const [note, setNote] = useState('');
  const s = useQuery((d) => shownSheet(d, how), null as Shown | null, how);
  if (!s) return null;
  const print = async () => {
    setNote('');
    const p = how === 'full' && s.photo ? await db.getFirstAsync<Photo>("SELECT type, data FROM files WHERE id = 'sheet-me'") : null;
    await printSheet(s, p ? `data:image/jpeg;base64,${p.data}` : null);
  };
  return (
    <>
      <View style={{ flexDirection: 'row', gap: 8 }}>
        <Chip label="Full sheet" on={how === 'full'} onPress={() => setHow('full')} />
        <Chip label="Short sheet" on={how === 'short'} onPress={() => setHow('short')} />
      </View>
      <P mute size={14}>{how === 'full' ? 'Everything a rescuer might need.' : 'Only names, pets, the address and who to tell. Nothing about who needs help or how to get in.'}</P>
      <Button label="Print" icon="print-outline" color={t.fire} onPress={() => void print().catch(() => setNote('Printing did not work on this device.'))} />
      {!!note && <P>{note}</P>}
      <P mute size={14}>Keep it inside, on the fridge. Never on an outside door or window, where a burglar could read it.</P>
      <SheetView s={s} />
      <P mute size={13}>Not yet reviewed by a fire or evacuation crew.</P>
    </>
  );
}
