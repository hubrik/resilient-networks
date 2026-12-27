// Flags something as needing repair, on the card where it is listed. The Repairs page lists everything flagged.
import Ionicons from '@expo/vector-icons/Ionicons';
import { useState } from 'react';
import { Text, View } from 'react-native';
import type { Item } from '../db';
import { canRepair, flag, repairOf, unflag } from '../lib/core/repairs.ts';
import { useEngine } from '../lib/sync';
import { useTheme } from '../lib/theme';
import { Button, Chip, Field } from './ui';

/** Saves the change to where the thing is kept: this phone, or its group. */
export function useRepair() {
  const engine = useEngine();
  return {
    needs: (i: Item, why: string, at = Date.now()) => engine?.saveItem(i.group_id, i.kind, flag(i.data, why, at), i.id),
    fixed: (i: Item) => engine?.saveItem(i.group_id, i.kind, unflag(i.data), i.id),
  };
}

export function RepairFlag({ i, uid }: { i: Item; uid?: string }) {
  const t = useTheme();
  const { needs, fixed } = useRepair();
  const [open, setOpen] = useState(false);
  const [why, setWhy] = useState('');
  const repair = repairOf(i.data);
  const mine = canRepair(i, uid);
  if (repair) return (
    <>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
        <Ionicons name="build-outline" size={18} color={t.fireText} />
        <Text style={{ flex: 1, fontWeight: '700', color: t.fireText }}>Needs repair{repair.why ? `: ${repair.why}` : ''}</Text>
      </View>
      {mine && <Button ghost label="It is repaired" spoken={`${i.data.what} is repaired`} onPress={() => void fixed(i)} />}
    </>
  );
  if (!mine) return null;
  if (!open) return <Button ghost icon="build-outline" label="Needs repair" spoken={`${i.data.what} needs repair`} onPress={() => { setWhy(''); setOpen(true); }} />;
  return (
    <>
      <Field wrap label="What is wrong? (optional)" value={why} onChangeText={setWhy} maxLength={200} placeholder="e.g. Will not start" />
      <View style={{ flexDirection: 'row', gap: 8 }}>
        <Button ghost label="Cancel" style={{ flex: 1 }} onPress={() => setOpen(false)} />
        <Button label="Save" spoken={`Save that ${i.data.what} needs repair`} style={{ flex: 1 }} onPress={() => { setOpen(false); void needs(i, why); }} />
      </View>
    </>
  );
}

/** Shows only what needs repair. Not there while nothing does. */
export function useRepairFilter(items: Item[]) {
  const [on, setOn] = useState(false);
  const flagged = items.filter((i) => repairOf(i.data));
  const only = on && flagged.length > 0;
  return {
    shown: only ? flagged : items,
    filter: flagged.length > 0 && (
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
        <Chip label={`All (${items.length})`} on={!only} onPress={() => setOn(false)} />
        <Chip label={`Needs repair (${flagged.length})`} on={only} onPress={() => setOn(true)} />
      </View>
    ),
  };
}
