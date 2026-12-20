// Recover: steps, a damage record, support and reconnecting with people.
import * as Clipboard from 'expo-clipboard';
import * as ImagePicker from 'expo-image-picker';
import { useSQLiteContext } from 'expo-sqlite';
import { useState } from 'react';
import { Image, Pressable, Text, View } from 'react-native';
import { Button, Card, CheckRow, Field, H, P, Screen } from '../components/ui';
import { RECOVERY_STEPS, SUPPORT } from '../content/recover';
import { addRecord, getAnswers, getPeople, getRecord, setAnswer, useQuery } from '../db';
import { useTheme } from '../lib/theme';
import { PersonRow } from '../components/PersonRow';

const PARTS = [['steps', 'Steps'], ['record', 'Record'], ['support', 'Support'], ['people', 'People']] as const;
type Part = (typeof PARTS)[number][0];

const when = (ms: number) =>
  new Date(ms).toLocaleString(undefined, { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' });

export default function Recover() {
  const t = useTheme();
  const [part, setPart] = useState<Part>('steps');
  return (
    <Screen>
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
      {part === 'steps' && <Steps />}
      {part === 'record' && <RecordPart />}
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
      {part === 'people' && <Reconnect />}
      <P mute size={13}>Struggling? Call or text 9-8-8 any time, or call 8-1-1 to talk to a nurse.</P>
    </Screen>
  );
}

function Steps() {
  const db = useSQLiteContext();
  const all = useQuery(getAnswers, {});
  const a = all.recovery ?? {};
  const done = RECOVERY_STEPS.filter((_, i) => a[`r${i}`]).length;
  return (
    <>
      <H>Recovery steps</H>
      <P mute size={14}>{done} of {RECOVERY_STEPS.length} done. Take them one at a time.</P>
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
  const [photos, setPhotos] = useState<string[]>([]);
  const [copied, setCopied] = useState(false);

  const pick = async (camera: boolean) => {
    const opts: ImagePicker.ImagePickerOptions = { mediaTypes: ['images'], quality: 0.7, allowsMultipleSelection: !camera };
    const res = camera ? await ImagePicker.launchCameraAsync(opts) : await ImagePicker.launchImageLibraryAsync(opts);
    if (!res.canceled) setPhotos((p) => [...p, ...res.assets.map((x) => x.uri)]);
  };
  const save = async () => {
    if (!text.trim() && !photos.length) return;
    await addRecord(db, text.trim() || 'Photos', photos);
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
          {photos.map((u) => <Image key={u} source={{ uri: u }} style={{ width: 64, height: 64, borderRadius: 8 }} />)}
        </View>
      )}
      <View style={{ flexDirection: 'row', gap: 8 }}>
        <Button ghost label="Take photo" onPress={() => pick(true)} style={{ flex: 1 }} />
        <Button ghost label="Choose photos" onPress={() => pick(false)} style={{ flex: 1 }} />
      </View>
      <Button label="Add to record" color={t.fire} onPress={save} />
      {entries.map((e) => (
        <Card key={e.id}>
          <P mute size={13}>{when(e.created_at)}</P>
          <P>{e.text}</P>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
            {(JSON.parse(e.photos) as string[]).map((u) => <Image key={u} source={{ uri: u }} style={{ width: 56, height: 56, borderRadius: 8 }} />)}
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
          ? 'Add people in My people so you can see how they are doing.'
          : waiting.length
            ? `${waiting.length} of your people haven't checked in. The app keeps trying and tells you when they do.`
            : 'Everyone in your network has checked in.'}
      </P>
      {people.map((p) => <PersonRow key={p.id} p={p} />)}
    </>
  );
}
