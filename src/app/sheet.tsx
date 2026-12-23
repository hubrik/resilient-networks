// The rescue sheet for my home: fill it in, print it, show it at registration, or send it to someone.
import { useSQLiteContext } from 'expo-sqlite';
import { useState } from 'react';
import { Image, Text, View } from 'react-native';
import { Links } from '../components/List';
import { LockGate } from '../components/LockGate';
import { Page } from '../components/Page';
import { Button, Card, CheckRow, Chip, Field, H, P } from '../components/ui';
import { checkedOn, Fields, StillRight } from '../components/Vital';
import { useQuery } from '../db';
import { THUMB_MAX, type Pet } from '../lib/core/pets.ts';
import { gotSheets, HELP, PEOPLE_MAX, sentSheets, SHEET_FIELDS, sheetReady, type HomePerson, type Sheet, type Shown } from '../lib/core/sheet.ts';
import { getPhotos, savePhoto } from '../lib/files';
import { getPets } from '../lib/pets';
import { useEngine } from '../lib/sync';
import { useTheme } from '../lib/theme';
import { saveSheet, startSheet } from '../lib/vital';

export default function SheetPage() {
  return <Page title="Rescue sheet"><LockGate><Load /></LockGate></Page>;
}
function Load() {
  const s = useQuery(startSheet, null as Sheet | null);
  return s && (s.checked ? <Saved s={s} /> : <Start s={s} />);
}

const WHY = 'Who is in your home, who needs help getting out, and where to look. For neighbours, fire crews and searchers.';
function Start({ s }: { s: Sheet }) {
  const t = useTheme();
  const [open, setOpen] = useState(false);
  if (open) return <Edit s={s} />;
  return (
    <>
      <P>{WHY}</P>
      <P>It stays on this phone until you print it or choose someone to send it to. It never goes to a group.</P>
      <Button label="Start" color={t.fire} onPress={() => setOpen(true)} />
      <Theirs />
    </>
  );
}

function Saved({ s }: { s: Sheet }) {
  const db = useSQLiteContext();
  const engine = useEngine();
  const [edit, setEdit] = useState(false);
  const sent = Object.keys(useQuery(sentSheets, {} as Awaited<ReturnType<typeof sentSheets>>)).length;
  if (edit) return <Edit s={s} onDone={() => setEdit(false)} />;
  return (
    <>
      <P>{WHY}</P>
      <StillRight checked={s.checked} onYes={() => engine && void saveSheet(db, engine, { ...s, checked: Date.now() })} />
      <Links rows={[
        { href: '/sheet-view', title: 'See it, or print it for the fridge', detail: checkedOn(s.checked), icon: 'home-outline' },
        { href: '/sheet-share', title: 'Send it to someone', detail: sent ? `${sent === 1 ? '1 person has' : `${sent} people have`} it` : 'Nobody has it', icon: 'person-add-outline' },
        { href: '/sheet-register', title: 'Show for registration', detail: 'At a reception centre, after leaving home', icon: 'reader-outline' },
      ]} />
      <Button label="Change it" icon="create-outline" ghost onPress={() => setEdit(true)} />
      <Theirs />
    </>
  );
}

/** Sheets other people sent. They open with no signal. */
function Theirs() {
  const got = useQuery(gotSheets, [] as { group: string; user: string; sheet: Shown }[]);
  if (!got.length) return null;
  return (
    <>
      <H size={17}>Sent to me</H>
      <Links rows={got.map((g) => ({ key: g.group, href: `/sheet-view?from=${g.group}`, title: g.sheet.by || 'Someone I am connected to', detail: checkedOn(g.sheet.checked), icon: 'home-outline' }))} />
    </>
  );
}

function Edit({ s, onDone }: { s: Sheet; onDone?: () => void }) {
  const db = useSQLiteContext();
  const t = useTheme();
  const engine = useEngine();
  const pets = useQuery(getPets, [] as Pet[]);
  const [d, setD] = useState(s);
  const [open, setOpen] = useState(-1);
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);
  if (!engine) return null;
  const put = (x: Partial<Sheet>) => setD((o) => ({ ...o, ...x }));
  const person = (i: number, x: Partial<HomePerson>) => setD((o) => ({ ...o, people: o.people.map((p, k) => (k === i ? { ...p, ...x } : p)) }));
  const part = (p: 'home' | 'find' | 'tell') => <Fields fields={SHEET_FIELDS.filter((f) => f.part === p)} value={d} onChange={(k, v) => put({ [k]: v })} />;
  const photo = (camera: boolean) => getPhotos(camera, false, THUMB_MAX).then(async ([p]) => {
    if (!p) return;
    await savePhoto(db, 'sheet-me', p);
    put({ photo: p.thumb });
  }).catch((e: Error) => setNote(e.message));
  const save = async () => {
    if (busy) return;
    const people = d.people.filter((p) => p.name.trim()).map((p) => ({ ...p, name: p.name.trim() }));
    if (!sheetReady({ ...d, people })) return setNote('Add at least one person first.');
    setBusy(true);
    await saveSheet(db, engine, { ...d, people, checked: Date.now() }).catch(() => setNote('That did not save. Try again.'));
    setBusy(false);
    onDone?.();
  };
  return (
    <>
      <H size={18}>Who lives here</H>
      <P mute size={14}>Ask the other adults before you list them.</P>
      {d.people.map((p, i) => (
        <Card key={i} style={{ gap: 10 }}>
          {open === i ? (
            <>
              <Field label="Name" value={p.name} onChangeText={(name) => person(i, { name })} maxLength={60} />
              <Field label="Date of birth" value={p.born ?? ''} onChangeText={(born) => person(i, { born })} maxLength={40} placeholder="e.g. March 4, 1961" />
              <Field label="Where they sleep" value={p.sleeps ?? ''} onChangeText={(sleeps) => person(i, { sleeps })} maxLength={60} placeholder="e.g. Upstairs, at the back" />
              <Text style={{ fontWeight: '700', color: t.ink }}>Do they need help?</Text>
              {HELP.map((h) => <CheckRow key={h} plain label={h} checked={!!p.help?.includes(h)} onToggle={() => person(i, { help: p.help?.includes(h) ? p.help.filter((x) => x !== h) : [...(p.help ?? []), h] })} />)}
              <Field label="Anything else a rescuer should know" value={p.note ?? ''} onChangeText={(v) => person(i, { note: v })} maxLength={200} multiline />
              <View style={{ flexDirection: 'row', gap: 8 }}>
                <Button label="Remove" ghost style={{ flex: 1 }} onPress={() => { put({ people: d.people.filter((_, k) => k !== i) }); setOpen(-1); }} />
                <Button label="Done" style={{ flex: 1 }} onPress={() => setOpen(-1)} />
              </View>
            </>
          ) : (
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
              <View style={{ flex: 1 }}>
                <Text style={{ fontWeight: '700', fontSize: 17, color: t.ink }}>{p.name || 'New person'}</Text>
                <P mute size={14}>{p.help?.length ? p.help.join(', ') : p.note || p.sleeps || 'No details yet'}</P>
              </View>
              <Button label="Details" spoken={`Details for ${p.name || 'new person'}`} ghost onPress={() => setOpen(i)} />
            </View>
          )}
        </Card>
      ))}
      {d.people.length < PEOPLE_MAX && <Button label="Add a person" icon="add" ghost onPress={() => { put({ people: [...d.people, { name: '' }] }); setOpen(d.people.length); }} />}

      <H size={18}>Pets</H>
      <Links rows={[{ href: '/pets', icon: 'paw-outline', title: pets.length ? pets.map((p) => p.what).join(', ') : 'Add your pets', detail: pets.length ? 'From your pets list' : 'They appear on this sheet by themselves' }]} />

      <H size={18}>The home</H>
      {part('home')}

      <H size={18}>Finding you</H>
      <P mute size={14}>For police and searchers, if you are the one missing.</P>
      {!!d.photo && <Image source={{ uri: `data:image/jpeg;base64,${d.photo}` }} accessibilityLabel="Your photo" style={{ width: 160, height: 160, borderRadius: 12 }} />}
      <View style={{ flexDirection: 'row', gap: 8 }}>
        <Button ghost label={d.photo ? 'New photo' : 'Take photo'} style={{ flex: 1 }} onPress={() => void photo(true)} />
        <Button ghost label="Choose photo" style={{ flex: 1 }} onPress={() => void photo(false)} />
      </View>
      {!!d.photo && <Chip label="Remove the photo" on={false} onPress={() => put({ photo: undefined })} />}
      {part('find')}

      <H size={18}>Who to tell</H>
      {part('tell')}

      {!!note && <P>{note}</P>}
      <Button label="Save" color={t.fire} onPress={() => void save()} />
      <P mute size={14}>Anyone who already has your sheet gets the changes. Birth dates and insurance are only for the registration page, and are never sent.</P>
    </>
  );
}
