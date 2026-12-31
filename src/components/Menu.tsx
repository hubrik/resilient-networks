// The menu that slides out from the left. The bottom bar stays in view beside it, so Emergency is always one tap away.
import Ionicons from '@expo/vector-icons/Ionicons';
import { router, usePathname, type Href } from 'expo-router';
import { useEffect, useState, type ReactNode } from 'react';
import { AccessibilityInfo, Animated, BackHandler, PanResponder, Platform, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useBarHeight } from '../lib/bars';
import { setMenu, useMenu } from '../lib/menu';
import { HOMES, useGoHome, useWhere, type HomeHref } from '../lib/nav';
import { useTheme } from '../lib/theme';
import { Mark } from './Mark';

/** `part` marks the item for a part of the bottom bar when it opens a page inside that part. */
const ITEMS: { href: Href; part?: HomeHref; label: string; detail?: string; icon: keyof typeof Ionicons.glyphMap }[] = [
  { href: '/', label: 'Home', icon: 'home-outline' },
  { href: '/my-people', part: '/people', label: 'People', icon: 'person-outline' },
  { href: '/groups', label: 'Groups', icon: 'people-outline' },
  { href: '/plans', label: 'Plans', icon: 'map-outline' },
  { href: '/places', label: 'Places', icon: 'location-outline' },
  { href: '/records', label: 'My records', icon: 'document-text-outline' },
  { href: '/practice', label: 'Practice', icon: 'flag-outline' },
  { href: '/recover', label: 'Recovery', detail: 'After an emergency', icon: 'construct-outline' },
  { href: '/settings', label: 'Settings', icon: 'settings-outline' },
];
const isHome = (href: Href): href is HomeHref => (HOMES as readonly Href[]).includes(href);

export function MenuButton() {
  const open = useMenu();
  return (
    <Pressable onPress={() => setMenu(true)} accessibilityRole="button" accessibilityLabel="Menu" accessibilityState={{ expanded: open }} style={({ pressed }) => [styles.button, { opacity: pressed ? 0.6 : 1 }]}>
      <Ionicons name="menu" size={30} color="#fff" />
    </Pressable>
  );
}

/** Goes around the pages, so that a screen reader leaves them alone while the menu is open. */
export function MenuFrame({ children }: { children: ReactNode }) {
  const open = useMenu();
  const path = usePathname();
  // Anything that opens a page, such as a notification, also puts the menu away.
  useEffect(() => setMenu(false), [path]);
  return (
    <View style={{ flex: 1 }}>
      <View style={{ flex: 1 }} accessibilityElementsHidden={open} importantForAccessibility={open ? 'no-hide-descendants' : 'auto'}>{children}</View>
      <Drawer open={open} />
    </View>
  );
}

function Drawer({ open }: { open: boolean }) {
  const t = useTheme();
  const { home } = useWhere();
  const goHome = useGoHome();
  const bar = useBarHeight();
  const [slide] = useState(() => new Animated.Value(0));
  // Stays drawn until it has slid away.
  const [drawn, setDrawn] = useState(false);
  const [still, setStill] = useState(false);
  const [swipe] = useState(() => PanResponder.create({
    onMoveShouldSetPanResponder: (_, g) => g.dx < -12 && Math.abs(g.dx) > Math.abs(g.dy) * 1.5,
    onPanResponderRelease: (_, g) => { if (g.dx < -40) setMenu(false); },
  }));
  if (open && !drawn) setDrawn(true);

  useEffect(() => {
    void AccessibilityInfo.isReduceMotionEnabled().then(setStill);
    const sub = AccessibilityInfo.addEventListener('reduceMotionChanged', setStill);
    return () => sub.remove();
  }, []);
  useEffect(() => {
    const move = Animated.timing(slide, { toValue: open ? 1 : 0, duration: still ? 0 : 200, useNativeDriver: Platform.OS !== 'web' });
    move.start(({ finished }) => { if (finished && !open) setDrawn(false); });
    return () => move.stop();
  }, [open, still, slide]);
  useEffect(() => {
    if (!open) return;
    const sub = BackHandler.addEventListener('hardwareBackPress', () => { setMenu(false); return true; });
    return () => sub.remove();
  }, [open]);

  if (!drawn) return null;
  const go = (href: Href) => {
    setMenu(false);
    if (isHome(href)) goHome(href);
    else router.push(href);
  };
  return (
    <View style={StyleSheet.absoluteFill} accessibilityViewIsModal onAccessibilityEscape={() => setMenu(false)} pointerEvents={open ? 'auto' : 'none'}>
      <Animated.View style={[StyleSheet.absoluteFill, { backgroundColor: '#000000', opacity: slide.interpolate({ inputRange: [0, 1], outputRange: [0, 0.5] }) }]}>
        <Pressable style={{ flex: 1 }} onPress={() => setMenu(false)} accessibilityRole="button" accessibilityLabel="Close menu" />
      </Animated.View>
      <Animated.View {...swipe.panHandlers} style={[styles.panel, { backgroundColor: t.card, transform: [{ translateX: slide.interpolate({ inputRange: [0, 1], outputRange: [-WIDTH, 0] }) }] }]}>
        <SafeAreaView edges={['top', 'left']} style={{ backgroundColor: t.lake }}>
          <View style={styles.brand}>
            <Mark size={36} color="#fff" />
            <Text style={styles.brandText} maxFontSizeMultiplier={1.3}>Resilient Networks</Text>
          </View>
        </SafeAreaView>
        <ScrollView contentContainerStyle={{ padding: 10, paddingBottom: 44 + bar, gap: 2 }}>
          {ITEMS.map(({ href, part = href, label, detail, icon }) => {
            const on = part === home;
            return (
              <Pressable
                key={label}
                onPress={() => go(href)}
                accessibilityRole="button"
                accessibilityLabel={detail ? `${label}. ${detail}` : label}
                accessibilityState={{ selected: on }}
                style={({ pressed }) => [styles.row, { backgroundColor: on ? t.bg : 'transparent', opacity: pressed ? 0.6 : 1 }]}
              >
                <Ionicons name={icon} size={24} color={on ? t.fireText : t.lakeText} />
                <View style={{ flex: 1 }}>
                  <Text style={{ fontSize: 17, fontWeight: '700', color: on ? t.fireText : t.ink }}>{label}</Text>
                  {!!detail && <Text style={{ fontSize: 13, color: t.mute }}>{detail}</Text>}
                </View>
              </Pressable>
            );
          })}
        </ScrollView>
      </Animated.View>
    </View>
  );
}

const WIDTH = 300;
const styles = StyleSheet.create({
  button: { width: 44, height: 44, marginLeft: -10, alignItems: 'center', justifyContent: 'center' },
  panel: { position: 'absolute', top: 0, bottom: 0, left: 0, width: WIDTH, maxWidth: '85%' },
  brand: { flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 60, paddingHorizontal: 16 },
  brandText: { flex: 1, color: '#fff', fontSize: 16, fontWeight: '700' },
  row: { flexDirection: 'row', alignItems: 'center', gap: 16, minHeight: 54, paddingHorizontal: 14, paddingVertical: 8, borderRadius: 14 },
});
