// The bar at the bottom. It lies over the pages, stays put while they open and close, and slides away while one is
// scrolled down. The Emergency button never leaves, so help is always one tap away.
import Ionicons from '@expo/vector-icons/Ionicons';
import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { Animated, Keyboard, Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { barsAway, setBarHeight, useBarHeight, useScreenReader } from '../lib/bars';
import { setMenu } from '../lib/menu';
import { useGoHome, useWhere, type HomeHref } from '../lib/nav';
import { useTheme } from '../lib/theme';

type IconName = keyof typeof Ionicons.glyphMap;
const TABS: { href: HomeHref | '/emergency'; label: string; icon: IconName; on: IconName }[] = [
  { href: '/', label: 'Home', icon: 'home-outline', on: 'home' },
  { href: '/people', label: 'People', icon: 'people-outline', on: 'people' },
  { href: '/emergency', label: 'Emergency', icon: 'warning', on: 'warning' },
  { href: '/places', label: 'Places', icon: 'location-outline', on: 'location' },
  { href: '/toolkit', label: 'Toolkit', icon: 'briefcase-outline', on: 'briefcase' },
];

/** On Android the bar would ride up on top of the keyboard and cover the field being typed in. */
function useTyping() {
  const [typing, setTyping] = useState(false);
  useEffect(() => {
    if (Platform.OS !== 'android') return;
    const subs = [Keyboard.addListener('keyboardDidShow', () => setTyping(true)), Keyboard.addListener('keyboardDidHide', () => setTyping(false))];
    return () => subs.forEach((s) => s.remove());
  }, []);
  return typing;
}

export function BottomBar() {
  const { home, covered } = useWhere();
  const typing = useTyping();
  // On an iPhone full-screen pages slide over the bar by themselves.
  if (!home || typing || (covered && Platform.OS !== 'ios')) return null;
  return <Bar home={home} />;
}

function Bar({ home }: { home: HomeHref }) {
  const t = useTheme();
  const goHome = useGoHome();
  const height = useBarHeight();
  // The bars do not slide for a screen reader, so there the button sits among the tabs, in the order they are read.
  const inside = useScreenReader();
  useEffect(() => () => setBarHeight(0), []);
  return (
    <View style={styles.bar} pointerEvents="box-none">
      <Animated.View
        onLayout={(e) => setBarHeight(e.nativeEvent.layout.height)}
        style={{ transform: [{ translateY: barsAway.interpolate({ inputRange: [0, 1], outputRange: [0, height] }) }] }}
      >
        <SafeAreaView edges={['bottom']} style={{ backgroundColor: t.card }}>
          <View style={[styles.tabs, { backgroundColor: t.card, borderTopColor: t.line }]}>
            {TABS.map(({ href, label, icon, on: onIcon }) => {
              if (href === '/emergency') return <View key={href} style={styles.tab}>{inside && <Sos />}<SosLabel /></View>;
              const on = home === href;
              return (
                <Pressable
                  key={href}
                  onPress={() => { setMenu(false); goHome(href); }}
                  accessibilityRole="tab"
                  accessibilityLabel={label}
                  accessibilityState={{ selected: on }}
                  style={styles.tab}
                >
                  <Ionicons name={on ? onIcon : icon} size={24} color={on ? t.fireText : t.mute} />
                  <Text numberOfLines={1} maxFontSizeMultiplier={1.3} style={[styles.tabText, { color: on ? t.fireText : t.mute }]}>{label}</Text>
                </Pressable>
              );
            })}
          </View>
        </SafeAreaView>
      </Animated.View>
      {!inside && (
        // Its own layer, laid out like the bar. Inside the bar, Android could miss taps on it once the bar has moved.
        <SafeAreaView edges={['bottom']} style={styles.bar} pointerEvents="box-none">
          <View style={[styles.tabs, { borderTopColor: 'transparent' }]} pointerEvents="box-none">
            <View style={styles.tab} pointerEvents="box-none">
              <Sos />
              <View style={{ opacity: 0 }} pointerEvents="none" accessibilityElementsHidden importantForAccessibility="no-hide-descendants"><SosLabel /></View>
            </View>
          </View>
        </SafeAreaView>
      )}
    </View>
  );
}

function Sos() {
  const t = useTheme();
  return (
    <Pressable
      onPress={() => { setMenu(false); router.push('/emergency'); }}
      accessibilityRole="button"
      accessibilityLabel="Emergency. Tap for help now"
      style={({ pressed }) => [styles.sos, { backgroundColor: t.red, borderColor: t.card, transform: [{ scale: pressed ? 0.94 : 1 }] }]}
    >
      <Ionicons name="warning" size={30} color="#fff" />
    </Pressable>
  );
}

function SosLabel() {
  const t = useTheme();
  return <Text numberOfLines={1} maxFontSizeMultiplier={1.3} style={[styles.tabText, { color: t.redText }]}>Emergency</Text>;
}

const styles = StyleSheet.create({
  bar: { position: 'absolute', left: 0, right: 0, bottom: 0 },
  tabs: { flexDirection: 'row', alignItems: 'flex-end', borderTopWidth: 1, paddingHorizontal: 4, paddingTop: 6, paddingBottom: 4 },
  tab: { flex: 1, minHeight: 52, alignItems: 'center', justifyContent: 'flex-end', gap: 2 },
  tabText: { fontSize: 11, fontWeight: '600' },
  sos: {
    width: 62, height: 62, borderRadius: 31, marginTop: -30, alignItems: 'center', justifyContent: 'center',
    borderWidth: 4, shadowColor: '#d62828', shadowOpacity: 0.35, shadowRadius: 8, shadowOffset: { width: 0, height: 4 }, elevation: 6,
  },
});
