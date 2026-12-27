// Places that matter in an emergency: meeting places, shelters, water, hazards.
// Works with no signal: GPS needs no connection, so each place shows how far
// it is and which way.
import { router, useLocalSearchParams } from 'expo-router';
import { Pressable, View } from 'react-native';
import { AreaMap, Credit, around, loadMap, usePack } from '../components/AreaMap';
import { Links, type LinkRow } from '../components/List';
import { Page } from '../components/Page';
import { away, typeIcon, typeName } from '../components/PlaceInfo';
import { Screen } from '../components/Screen';
import { Button, P } from '../components/ui';
import { getGroups, getPlaces, getSetting, useQuery, type Item } from '../db';
import { distance, valid, type Point } from '../lib/core/geo.ts';
import { hasAlerts } from '../lib/alerts';
import { useHere } from '../lib/here';
import { getSpots } from '../lib/spots';
import { useTheme } from '../lib/theme';
import { named } from '../lib/core/kind.ts';

const home: LinkRow = { href: '/new-place?type=home', icon: 'home-outline', title: 'Save your home', detail: 'So the app can say when an official alert covers it' };

export default function Places() {
  const { group: only } = useLocalSearchParams<{ group?: string }>();
  const groups = useQuery(getGroups, []);
  const g = groups.find((x) => x.id === only);
  // One group's places are a page of that group. All of them together have a place in the bottom bar.
  if (!only) return <Screen title="Places" action={{ icon: 'add', label: 'Add a place', href: '/new-place' }}><Body /></Screen>;
  const add = g?.role === 'organizer' ? { icon: 'add', label: 'Add a place', onPress: () => router.push(`/new-place?group=${only}`) } as const : undefined;
  return <Page title="Places" sub={named(g)} action={add}><Body only={only} canAdd={!!add} /></Page>;
}

function Body({ only, canAdd = true }: { only?: string; canAdd?: boolean }) {
  const t = useTheme();
  const { here, allowed, ask } = useHere();
  const items = useQuery((d): Promise<(Item & { group?: string; type?: string })[] | null> => getPlaces(d, only), null, only);
  const pack = usePack(useQuery((d) => getSetting<string | null>(d, 'mapShown', null), null));
  const noHome = useQuery(async (d) => (await hasAlerts(d)) && !(await getSpots(d)).some((s) => s.mine), false);
  const Lib = loadMap();
  if (!items) return null;
  const near = items.filter((i) => valid(i.data));
  if (here) near.sort((a, b) => distance(here, a.data as Point) - distance(here, b.data as Point));
  return (
    <>
      {Lib && pack && (
        <View style={{ gap: 4 }}>
          <Pressable onPress={() => router.push('/map')} accessibilityRole="button" accessibilityLabel="Open the map" style={{ height: 220, borderRadius: 16, overflow: 'hidden' }}>
            <View pointerEvents="none" style={{ flex: 1 }}><AreaMap key={near.map((i) => `${i.data.lat},${i.data.lon}`).sort().join()} Lib={Lib} pack={pack} still view={around(near.map((i) => i.data as Point))} /></View>
          </Pressable>
          <Credit pack={pack} />
        </View>
      )}
      {near.length > 0 ? (
        <Links
          rows={near.map((i) => {
            const far = away(here, i);
            return {
              key: i.id, href: `/place/${i.id}`, icon: typeIcon(i.data.type), title: i.data.what,
              detail: [`${typeName(i.data.type)}${far ? `, ${far}` : ''}`, only ? '' : i.group ? named({ name: i.group, type: i.type }) : 'Only on this phone'].filter(Boolean).join(' · '),
              tone: i.data.type === 'hazard' ? t.redText : undefined,
            };
          })}
        />
      ) : (
        <>
          <P mute>{canAdd ? 'Where would you meet if you could not go home? Start with that place.' : 'No places yet. Organizers add them for everyone.'}</P>
          {canAdd && <Button label="Add a place" color={t.fire} onPress={() => router.push(only ? `/new-place?group=${only}` : '/new-place')} />}
        </>
      )}
      {!only && near.length > 0 && noHome && <Links rows={[home]} />}
      {allowed === false && near.length > 0 && <Button label="Show how far each place is" ghost onPress={ask} />}
      {allowed && !here && near.length > 0 && <P mute size={14}>Finding where you are. Outside, this takes a few seconds.</P>}
      {Lib && !pack && <Links rows={[{ href: '/map', icon: 'map-outline', title: 'Get the map', detail: 'Download it now, so it works with no signal' }]} />}
      {near.length > 0 && <P mute size={14}>Works with no signal.</P>}
    </>
  );
}
