// Recover: steps, a damage record, support and reconnecting with people.
import * as Clipboard from 'expo-clipboard';
import * as Crypto from 'expo-crypto';
import { router, useLocalSearchParams } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { useState } from 'react';
import { Image, Pressable, Text, View } from 'react-native';
import { Page, Toggle } from '../components/Page';
import { Button, Card, CheckRow, Field, H, P } from '../components/ui';
import { RECOVERY_STEPS, SUPPORT } from '../content/recover';
import { addRecord, getAnswers, getPeople, getRecord, getSetting, setAnswer, setSetting, useQuery } from '../db';
import { getPhotos, savePhoto, uri, type Photo } from '../lib/files';
import { useTheme } from '../lib/theme';
import { StoredPhoto } from '../components/Photo';
import { LockGate } from '../components/LockGate';
import { PersonRow } from '../components/PersonRow';

const PARTS = [['steps', 'Steps'], ['record', 'Record'], ['support', 'Support'], ['people', 'People']] as const;
type Part = (typeof PARTS)[number][0];

const when = (ms: number) =>
  new Date(ms).toLocaleString(undefined, { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' });

export default function Recover() {
  const t = useTheme();
  const params = useLocalSearchParams<{ part?: string }>();
  const [part, setPart] = useState<Part>(PARTS.find(([k]) => k === params.part)?.[0] ?? 'steps');
  return (
    <Page title="After an emergency">
      <View style={{ flexDirection: 'row', backgroundColor: t.bg, borderRadius: 14, padding: 4, gap: 4 }} accessibilityRole="tablist">
        {PARTS.map(([k, l]) => (
          <Pressable
            key={k}
            onPress={() => setPart(k)}
            accessibilityRole="tab"
            accessibilityState={{ selected: part === k }}
            style={{ flex: 1, minHeight: 44, borderRadius: 10, alignItems: 'center', justifyContent: 'center', backgroundColor: part === k ? t.card : 'transparent' }}
          >
            <Text style={{ fontWeight: '700', color: part === k ? t.ink : t.mute }}>{l}</Text>
          </Pressable>
        ))}
      </View>
      {part === 'steps' && <><Steps /><Button label="What we learned" ghost onPress={() => router.push('/lessons')} /></>}
      {part === 'record' && <LockGate><RecordPart /></LockGate>}
      {part === 'support' && (
        <>
          <H>Help you can get</H>
          <P mute size={14}>Saved on this phone.</P>
          {SUPPORT.map((s) => (
            <Card key={s.title}>
              <Text style={{ fontWeight: '800', fontSize: 17, color: t.ink }}>{s.title}</Text>
              <P>{s.body}</P>
            </Card>
          ))}
        </>
      )}
      {part === 'people' && <LockGate><Reconnect /></LockGate>}
      <P mute size={13}>Struggling? Call or text 9-8-8 any time, or call 8-1-1 to talk to a nurse.</P>
    </Page>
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
      <H>Recovery steps</H>
      <P mute size={14}>{done} of {RECOVERY_STEPS.length} done. Take them one at a time.</P>
      {!recovering && <Toggle label="Keep these on Home" hint="Home shows one recovery step at a time until things are back to normal." value={false} onChange={() => void setSetting(db, 'recovering', true)} />}
      {RECOVERY_STEPS.map((s, i) => (
        <CheckRow key={s} label={s} checked={!!a[`r${i}`]} onToggle={() => setAnswer(db, 'recovery', `r${i}`, !a[`r${i}`])} />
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
      <H>Record what happened</H>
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

function Reconnect() {
  const people = useQuery(getPeople, []).filter((p) => p.circle !== 'resources');
  const waiting = people.filter((p) => p.status !== 'safe');
  return (
    <>
      <H>Reconnect</H>
      <P mute size={14}>
        {people.length === 0
          ? 'Add people in People so you can see how they are doing.'
          : waiting.length
            ? `${waiting.length} of your people haven't checked in. Connected people update here by themselves; for everyone else, try a call or text.`
            : 'Everyone in your network has checked in.'}
      </P>
      {people.map((p) => <PersonRow key={p.id} p={p} onPress={() => router.push(`/person/${p.id}`)} />)}
    </>
  );
}
