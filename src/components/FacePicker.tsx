// Adding, changing and removing the photo of a person or a group.
import { useState } from 'react';
import { View } from 'react-native';
import { pickFace } from '../lib/faces';
import { FaceButton } from './Face';
import { Button, P } from './ui';

/** `who` says who sees the photo. `max` is the most it may hold, in characters. */
export function FacePicker({ name, src, square, who, max, onSave }: {
  name: string; src?: string; square?: boolean; who: string; max?: number; onSave: (data: string | null) => Promise<void> | void;
}) {
  const [open, setOpen] = useState(false);
  const [note, setNote] = useState('');
  const save = async (data: string | null) => {
    await onSave(data);
    setOpen(false);
  };
  const take = async (camera: boolean) => {
    setNote('');
    try {
      const data = await pickFace(camera, max);
      if (data) await save(data);
    } catch (e) {
      setNote((e as Error).message);
    }
  };
  return (
    <>
      <FaceButton name={name} src={src} square={square} open={open} onPress={() => { setNote(''); setOpen(!open); }} />
      {open && (
        <View style={{ gap: 8 }}>
          <View style={{ flexDirection: 'row', gap: 8 }}>
            <Button ghost label="Take photo" style={{ flex: 1 }} onPress={() => void take(true)} />
            <Button ghost label="Choose photo" style={{ flex: 1 }} onPress={() => void take(false)} />
          </View>
          {!!src && <Button ghost label="Remove photo" onPress={() => void save(null)} />}
          <P mute size={14}>{who}</P>
          {!!note && <P>{note}</P>}
        </View>
      )}
    </>
  );
}
