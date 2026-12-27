// Add a place in two steps: where it is, then what it is.
import { useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Text, View } from 'react-native';
import { close, Page } from '../components/Page';
import { hasFit, PlaceFit, type Fit } from '../components/PlaceFit';
import { TYPES } from '../components/PlaceInfo';
import { Button, Chip, Field, P } from '../components/ui';
import { WhereIsIt } from '../components/WhereIsIt';
import { getGroups, useQuery } from '../db';
import type { Point } from '../lib/core/geo.ts';
import { everyday, mayShare } from '../lib/core/places.ts';
import { useEngine } from '../lib/sync';
import { useTheme } from '../lib/theme';
import { named } from '../lib/core/kind.ts';

export default function NewPlace() {
  // `type` is home when someone came here to save their home. Then there is nothing to choose.
  const { group, type } = useLocalSearchParams<{ group?: string; type?: string }>();
  const home = type === 'home';
  const [at, setAt] = useState<Point | null>(null);
  if (!at) return <WhereIsIt title={home ? 'Where is your home?' : undefined} onPick={setAt} />;
  return <What at={at} home={home} group={group ?? ''} onBack={() => setAt(null)} />;
}

function What({ at, home, group, onBack }: { at: Point; home: boolean; group: string; onBack: () => void }) {
  const t = useTheme();
  const engine = useEngine();
  const mine = useQuery(getGroups, []).filter((g) => (g.state === 'active' || g.state === 'local') && g.role === 'organizer');
  const [name, setName] = useState(home ? 'Home' : '');
  const [type, setType] = useState(home ? 'home' : 'meet');
  const [fit, setFit] = useState<Fit>({});
  const [detail, setDetail] = useState('');
  const [to, setTo] = useState(group);
  const [note, setNote] = useState('');
  if (!engine) return null;
  const groups = mine.filter((g) => mayShare(type, g.kind));
  // Someone adding to a group only sees what that group may have.
  const inGroup = mine.find((g) => g.id === group);
  const types = TYPES.filter(([k]) => !inGroup || mayShare(k, inGroup.kind));
  const pick = (k: string) => {
    // Where someone lives or goes to school is theirs alone until they choose to share it.
    if (everyday(k) !== everyday(type)) setTo(everyday(k) ? '' : group);
    setType(k);
  };
  const chips = (list: typeof TYPES) => <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>{list.map(([k, label]) => <Chip key={k} label={label} on={type === k} onPress={() => pick(k)} />)}</View>;
  const daily = types.filter(([k]) => everyday(k));
  return (
    <Page title={home ? 'Save your home' : 'What is it?'} onClose={onBack}>
      {home && <P>When an official alert covers this spot, the app says so when you open it, even if you are away.</P>}
      <Field label="Name" value={name} onChangeText={setName} maxLength={80} placeholder="e.g. Community hall" />
      {!home && chips(types.filter(([k]) => !everyday(k)))}
      {!home && daily.length > 0 && (
        <>
          <Text style={{ fontWeight: '700', color: t.ink }}>Or a place of your everyday life</Text>
          {chips(daily)}
        </>
      )}
      <PlaceFit type={type} fit={fit} onChange={setFit} />
      {!home && <Field wrap label="Notes (optional)" value={detail} onChangeText={setDetail} maxLength={300} placeholder="e.g. Side door, key with Sam" />}
      {groups.length > 0 && (
        <>
          <Text style={{ fontWeight: '700', color: t.ink }}>Who can see it?</Text>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
            <Chip label="Only me" on={!to} onPress={() => setTo('')} />
            {groups.map((g) => <Chip key={g.id} label={named(g)} on={to === g.id} onPress={() => setTo(g.id)} />)}
          </View>
        </>
      )}
      {everyday(type) && <P mute size={14}>{to ? 'Everyone in that group can see it.' : groups.length ? 'It stays on this phone unless you share it with your family.' : 'It stays on this phone.'}</P>}
      {!!note && <P>{note}</P>}
      <Button label={home ? 'Save home' : 'Save place'} color={t.fire} onPress={async () => {
        if (!name.trim()) return setNote('Give it a name first.');
        await engine.saveItem(to, 'place', { what: name.trim(), type, lat: at.lat, lon: at.lon, detail: detail.trim(), ...(hasFit(type) && { unfit: fit.unfit ?? [], far: type === 'meet' && !!fit.far }) });
        close();
      }} />
    </Page>
  );
}
