// A drawn map of the area that works with no signal, as big as the screen allows.
import { router } from 'expo-router';
import { View } from 'react-native';
import { AreaMap, Credit, loadMap, usePack } from '../components/AreaMap';
import { MapFiles } from '../components/MapFiles';
import { Page } from '../components/Page';
import { P } from '../components/ui';
import { getSetting, useQuery } from '../db';

export default function MapScreen() {
  const pack = usePack(useQuery((d) => getSetting<string | null>(d, 'mapShown', null), null));
  const Lib = loadMap();
  if (!Lib) return <Page title="Map"><P>The map needs the full app, not a preview build. Places still show how far and which way.</P></Page>;
  if (!pack) {
    return (
      <Page title="Map" sub="Works with no signal">
        <P>No map on this phone yet. Download one while you have a connection, so it is there when you need it.</P>
        <MapFiles />
      </Page>
    );
  }
  return (
    <Page title="Map" sub="Works with no signal" fixed action={{ icon: 'download-outline', label: 'Maps on this phone', onPress: () => router.push('/map-files') }}>
      <View style={{ flex: 1 }}><AreaMap key={pack.id} Lib={Lib} pack={pack} /></View>
      <View style={{ paddingHorizontal: 16, paddingTop: 6, paddingBottom: 34 }}><Credit pack={pack} /></View>
    </Page>
  );
}
