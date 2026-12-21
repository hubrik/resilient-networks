// Choose which region's guidance to use. Shown on first launch, and any time
// from the Prepare screen. Works offline with the regions already on the phone.
import Ionicons from '@expo/vector-icons/Ionicons';
import { router, useLocalSearchParams } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { useEffect, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, Switch, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Button, Card, H, P, useOnline } from '../components/ui';
import type { RegionInfo } from '../content/regions';
import { chooseRegion, downloadRegion, listRegions, locateRegion, setFollowLocation, useRegion } from '../lib/region';
import { useTheme } from '../lib/theme';

type Row = RegionInfo & { saved: boolean };

export default function RegionScreen() {
  const { welcome } = useLocalSearchParams<{ welcome?: string }>();
  const db = useSQLiteContext();
  const t = useTheme();
  const online = useOnline();
  const region = useRegion();
  const [rows, setRows] = useState<Row[]>([]);
  const [busy, setBusy] = useState<string | null>(null);
  const [note, setNote] = useState('');

  useEffect(() => {
    listRegions(db).then(setRows).catch(() => {});
  }, [db, online, region.packs]);

  const close = () => (welcome ? router.replace('/welcome?step=home') : router.back());

  const pick = async (r: Row) => {
    setBusy(r.id);
    if (!r.saved && !(await downloadRegion(db, r.id))) {
      setBusy(null);
      setNote(`${r.name} is not on this phone yet. Connect to the internet to download it.`);
      return;
    }
    await setFollowLocation(db, false);
    await chooseRegion(db, r.id);
    setBusy(null);
    close();
  };

  const save = async (r: Row) => {
    setBusy(r.id);
    const ok = await downloadRegion(db, r.id);
    setBusy(null);
    setNote(ok ? `${r.name} is saved on this phone.` : `Could not download ${r.name}. Try again when you are online.`);
  };

  const useLocation = async () => {
    setBusy('here');
    const here = await locateRegion(db, true);
    setBusy(null);
    if (!here) return setNote('Could not find your location. Choose your region from the list.');
    await pick(here);
  };

  const follow = async (on: boolean) => {
    await setFollowLocation(db, on);
    if (on && !region.home && region.id) await chooseRegion(db, region.id);
  };

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: t.card }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', padding: 12, borderBottomWidth: 1, borderColor: t.line }}>
        <View style={{ flex: 1 }}><H size={18}>{welcome ? 'Welcome' : 'Your region'}</H></View>
        {!welcome && <Button label="Close" ghost onPress={close} />}
      </View>
      <ScrollView contentContainerStyle={{ padding: 16, gap: 14, paddingBottom: 40 }}>
        <H size={24}>Where are you?</H>
        <P>Alerts, sign-up pages and local advice differ from place to place. Pick your region and the app loads the right guidance and keeps it on your phone.</P>

        <Button label={busy === 'here' ? 'Finding you…' : 'Use my location'} color={t.fire} onPress={useLocation} />
        <P mute size={14}>Your location is only used on this phone to pick from the list. It is not sent anywhere.</P>

        {!!note && <Card><P>{note}</P></Card>}

        {rows.map((r) => {
          const current = r.id === region.id;
          return (
            <Pressable key={r.id} onPress={() => pick(r)} accessibilityRole="button" accessibilityState={{ selected: current }}>
              <Card style={{ flexDirection: 'row', alignItems: 'center', gap: 12, borderWidth: 2, borderColor: current ? t.lake : 'transparent' }}>
                <View style={{ flex: 1, gap: 2 }}>
                  <Text style={{ fontWeight: '700', fontSize: 17, color: t.ink }}>{r.name}</Text>
                  <P mute size={14}>{r.blurb}</P>
                  <P mute size={13}>{r.saved ? 'On this phone, works offline' : online ? 'Tap to download' : 'Needs internet to download'}</P>
                </View>
                {busy === r.id ? (
                  <ActivityIndicator color={t.lake} />
                ) : current ? (
                  <Ionicons name="checkmark-circle" size={28} color={t.lakeText} />
                ) : !r.saved && online ? (
                  <Pressable onPress={() => save(r)} accessibilityRole="button" accessibilityLabel={`Save ${r.name} for offline use`} hitSlop={8} style={{ width: 44, height: 44, alignItems: 'center', justifyContent: 'center' }}>
                    <Ionicons name="cloud-download-outline" size={26} color={t.lakeText} />
                  </Pressable>
                ) : null}
              </Card>
            </Pressable>
          );
        })}

        {!welcome && (
          <Card style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
            <View style={{ flex: 1, gap: 2 }}>
              <Text style={{ fontWeight: '700', fontSize: 16, color: t.ink }}>Follow my location</Text>
              <P mute size={14}>When you travel, switch to the guidance for where you are. Your answers stay with you.</P>
            </View>
            <Switch value={region.auto} onValueChange={follow} />
          </Card>
        )}
        <P mute size={14}>Travelling soon? Download another region now so it works without a connection.</P>
      </ScrollView>
    </SafeAreaView>
  );
}
