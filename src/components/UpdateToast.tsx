// A small notice above the bottom bar when a new version of the app is out. It shows only on the four main
// screens, never over Emergency or a page someone is filling in, and never while an evacuation covers them.
import Ionicons from '@expo/vector-icons/Ionicons';
import { usePathname } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { useEffect, useState } from 'react';
import { AccessibilityInfo, Animated, Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import { getSetting, useQuery } from '../db';
import { useAlerts } from '../lib/alerts';
import { barsAway, useBarHeight } from '../lib/bars';
import { isEvacuation, touches } from '../lib/core/alerts.ts';
import type { Release } from '../lib/core/update.ts';
import { useMenu } from '../lib/menu';
import { HOMES, useWhere } from '../lib/nav';
import { useTheme } from '../lib/theme';
import { openUpdate, putOffUpdate, useUpdate } from '../lib/update';
import { Button, Card, H, P } from './ui';

const TITLE = 'A new version is ready';
const FAILED = 'The store did not open. Open TestFlight or your app store, and look for Resilient Networks.';

export function UpdateToast() {
  const update = useUpdate();
  const { home, covered } = useWhere();
  const path = usePathname();
  const menu = useMenu();
  const danger = useAlerts().alerts.some((a) => touches(a) && isEvacuation(a));
  const recovering = useQuery((d) => getSetting(d, 'recovering', false), false);
  if (!update || update.putOff || !home || covered || menu || danger || recovering || !(HOMES as readonly string[]).includes(path)) return null;
  return <Toast release={update.release} />;
}

function Toast({ release }: { release: Release }) {
  const t = useTheme();
  const db = useSQLiteContext();
  const bar = useBarHeight();
  const [failed, setFailed] = useState(false);
  // Android reads it out by itself, from the live region below.
  useEffect(() => {
    if (Platform.OS === 'ios') AccessibilityInfo.announceForAccessibility(TITLE);
  }, []);
  return (
    <Animated.View pointerEvents="box-none" style={[styles.place, { bottom: bar + 34, transform: [{ translateY: barsAway.interpolate({ inputRange: [0, 1], outputRange: [0, bar] }) }] }]}>
      <View accessibilityLiveRegion="polite" style={[styles.toast, { backgroundColor: t.lake, borderColor: t.dark ? t.line : t.lake }]}>
        <View style={{ flex: 1, minWidth: 150, gap: 2, paddingVertical: 4 }}>
          <Text style={{ color: '#fff', fontSize: 16, fontWeight: '800' }}>{TITLE}</Text>
          {!!(failed || release.note) && <Text style={{ color: '#fff', fontSize: 14, lineHeight: 19 }}>{failed ? FAILED : release.note}</Text>}
        </View>
        <View style={{ flexDirection: 'row', alignItems: 'center', marginLeft: 'auto' }}>
          <Button label="Update" color={t.fire} onPress={() => void openUpdate(release).then((ok) => setFailed(!ok))} />
          <Pressable onPress={() => void putOffUpdate(db, release)} accessibilityRole="button" accessibilityLabel="Not now. It comes back in two weeks" style={({ pressed }) => [styles.close, { opacity: pressed ? 0.6 : 1 }]}>
            <Ionicons name="close" size={24} color="#fff" />
          </Pressable>
        </View>
      </View>
    </Animated.View>
  );
}

/** In Settings, where it stays after "Not now". */
export function UpdateCard() {
  const update = useUpdate();
  const t = useTheme();
  const [failed, setFailed] = useState(false);
  if (!update) return null;
  const { release } = update;
  return (
    <Card>
      <H size={18}>{TITLE}</H>
      {!!release.note && <P mute size={14}>{release.note}</P>}
      <Button label="Update" color={t.fire} onPress={() => void openUpdate(release).then((ok) => setFailed(!ok))} />
      {failed && <P size={14}>{FAILED}</P>}
    </Card>
  );
}

const styles = StyleSheet.create({
  // `bottom` keeps it clear of the Emergency button, which stands out above the bar.
  place: { position: 'absolute', left: 0, right: 0, paddingHorizontal: 12, alignItems: 'center' },
  toast: {
    width: '100%', maxWidth: 560, flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 8, borderRadius: 18, borderWidth: 1, paddingLeft: 16, paddingRight: 4, paddingVertical: 8,
    shadowColor: '#000', shadowOpacity: 0.25, shadowRadius: 12, shadowOffset: { width: 0, height: 4 }, elevation: 8,
  },
  close: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
});
