// Things kept only on this phone: documents, a home inventory, and a kit
// list that knows when things expire.
import * as Crypto from 'expo-crypto';
import { useLocalSearchParams } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { useState } from 'react';
import { Image, Text, View } from 'react-native';
import { Adder } from '../components/Adder';
import { DateField } from '../components/DateField';
import { LockGate } from '../components/LockGate';
import { Confirm, Page } from '../components/Page';
import { StoredPhoto } from '../components/Photo';
import { RepairFlag, useRepairFilter } from '../components/Repair';
import { Button, Card, Chip, Field, P } from '../components/ui';
import { getItems, useQuery } from '../db';
import { useStorage } from '../db/provider';
import { getPhotos, savePhoto, uri, type Photo } from '../lib/files';
import { enableReminders } from '../lib/reminders';
import { useEngine } from '../lib/sync';
import { useTheme } from '../lib/theme';

type New = { what: string; detail: string; expires: number | null };
type Kind = 'doc' | 'home' | 'kit';
const TEXT: Record<Kind, { title: string; intro: string; what: string; detail: string; ideas: string[]; photo: boolean; add: string }> = {
  doc: {
    title: 'Documents', add: 'Add a document', photo: true, what: 'What is it?', detail: 'Policy or document number (optional)',
    intro: 'Photos of the papers you would need after losing your home. They stay on this phone.',
    ideas: ['Photo ID', 'Home insurance', 'Prescriptions', 'Pet records', 'Deed or lease'],
  },
  home: {
    title: 'Home inventory', add: 'Add a room or thing', photo: true, what: 'Which room or thing?', detail: 'What it is worth, serial number (optional)',
    intro: 'Walk through your home once and take a photo of each room and anything valuable. It makes an insurance claim far easier.',
    ideas: ['Kitchen', 'Living room', 'Bedroom', 'Garage and tools', 'Outside of the house'],
  },
  kit: {
    title: 'Kit dates', add: 'Add something that expires', photo: false, what: 'What is it?', detail: 'How much (optional)',
    intro: 'Write down what expires. You get a reminder two weeks before.',
    ideas: ['Water', 'Food', 'Medication', 'Batteries', 'First aid kit'],
  },
};
const day = (ms: number) => new Date(ms).toLocaleDateString(undefined, { year: 'numeric', month: 'short', day: 'numeric' });

export default function Keep() {
  const { kind } = useLocalSearchParams<{ kind?: string }>();
  const k: Kind = kind === 'home' || kind === 'kit' ? kind : 'doc';
  return <Page title={TEXT[k].title}>{k === 'kit' ? <Body kind={k} /> : <LockGate><Body kind={k} /></LockGate>}</Page>;
}

function Body({ kind }: { kind: Kind }) {
  const db = useSQLiteContext();
  const t = useTheme();
  const engine = useEngine();
  const { mode } = useStorage();
  const items = useQuery((d) => getItems(d, '', kind), [], kind);
  const [note, setNote] = useState('');
  const [now] = useState(Date.now);
  const x = TEXT[kind];
  const { shown, filter } = useRepairFilter(items);
  if (kind !== 'kit' && mode !== 'encrypted') return <P>This version of the app cannot lock what you save, so it does not keep documents. The installed version does.</P>;
  const add = async (d: New, photo: Photo | null) => {
    if (!engine) return;
    const id = Crypto.randomUUID();
    if (photo) await savePhoto(db, id, photo);
    await engine.saveItem('', kind, { ...d, photo: !!photo }, id);
    const reminded = !d.expires || (await enableReminders(db).catch(() => false));
    setNote(reminded ? 'Saved.' : "Saved, but this phone will not remind you: notifications are off for this app in the phone's settings.");
  };
  const sorted = kind === 'kit' ? [...shown].sort((a, b) => (a.data.expires ?? Infinity) - (b.data.expires ?? Infinity)) : shown;
  return (
    <>
      <P>{x.intro}</P>
      <Adder label={x.add} color={t.fire}>
        {(close) => <Form kind={kind} have={items.map((i) => i.data.what)} onSave={async (d, photo) => { await add(d, photo); close(); }} />}
      </Adder>
      {!!note && <P>{note}</P>}
      {filter}
      {sorted.map((i) => {
        const e = i.data.expires;
        return (
          <Card key={i.id}>
            <Text style={{ fontWeight: '700', fontSize: 17, color: t.ink }}>{i.data.what}</Text>
            {!!i.data.detail && <P>{i.data.detail}</P>}
            {!!e && <Text style={{ fontWeight: '700', color: e < now ? t.redText : e < now + 30 * 86400_000 ? t.fireText : t.mute }}>{e < now ? 'Expired' : 'Expires'} {day(e)}</Text>}
            {i.data.photo && <StoredPhoto source={`db:${i.id}`} label={`Photo of ${i.data.what}. Tap to enlarge`} size={96} />}
            {kind !== 'doc' && <RepairFlag i={i} />}
            <Confirm label="Delete" sure={`Delete ${i.data.what} from this phone?`} onConfirm={() => engine?.removeItem(i.id)} />
          </Card>
        );
      })}
      {x.photo && <P mute size={14}>Locked with encryption on this phone. Photos here are not part of &ldquo;Save a copy of my data&rdquo; or &ldquo;Move to a new phone&rdquo;, so keep a copy somewhere else too. A photo you chose also stays in your photo library.</P>}
    </>
  );
}

function Form({ kind, have, onSave }: { kind: Kind; have: string[]; onSave: (d: New, photo: Photo | null) => Promise<void> }) {
  const t = useTheme();
  const [now] = useState(Date.now);
  const [what, setWhat] = useState('');
  const [detail, setDetail] = useState('');
  const [expires, setExpires] = useState<number | null>(null);
  const [photo, setPhoto] = useState<Photo | null>(null);
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);
  const x = TEXT[kind];
  const take = (camera: boolean) => getPhotos(camera).then((p) => p[0] && setPhoto(p[0])).catch((e: Error) => setNote(e.message));
  const save = async () => {
    if (busy) return;
    if (!what.trim()) return setNote('Give it a name first.');
    setBusy(true);
    try {
      await onSave({ what: what.trim(), detail: detail.trim(), expires }, photo);
    } catch (e) {
      setNote((e as Error).message);
      setBusy(false);
    }
  };
  return (
    <>
      <Field label={x.what} value={what} onChangeText={setWhat} maxLength={80} />
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
        {x.ideas.filter((i) => !have.includes(i)).map((i) => <Chip key={i} label={i} on={what === i} onPress={() => setWhat(i)} />)}
      </View>
      <Field wrap label={x.detail} value={detail} onChangeText={setDetail} maxLength={300} />
      {kind === 'kit' && <DateField label="Expires" value={expires} onChange={setExpires} start={now} optional />}
      {x.photo && (
        <>
          {photo && <Image source={{ uri: uri(photo) }} style={{ width: 120, height: 120, borderRadius: 10 }} accessibilityLabel="The photo you took" />}
          <View style={{ flexDirection: 'row', gap: 8 }}>
            <Button ghost label="Take photo" style={{ flex: 1 }} onPress={() => take(true)} />
            <Button ghost label="Choose photo" style={{ flex: 1 }} onPress={() => take(false)} />
          </View>
        </>
      )}
      <Button label="Save" color={t.fire} onPress={save} />
      {!!note && <P>{note}</P>}
    </>
  );
}
