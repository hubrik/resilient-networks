// Places that matter in an emergency: meeting places, shelters, water, hazards.
// Works with no signal: GPS needs no connection, so each place shows how far
// it is and which way, with an arrow that follows the compass.
import * as Location from 'expo-location';
import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { Text, View } from 'react-native';
import { Confirm, Page } from '../components/Page';
import { Screen } from '../components/Screen';
import { Button, Card, Chip, Field, H, P } from '../components/ui';
import { getGroups, getItems, useQuery, type Group, type Item } from '../db';
import { bearing, direction, distance, howFar, parsePoint, showPoint, valid, type Point } from '../lib/core/geo.ts';
import { useEngine } from '../lib/sync';
import { useTheme } from '../lib/theme';
import { allowLocation, openMap } from '../lib/whereabouts';

const TYPES = [
  ['meet', 'Meeting place'],
  ['shelter', 'Shelter or reception centre'],
  ['water', 'Water'],
  ['route', 'Road or route'],
  ['hazard', 'Danger: stay away'],
] as const;
const typeName = (k?: string) => TYPES.find(([t]) => t === k)?.[1] ?? 'Place';

/** Where the phone is and which way it faces. Starts only once location is allowed. */
function useHere(on: boolean) {
  const [here, setHere] = useState<Point | null>(null);
  const [heading, setHeading] = useState<number | null>(null);
  useEffect(() => {
    if (!on) return;
    let live = true;
    const subs: Location.LocationSubscription[] = [];
    void Location.getLastKnownPositionAsync().then((p) => live && p && setHere({ lat: p.coords.latitude, lon: p.coords.longitude })).catch(() => {});
    void Location.watchPositionAsync({ accuracy: Location.Accuracy.Balanced, distanceInterval: 20 }, (p) => setHere({ lat: p.coords.latitude, lon: p.coords.longitude }))
      .then((s) => (live ? subs.push(s) : s.remove()))
      .catch(() => {});
    void Location.watchHeadingAsync((h) => setHeading(h.trueHeading >= 0 ? h.trueHeading : h.magHeading))
      .then((s) => (live ? subs.push(s) : s.remove()))
      .catch(() => {});
    return () => {
      live = false;
      subs.forEach((s) => s.remove());
    };
  }, [on]);
  return { here, heading };
}

export default function Places() {
  const { group: only } = useLocalSearchParams<{ group?: string }>();
  const engine = useEngine();
  const groups = useQuery(getGroups, []).filter((g) => g.state === 'active' && (!only || g.id === only));
  const mine = useQuery((d) => getItems(d, '', 'place'), []);
  const [allowed, setAllowed] = useState<boolean | null>(null);
  useEffect(() => {
    void Location.getForegroundPermissionsAsync().then((p) => setAllowed(p.granted)).catch(() => setAllowed(false));
  }, []);
  const { here, heading } = useHere(!!allowed);
  const [adding, setAdding] = useState(false);
  if (!engine) return <Screen title="Places"><P>This is not available right now.</P></Screen>;
  const canAdd = groups.filter((g) => g.role === 'organizer');
  const body = (
    <>
      <P>Where to meet, where to get help, and where not to go. Each one shows how far it is and which way, even with no signal.</P>
      <Button label="See them on a map" ghost onPress={() => router.push('/map')} />
      {allowed === false && <Button label="Show how far each place is" onPress={async () => setAllowed(await allowLocation())} />}
      {allowed && !here && <P mute size={14}>Finding where you are. Outside, this takes a few seconds.</P>}
      {adding ? (
        <AddPlace here={here} groups={canAdd} onDone={() => setAdding(false)} />
      ) : (
        <Button label="Add a place" ghost onPress={() => setAdding(true)} />
      )}
      {!only && <PlaceList title="Only on this phone" items={mine} here={here} heading={heading} canRemove />}
      {groups.map((g) => <GroupPlaces key={g.id} g={g} here={here} heading={heading} />)}
    </>
  );
  // One group's places are a page of that group. All of them together have a place in the bottom bar.
  return only ? <Page title="Places" sub={groups[0]?.name}>{body}</Page> : <Screen title="Places">{body}</Screen>;
}

function GroupPlaces({ g, here, heading }: { g: Group; here: Point | null; heading: number | null }) {
  const items = useQuery((d) => getItems(d, g.id, 'place'), [], g.id);
  if (!items.length && g.role !== 'organizer') return null;
  return <PlaceList title={g.name} items={items} here={here} heading={heading} canRemove={g.role === 'organizer'} empty="No places yet. Add the group's meeting places so everyone has them." />;
}

function PlaceList({ title, items, here, heading, canRemove, empty }: { title: string; items: Item[]; here: Point | null; heading: number | null; canRemove: boolean; empty?: string }) {
  const engine = useEngine();
  const near = [...items].filter((i) => valid(i.data)).sort((a, b) => (here ? distance(here, a.data as Point) - distance(here, b.data as Point) : 0));
  if (!near.length && !empty) return null;
  return (
    <>
      <H size={17}>{title}</H>
      {!near.length && <P mute size={14}>{empty}</P>}
      {near.map((i) => (
        <PlaceCard key={i.id} i={i} here={here} heading={heading}>
          {canRemove && engine && <Confirm label="Remove" sure={`Remove “${i.data.what}”?`} onConfirm={() => engine.removeItem(i.id)} />}
        </PlaceCard>
      ))}
    </>
  );
}

function PlaceCard({ i, here, heading, children }: { i: Item; here: Point | null; heading: number | null; children?: React.ReactNode }) {
  const t = useTheme();
  const p = { lat: i.data.lat!, lon: i.data.lon! };
  const hazard = i.data.type === 'hazard';
  const m = here ? distance(here, p) : null;
  const b = here ? bearing(here, p) : null;
  const far = m === null || b === null ? null : howFar(m);
  const said = far === null ? null : far === 'here' ? 'You are here' : `${far} ${direction(b!)}`;
  return (
    <Card>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
        {b !== null && far !== 'here' && (
          <Text
            accessible={false}
            style={{ fontSize: 34, fontWeight: '800', color: hazard ? t.fire : t.lake, transform: [{ rotate: `${b - (heading ?? 0)}deg` }] }}
          >
            ↑
          </Text>
        )}
        <View style={{ flex: 1 }}>
          <Text style={{ fontWeight: '800', fontSize: 17, color: t.ink }}>{i.data.what}</Text>
          <P mute size={14}>{typeName(i.data.type)}{said ? `: ${said}` : ''}</P>
        </View>
      </View>
      {!!i.data.detail && <P size={15}>{i.data.detail}</P>}
      {heading === null && b !== null && far !== 'here' && <P mute size={13}>The arrow points as if the top of your phone faces north.</P>}
      <Button label="Open in maps" ghost onPress={() => openMap(p.lat, p.lon, i.data.what)} />
      {children}
    </Card>
  );
}

function AddPlace({ here, groups, onDone }: { here: Point | null; groups: Group[]; onDone: () => void }) {
  const engine = useEngine();
  const [name, setName] = useState('');
  const [type, setType] = useState<string>('meet');
  const [where, setWhere] = useState('');
  const [detail, setDetail] = useState('');
  const [to, setTo] = useState('');
  const [note, setNote] = useState('');
  if (!engine) return null;
  return (
    <Card style={{ gap: 10 }}>
      <Field label="Name" value={name} onChangeText={setName} maxLength={80} placeholder="e.g. Community hall" />
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>{TYPES.map(([k, label]) => <Chip key={k} label={label} on={type === k} onPress={() => setType(k)} />)}</View>
      <Field label="Where (coordinates or a map link)" value={where} onChangeText={setWhere} maxLength={300} placeholder="49.4928, -117.2948" autoCapitalize="none" />
      {here && <Button label="Use where I am now" ghost onPress={() => setWhere(showPoint(here))} />}
      <Field label="Notes (optional)" value={detail} onChangeText={setDetail} maxLength={300} placeholder="e.g. Side door, key with Sam" />
      {groups.length > 0 && (
        <>
          <P size={15}>Who gets it</P>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
            <Chip label="Only me" on={!to} onPress={() => setTo('')} />
            {groups.map((g) => <Chip key={g.id} label={g.name} on={to === g.id} onPress={() => setTo(g.id)} />)}
          </View>
        </>
      )}
      <Button label="Save place" onPress={async () => {
        const p = parsePoint(where);
        if (!name.trim()) return setNote('Give it a name first.');
        if (!p) return setNote(here ? 'Tap "Use where I am now", or paste coordinates like 49.4928, -117.2948.' : 'Paste coordinates like 49.4928, -117.2948, or a map link.');
        await engine.saveItem(to, 'place', { what: name.trim(), type, lat: p.lat, lon: p.lon, detail: detail.trim() });
        onDone();
      }} />
      {!!note && <P>{note}</P>}
      <Button label="Cancel" ghost onPress={onDone} />
    </Card>
  );
}
