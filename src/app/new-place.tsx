// Add a place in two steps: where it is, then what it is.
import { useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Text, View } from 'react-native';
import { close, Page } from '../components/Page';
import { TYPES } from '../components/PlaceInfo';
import { Button, Chip, Field, P } from '../components/ui';
import { WhereIsIt } from '../components/WhereIsIt';
import { getGroups, useQuery } from '../db';
import type { Point } from '../lib/core/geo.ts';
import { useEngine } from '../lib/sync';
import { useTheme } from '../lib/theme';

export default function NewPlace() {
  const { group } = useLocalSearchParams<{ group?: string }>();
  const [at, setAt] = useState<Point | null>(null);
  if (!at) return <WhereIsIt onPick={setAt} />;
  return <What at={at} group={group ?? ''} onBack={() => setAt(null)} />;
}

function What({ at, group, onBack }: { at: Point; group: string; onBack: () => void }) {
  const t = useTheme();
  const engine = useEngine();
  const groups = useQuery(getGroups, []).filter((g) => (g.state === 'active' || g.state === 'local') && g.role === 'organizer');
  const [name, setName] = useState('');
  const [type, setType] = useState('meet');
  const [detail, setDetail] = useState('');
  const [to, setTo] = useState(group);
  const [note, setNote] = useState('');
  if (!engine) return null;
  return (
    <Page title="What is it?" onClose={onBack}>
      <Field label="Name" value={name} onChangeText={setName} maxLength={80} placeholder="e.g. Community hall" />
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>{TYPES.map(([k, label]) => <Chip key={k} label={label} on={type === k} onPress={() => setType(k)} />)}</View>
      <Field label="Notes (optional)" value={detail} onChangeText={setDetail} maxLength={300} placeholder="e.g. Side door, key with Sam" />
      {groups.length > 0 && (
        <>
          <Text style={{ fontWeight: '700', color: t.ink }}>Who can see it?</Text>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
            <Chip label="Only me" on={!to} onPress={() => setTo('')} />
            {groups.map((g) => <Chip key={g.id} label={g.name} on={to === g.id} onPress={() => setTo(g.id)} />)}
          </View>
        </>
      )}
      {!!note && <P>{note}</P>}
      <Button label="Save place" color={t.fire} onPress={async () => {
        if (!name.trim()) return setNote('Give it a name first.');
        await engine.saveItem(to, 'place', { what: name.trim(), type, lat: at.lat, lon: at.lon, detail: detail.trim() });
        close();
      }} />
    </Page>
  );
}
