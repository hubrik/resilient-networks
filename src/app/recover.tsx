// After an emergency: steps, a damage record, and help you can get.
import * as Clipboard from 'expo-clipboard';
import * as Crypto from 'expo-crypto';
import { useLocalSearchParams } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { useState } from 'react';
import { Image, Text, View } from 'react-native';
import { Links } from '../components/List';
import { Page, Toggle } from '../components/Page';
import { Button, Card, CheckRow, Field, P } from '../components/ui';
import { RECOVERY_STEPS, SUPPORT } from '../content/recover';
import { addRecord, getAnswers, getRecord, getSetting, setAnswer, setSetting, useQuery } from '../db';
import { getPhotos, savePhoto, uri, type Photo } from '../lib/files';
import { when } from '../lib/when';
import { useTheme } from '../lib/theme';
import { StoredPhoto } from '../components/Photo';
import { LockGate } from '../components/LockGate';

const TITLES: Record<string, string> = { steps: 'Recovery steps', record: 'Damage record', support: 'Help you can get' };

export default function Recover() {
  const { part = '' } = useLocalSearchParams<{ part?: string }>();
  const a = useQuery(getAnswers, {}).recovery ?? {};
  const done = RECOVERY_STEPS.filter((_, i) => a[`r${i}`]).length;
  return (
    <Page title={TITLES[part] ?? 'After an emergency'}>
      {part === 'steps' ? <Steps /> : part === 'record' ? <LockGate><RecordPart /></LockGate> : part === 'support' ? <Support /> : (
        <Links
          rows={[
            { href: '/recover?part=steps', title: 'Recovery steps', detail: `${done} of ${RECOVERY_STEPS.length} done`, icon: 'checkmark-circle-outline' },
            { href: '/recover?part=record', title: 'Damage record', detail: 'Photos and notes for your claim', icon: 'camera-outline' },
            { href: '/recover?part=support', title: 'Help you can get', detail: 'Money, a place to stay, someone to talk to', icon: 'heart-outline' },
            { href: '/my-people', title: 'How your people are', detail: 'Who is safe, and who to call', icon: 'people-outline' },
            { href: '/lessons', title: 'What we learned', detail: 'What to keep, and what to change', icon: 'bulb-outline' },
          ]}
        />
      )}
      <P mute size={13}>Struggling? Call or text 9-8-8 any time, or call 8-1-1 to talk to a nurse.</P>
    </Page>
  );
}

function Support() {
  const t = useTheme();
  return (
    <>
      <P mute size={14}>Saved on this phone.</P>
      {SUPPORT.map((s) => (
        <Card key={s.title}>
          <Text style={{ fontWeight: '800', fontSize: 17, color: t.ink }}>{s.title}</Text>
          <P>{s.body}</P>
        </Card>
      ))}
    </>
  );
}

function Steps() {
  const db = useSQLiteContext();
  const all = useQuery(getAnswers, {});
  const recovering = useQuery((d) => getSetting(d, 'recovering', false), true);
  const a = all.recovery ?? {};
  const done = RECOVERY_STEPS.filter((_, i) => a[`r${i}`]).length;
  return (
    <>
      <P mute size={14}>{done} of {RECOVERY_STEPS.length} done. Take them one at a time.</P>
      {!recovering && <Toggle label="Keep these on Home" hint="Home shows one recovery step at a time until things are back to normal." value={false} onChange={() => void setSetting(db, 'recovering', true)} />}
      {RECOVERY_STEPS.map((s, i) => (
        <CheckRow key={s} n={i + 1} label={s} checked={!!a[`r${i}`]} onToggle={() => setAnswer(db, 'recovery', `r${i}`, !a[`r${i}`])} />
      ))}
    </>
  );
}

function RecordPart() {
  const db = useSQLiteContext();
  const t = useTheme();
  const entries = useQuery(getRecord, []);
  const [text, setText] = useState('');
  const [photos, setPhotos] = useState<Photo[]>([]);
  const [note, setNote] = useState('');
  const [copied, setCopied] = useState(false);

  const pick = async (camera: boolean) => {
    try {
      setNote('');
      const got = await getPhotos(camera, true);
      setPhotos((p) => [...p, ...got]);
    } catch (e) {
      setNote((e as Error).message);
    }
  };
  const save = async () => {
    if (!text.trim() && !photos.length) return;
    const refs: string[] = [];
    for (const p of photos) {
      const id = Crypto.randomUUID();
      await savePhoto(db, id, p);
      refs.push(`db:${id}`);
    }
    await addRecord(db, text.trim() || 'Photos', refs);
    setText('');
    setPhotos([]);
  };
  const summary = () =>
    'Damage record\n' +
    [...entries].reverse().map((e) => {
      const n = (JSON.parse(e.photos) as string[]).length;
      return `- ${when(e.created_at)}: ${e.text}${n ? ` (${n} photo${n > 1 ? 's' : ''})` : ''}`;
    }).join('\n');

  return (
    <>
      <P mute size={14}>Notes and photos are timestamped and stay on this phone until you choose to share them. They make insurance and support claims faster.</P>
      <Field label="What happened or what did you find?" value={text} onChangeText={setText} multiline placeholder="e.g. Smoke damage in the kitchen" style={{ minHeight: 80 }} />
      {photos.length > 0 && (
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
          {photos.map((p, i) => <Image key={i} source={{ uri: uri(p) }} style={{ width: 64, height: 64, borderRadius: 8 }} accessibilityLabel={`Photo ${i + 1}, not saved yet`} />)}
        </View>
      )}
      <View style={{ flexDirection: 'row', gap: 8 }}>
        <Button ghost label="Take photo" onPress={() => pick(true)} style={{ flex: 1 }} />
        <Button ghost label="Choose photos" onPress={() => pick(false)} style={{ flex: 1 }} />
      </View>
      {!!note && <P>{note}</P>}
      <Button label="Add to record" color={t.fire} onPress={save} />
      {entries.map((e) => (
        <Card key={e.id}>
          <P mute size={13}>{when(e.created_at)}</P>
          <P>{e.text}</P>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
            {(JSON.parse(e.photos) as string[]).map((u, i) => <StoredPhoto key={u} source={u} size={56} label={`Photo ${i + 1} of ${e.text}. Tap to enlarge`} />)}
          </View>
        </Card>
      ))}
      {entries.length > 0 && (
        <Button
          label={copied ? 'Claim summary copied' : 'Copy a claim summary'}
          onPress={async () => {
            await Clipboard.setStringAsync(summary());
            setCopied(true);
          }}
        />
      )}
    </>
  );
}
