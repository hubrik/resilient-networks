// Choosing a spot: move the map under a pin, use where the phone is, or paste a map link.
import Ionicons from '@expo/vector-icons/Ionicons';
import { useRef, useState } from 'react';
import { View } from 'react-native';
import { getSetting, useQuery } from '../db';
import { parsePoint, type Point } from '../lib/core/geo.ts';
import { useHere } from '../lib/here';
import { useTheme } from '../lib/theme';
import { AreaMap, around, covers, loadMap, usePack, type CameraRef, type MapRef } from './AreaMap';
import { close, Page } from './Page';
import { Button, Field, P } from './ui';

/** `from` is where the place is now, when it is being moved. The map opens close in on it. */
export function WhereIsIt({ title = 'Where is it?', from, onPick }: { title?: string; from?: Point; onPick: (p: Point) => void }) {
  const t = useTheme();
  const { here, within, allowed, ask } = useHere(true);
  const pack = usePack(useQuery((d) => getSetting<string | null>(d, 'mapShown', null), null));
  const Lib = loadMap();
  const map = useRef<MapRef>(null);
  const camera = useRef<CameraRef>(null);
  const [way, setWay] = useState<'map' | 'type' | null>(null);
  const [text, setText] = useState('');
  const [note, setNote] = useState('');
  // A place the map does not cover cannot be made more precise on it, so there the map is only offered.
  const off = !!from && !!pack && !covers(pack, from);
  const inside = !!here && !!pack && covers(pack, here);
  const go = (w: typeof way) => { setNote(''); setWay(w); };

  if (Lib && pack && (way ?? (off ? 'type' : 'map')) === 'map') {
    const drop = async () => {
      const [center, zoom] = await Promise.all([map.current?.getCenter(), map.current?.getZoom()]).catch(() => []);
      if (!center || zoom === undefined) return setNote('The map is not ready yet. Try again in a moment.');
      if (zoom < 12) return setNote('Zoom in closer first, so the pin lands in the right spot.');
      onPick({ lat: center[1], lon: center[0] });
    };
    return (
      <Page title={title} sub="Move the map until the pin is on the place. Zoom in to be exact." fixed onClose={off ? () => go('type') : close}>
        <View style={{ flex: 1 }}>
          <AreaMap Lib={Lib} pack={pack} view={from && !off ? around([from], 0.0015) : inside ? around([here]) : null} mapRef={map} cameraRef={camera} />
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
            {inside && <Button label="Go to where I am" ghost style={{ flex: 1 }} onPress={() => camera.current?.flyTo({ center: [here.lon, here.lat], zoom: 16, duration: 600 })} />}
            <Button label="Paste a link" ghost style={{ flex: 1 }} onPress={() => go('type')} />
          </View>
        </View>
      </Page>
    );
  }
  const paste = !!text || way === 'type' || allowed === false || off;
  return (
    <Page title={title} onClose={way === 'type' && Lib && pack && !off ? () => go('map') : close}>
      <P>Are you at the place now? Then this is quick, and it works with no signal.</P>
      {here ? (
        <>
          <Button label="Use where I am now" color={t.fire} onPress={() => onPick(here)} />
          {within !== null && <P mute size={14}>{`Right to within about ${Math.max(1, Math.round(within))} m.${within > 20 ? ' Wait a little, outside if you can, and it gets better.' : ''}`}</P>}
        </>
      ) : allowed === false ? <Button label="Find where I am" color={t.fire} onPress={() => void ask()} />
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
      ) : <Button label={from ? 'I am somewhere else' : 'It is somewhere else'} ghost onPress={() => go('type')} />}
      {off && !!Lib && <Button label="Choose on the map" ghost onPress={() => go('map')} />}
      {!!note && <P>{note}</P>}
    </Page>
  );
}
