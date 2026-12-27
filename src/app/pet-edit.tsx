// Add a pet, or change one. The first questions are enough to be useful; the rest waits.
import * as Crypto from 'expo-crypto';
import { router, useLocalSearchParams } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { useState } from 'react';
import { Image, Text, View } from 'react-native';
import { LockGate } from '../components/LockGate';
import { close, Confirm, Page } from '../components/Page';
import { PetPhoto } from '../components/Pets';
import { Button, Chip, Field, P } from '../components/ui';
import { useQuery } from '../db';
import { PET_FIELDS, PET_TYPES, removePet, savePet, THUMB_MAX, type Pet, type PetData, type PetField } from '../lib/core/pets.ts';
import { getPhotos, savePhoto, uri, type Photo } from '../lib/files';
import { getPets, noteInHousehold } from '../lib/pets';
import { updateSheets } from '../lib/vital';
import { useEngine } from '../lib/sync';
import { useTheme } from '../lib/theme';

export default function PetEdit() {
  const { id } = useLocalSearchParams<{ id?: string }>();
  const pets = useQuery(getPets, null as Pet[] | null);
  const pet = pets?.find((p) => p.id === id);
  return (
    <Page title={id ? pet?.what ?? 'Pet' : 'Add a pet'}>
      <LockGate>{!pets ? null : id && !pet ? <P>This pet is not on this phone.</P> : <Form pet={pet} call={pets.find((p) => p.call)?.call} />}</LockGate>
    </Page>
  );
}

/** `call` is the number given for another pet, so it is typed only once. */
function Form({ pet, call }: { pet?: Pet; call?: string }) {
  const db = useSQLiteContext();
  const t = useTheme();
  const engine = useEngine();
  const [d, setD] = useState<PetData>(() => {
    if (!pet) return { what: '', type: '', ...(call ? { call } : {}) };
    const { id: _id, group_id: _g, owner: _o, shared: _s, ...data } = pet;
    return data;
  });
  const [photo, setPhoto] = useState<(Photo & { thumb?: string }) | null>(null);
  const [more, setMore] = useState(() => !!pet && PET_FIELDS.some((f) => f.more && pet[f.key]));
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);
  if (!engine) return null;

  const take = (camera: boolean) => getPhotos(camera, false, THUMB_MAX).then((p) => p[0] && setPhoto(p[0])).catch((e: Error) => setNote(e.message));
  const save = async () => {
    if (busy) return;
    if (!d.what.trim()) return setNote('Add a name first.');
    setBusy(true);
    try {
      const id = pet?.id ?? Crypto.randomUUID();
      const clean = { ...d, what: d.what.trim() };
      for (const f of PET_FIELDS) clean[f.key] = clean[f.key]?.trim() || undefined;
      if (photo) {
        await savePhoto(db, id, photo);
        Object.assign(clean, { photo: true, thumb: photo.thumb });
      }
      await savePet(db, engine, id, clean);
      await updateSheets(db, engine);
      if (clean.type) await noteInHousehold(db, clean.type);
      if (pet) close();
      else router.replace(`/pet/${id}`);
    } catch (e) {
      setNote((e as Error).message);
      setBusy(false);
    }
  };
  const field = (f: PetField) => (
    <View key={f.key} style={{ gap: 4 }}>
      <Field label={f.label} value={d[f.key] ?? ''} onChangeText={(v) => setD((x) => ({ ...x, [f.key]: v }))} placeholder={f.hint} maxLength={f.max} multiline={f.tall} wrap={!f.tall && f.max >= 100} />
      {f.own && <P mute size={13}>Only you see this.</P>}
      {f.key === 'chip' && <P mute size={13}>Groups never see this. It helps to prove that a pet is yours.</P>}
    </View>
  );
  const has = !!photo || !!pet?.photo || !!pet?.thumb;
  return (
    <>
      {photo ? <Image source={{ uri: uri(photo) }} accessibilityLabel="The photo you chose" resizeMode="contain" style={{ width: '100%', aspectRatio: 1, borderRadius: 16 }} /> : pet && <PetPhoto pet={pet} />}
      <View style={{ flexDirection: 'row', gap: 8 }}>
        <Button ghost label={has ? 'New photo' : 'Take photo'} style={{ flex: 1 }} onPress={() => void take(true)} />
        <Button ghost label="Choose photo" style={{ flex: 1 }} onPress={() => void take(false)} />
      </View>
      {!has && <P mute size={14}>Their whole body from the side shows the most. One with you in it helps to show that they are yours.</P>}
      <Field label="Name" value={d.what} onChangeText={(what) => setD((x) => ({ ...x, what }))} maxLength={40} />
      <View style={{ gap: 8 }}>
        <Text style={{ fontWeight: '700', color: t.ink }}>What kind of animal?</Text>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>{PET_TYPES.map((k) => <Chip key={k} label={k} on={d.type === k} onPress={() => setD((x) => ({ ...x, type: k }))} />)}</View>
      </View>
      {PET_FIELDS.filter((f) => !f.more).map(field)}
      {more ? PET_FIELDS.filter((f) => f.more).map(field) : <Button label="Add more details" icon="add" ghost onPress={() => setMore(true)} />}
      {!more && <P mute size={14}>Medication, food, vet and microchip. You can add these later.</P>}
      {!!note && <P>{note}</P>}
      <Button label="Save" color={t.fire} onPress={() => void save()} />
      {pet && <Confirm label={`Delete ${pet.what}`} sure={`Delete ${pet.what} from this phone, from any group that sees them, and from your rescue sheet?`} onConfirm={() => void removePet(db, engine, pet.id).then(() => updateSheets(db, engine)).then(() => { router.dismissTo('/pets'); })} />}
    </>
  );
}
