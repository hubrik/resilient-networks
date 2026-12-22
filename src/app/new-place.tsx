// Add a place in two steps: where it is, then what it is.
import Ionicons from '@expo/vector-icons/Ionicons';
import { useLocalSearchParams } from 'expo-router';
import { useRef, useState } from 'react';
import { Text, View } from 'react-native';
import { AreaMap, around, loadMap, usePack, type CameraRef, type MapRef } from '../components/AreaMap';
import { close, Page } from '../components/Page';
import { TYPES } from '../components/PlaceInfo';
import { Button, Chip, Field, P } from '../components/ui';
import { getGroups, getSetting, useQuery } from '../db';
import { parsePoint, type Point } from '../lib/core/geo.ts';
import { useHere } from '../lib/here';
import { useEngine } from '../lib/sync';
import { useTheme } from '../lib/theme';

export default function NewPlace() {
  const { group } = useLocalSearchParams<{ group?: string }>();
  const [at, setAt] = useState<Point | null>(null);
  if (!at) return <Where onPick={setAt} />;
  return <What at={at} group={group ?? ''} onBack={() => setAt(null)} />;
}

function Where({ onPick }: { onPick: (p: Point) => void }) {
  const t = useTheme();
  const { here, allowed, ask } = useHere();
  const pack = usePack(useQuery((d) => getSetting<string | null>(d, 'mapShown', null), null));
  const Lib = loadMap();
  const map = useRef<MapRef>(null);
  const camera = useRef<CameraRef>(null);
  const [typing, setTyping] = useState(false);
  const [text, setText] = useState('');
  const [note, setNote] = useState('');
  const withMap = !!Lib && !!pack && !typing;
  const inside = !!here && !!pack && here.lon > pack.bbox[0] && here.lat > pack.bbox[1] && here.lon < pack.bbox[2] && here.lat < pack.bbox[3];

  if (withMap) {
    const drop = async () => {
      const [center, zoom] = await Promise.all([map.current?.getCenter(), map.current?.getZoom()]).catch(() => []);
      if (!center || zoom === undefined) return setNote('The map is not ready yet. Try again in a moment.');
      if (zoom < 12) return setNote('Zoom in closer first, so the pin lands in the right spot.');
      onPick({ lat: center[1], lon: center[0] });
    };
    return (
      <Page title="Where is it?" sub="Move the map until the pin is on the place" fixed>
        <View style={{ flex: 1 }}>
          <AreaMap Lib={Lib} pack={pack} view={inside ? around([here]) : null} mapRef={map} cameraRef={camera} />
          <View pointerEvents="none" style={{ position: 'absolute', left: 0, right: 0, top: 0, bottom: 0, alignItems: 'center', justifyContent: 'center' }}>
            {/* Lifted by half its height, so its tip is on the middle of the map. */}
            <Ionicons name="location-sharp" size={52} color={t.red} style={{ marginBottom: 48 }} />
          </View>
        </View>
        <View style={{ padding: 16, paddingBottom: 36, gap: 10 }}>
          {!!note && <P>{note}</P>}
          <Button label="Use this spot" color={t.fire} onPress={() => void drop()} />
          <View style={{ flexDirection: 'row', gap: 10 }}>
            {allowed === false && <Button label="Find me" ghost style={{ flex: 1 }} onPress={() => void ask()} />}
            {inside && <Button label="Go to where I am" ghost style={{ flex: 1 }} onPress={() => camera.current?.flyTo({ center: [here.lon, here.lat], zoom: 15, duration: 600 })} />}
            <Button label="Paste a link" ghost style={{ flex: 1 }} onPress={() => { setNote(''); setTyping(true); }} />
          </View>
        </View>
      </Page>
    );
  }
  const paste = !!text || typing || allowed === false;
  return (
    <Page title="Where is it?" onClose={typing && Lib && pack ? () => setTyping(false) : close}>
      <P>Are you at the place now? Then this is quick, and it works with no signal.</P>
      {here ? <Button label="Use where I am now" color={t.fire} onPress={() => onPick(here)} />
        : allowed === false ? <Button label="Find where I am" color={t.fire} onPress={() => void ask()} />
          : <P mute>Finding where you are. Outside, this takes a few seconds.</P>}
      {paste ? (
        <>
          <Field label="Or paste a map link or coordinates" value={text} onChangeText={setText} maxLength={300} placeholder="49.4928, -117.2948" autoCapitalize="none" />
          <Button label="Next" ghost onPress={() => {
            const p = parsePoint(text);
            if (p) onPick(p);
            else setNote('That has no location in it. It should look like 49.4928, -117.2948, or be a map link with numbers like that.');
          }} />
        </>
      ) : <Button label="It is somewhere else" ghost onPress={() => setTyping(true)} />}
      {!!note && <P>{note}</P>}
    </Page>
  );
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
