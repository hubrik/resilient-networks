// A drawn map of the area that works with no signal, with the person's places
// on it. The map is downloaded once (Places, then "Map"), ahead of time.
import Constants, { ExecutionEnvironment } from 'expo-constants';
import { router } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { useEffect, useMemo, useState } from 'react';
import { Platform, View, useColorScheme } from 'react-native';
import { Confirm, Page } from '../components/Page';
import { Button, Card, P, useOnline } from '../components/ui';
import { getGroups, getItems, useQuery } from '../db';
import { valid } from '../lib/core/geo.ts';
import { mapStyle, type MapManifest, type MapPack, type MapPlace } from '../lib/core/mapstyle.ts';
import { downloadMap, getMapPacks, listMaps, mapsConfigured, megabytes, removeMap } from '../lib/maps';
import { useRegion } from '../lib/region';

// The map library is native code, missing from Expo Go and the web.
type MapLib = typeof import('@maplibre/maplibre-react-native');
let lib: MapLib | null | undefined;
function load(): MapLib | null {
  if (lib !== undefined) return lib;
  lib = null;
  if (Platform.OS === 'web' || Constants.executionEnvironment === ExecutionEnvironment.StoreClient) return lib;
  try {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    lib = require('@maplibre/maplibre-react-native') as MapLib;
  } catch {
    lib = null;
  }
  return lib;
}

async function allPlaces(db: Parameters<typeof getItems>[0]): Promise<MapPlace[]> {
  const groups = (await getGroups(db)).filter((g) => g.state === 'active');
  const items = (await Promise.all(['', ...groups.map((g) => g.id)].map((id) => getItems(db, id, 'place')))).flat();
  return items.filter((i) => valid(i.data)).map((i) => ({ id: i.id, name: i.data.what, type: i.data.type ?? 'meet', lat: i.data.lat!, lon: i.data.lon! }));
}

export default function MapScreen() {
  const packs = useQuery(getMapPacks, []);
  const places = useQuery(allPlaces, []);
  const region = useRegion();
  const [pick, setPick] = useState<string | null>(null);
  const pack = packs.find((p) => p.id === pick) ?? packs.find((p) => p.id === region.id) ?? packs[0];
  const Lib = load();
  if (!Lib) return <Page title="Map"><P>The map needs the full app, not a preview build. Places still show how far and which way.</P></Page>;
  return (
    <Page title="Map" sub="Works with no signal">
      {pack ? <MapView Lib={Lib} pack={pack} places={places} /> : <P>No map on this phone yet. Download one while you have a connection, so it is there when you need it.</P>}
      {packs.length > 1 && packs.map((p) => <Button key={p.id} ghost label={`Show ${p.name}`} onPress={() => setPick(p.id)} />)}
      <Downloads packs={packs} />
      <Button label="Places list" ghost onPress={() => router.push('/places')} />
    </Page>
  );
}

function MapView({ Lib, pack, places }: { Lib: MapLib; pack: MapPack; places: MapPlace[] }) {
  const dark = useColorScheme() === 'dark';
  const style = useMemo(() => mapStyle(pack, places, dark), [pack, places, dark]);
  return (
    <View style={{ height: 460, borderRadius: 16, overflow: 'hidden' }} accessibilityLabel={`Map of ${pack.name}`}>
      <Lib.Map style={{ flex: 1 }} mapStyle={style as never} attribution logo={false} compass>
        <Lib.Camera initialViewState={{ bounds: pack.bbox }} minZoom={6} maxZoom={17} maxBounds={pack.bbox} />
        <Lib.UserLocation heading />
      </Lib.Map>
      <P mute size={12}>Map data © OpenStreetMap contributors. {pack.name}, {pack.date}.</P>
    </View>
  );
}

function Downloads({ packs }: { packs: MapPack[] }) {
  const db = useSQLiteContext();
  const online = useOnline();
  const [offer, setOffer] = useState<MapManifest | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [note, setNote] = useState('');
  useEffect(() => {
    if (online && mapsConfigured()) void listMaps().then(setOffer);
  }, [online]);
  return (
    <Card>
      {packs.map((p) => (
        <View key={p.id} style={{ gap: 6 }}>
          <P size={15}>{p.name}: on this phone ({megabytes(p.bytes)}, map from {p.date}).</P>
          <Confirm label="Remove from this phone" sure={`Remove the map of ${p.name}? You can download it again with a connection.`} onConfirm={() => removeMap(db, p.id)} />
        </View>
      ))}
      {!online && <P mute size={14}>Connect to the internet to download or update a map.</P>}
      {online && !offer && <P mute size={14}>{mapsConfigured() ? 'Looking for maps…' : 'Maps are not set up for this version of the app.'}</P>}
      {offer?.maps
        .filter((m) => packs.find((p) => p.id === m.id)?.file !== m.file)
        .map((m) => (
          <Button
            key={m.id}
            label={busy === m.id ? 'Downloading… keep the app open' : `${packs.some((p) => p.id === m.id) ? 'Update' : 'Download'} map of ${m.name} (${megabytes(m.bytes)})`}
            onPress={async () => {
              if (busy) return;
              setBusy(m.id);
              setNote('');
              const ok = await downloadMap(db, offer, m.id);
              setBusy(null);
              setNote(ok ? `The map of ${m.name} is on this phone.` : 'The download stopped. Try again on Wi-Fi.');
            }}
          />
        ))}
      {!!note && <P>{note}</P>}
      <P mute size={13}>Maps are large. Use Wi-Fi if you can.</P>
    </Card>
  );
}
