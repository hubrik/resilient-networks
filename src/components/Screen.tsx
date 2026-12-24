// The main screen of each part in the bottom bar: Home, People, Places and Toolkit.
import Ionicons from '@expo/vector-icons/Ionicons';
import { router, type Href } from 'expo-router';
import type { ReactNode } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useIsBottom } from '../lib/nav';
import { useTheme } from '../lib/theme';
import { Mark, useMark } from './Mark';
import { MenuButton } from './Menu';
import { Page } from './Page';
import { KEYBOARD, useOnline } from './ui';

/** One icon on the right of the title. `label` is read aloud. */
type Action = { icon: keyof typeof Ionicons.glyphMap; label: string; href: Href };

function Header({ title, action, logo }: { title: string; action?: Action; logo?: boolean }) {
  const t = useTheme();
  const online = useOnline();
  const { width, fontScale } = useWindowDimensions();
  // The logo sits in the exact middle. Where the word would run into it, a small icon or dot stands alone.
  const word = !logo || width >= 350 + 90 * (Math.min(fontScale, 1.3) - 1);
  return (
    <View style={[styles.header, { backgroundColor: t.lake }]}>
      {logo && <HeaderLogo title={title} />}
      <MenuButton />
      {logo ? <View style={{ flex: 1 }} pointerEvents="none" /> : <Text accessibilityRole="header" maxFontSizeMultiplier={1.5} style={styles.title}>{title}</Text>}
      <View style={styles.pill} accessible accessibilityLabel={online ? 'Online' : 'Offline, everything still works'}>
        {word || online ? <View style={[styles.dot, { backgroundColor: online ? '#4ade80' : '#fbbf24' }]} /> : <Ionicons name="cloud-offline" size={16} color="#fbbf24" />}
        {word && <Text style={styles.pillText} maxFontSizeMultiplier={1.3}>{online ? 'Online' : 'Offline'}</Text>}
      </View>
      {action && (
        <Pressable onPress={() => router.push(action.href)} accessibilityRole="button" accessibilityLabel={action.label} style={({ pressed }) => [styles.gear, { opacity: pressed ? 0.6 : 1 }]}>
          <Ionicons name={action.icon} size={26} color="#fff" />
        </Pressable>
      )}
    </View>
  );
}

/** The logo in place of the title. A tap plays its small bounce. A screen reader hears the title. */
function HeaderLogo({ title }: { title: string }) {
  const { parts, play } = useMark('bounce');
  return (
    <View style={styles.logo} pointerEvents="box-none">
      <Pressable onPress={() => play()} accessibilityRole="header" accessibilityLabel={title} style={styles.logoTap}>
        <Mark size={32} color="#fff" parts={parts} />
      </Pressable>
    </View>
  );
}

/** `logo` shows the logo in the middle of the bar instead of the title. */
export function Screen({ title, action, logo, children }: { title: string; action?: Action; logo?: boolean; children: ReactNode }) {
  const t = useTheme();
  const bottom = useIsBottom();
  // Opened on top of something else, from Emergency or a notification: it needs a way back.
  if (!bottom) return <Page title={title} action={action && { ...action, onPress: () => router.push(action.href) }}>{children}</Page>;
  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: t.lake }} edges={['top']}>
      <Header title={title} action={action} logo={logo} />
      <ScrollView style={{ flex: 1, backgroundColor: t.card }} contentContainerStyle={{ padding: 16, gap: 16, paddingBottom: 40 }} {...KEYBOARD}>
        {children}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  header: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 16, paddingVertical: 6, minHeight: 60 },
  title: { flex: 1, color: '#fff', fontSize: 22, fontWeight: '800' },
  logo: { ...StyleSheet.absoluteFill, alignItems: 'center', justifyContent: 'center' },
  logoTap: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  pill: { flexDirection: 'row', alignItems: 'center', gap: 8, backgroundColor: '#ffffff22', borderRadius: 999, paddingHorizontal: 12, paddingVertical: 8 },
  dot: { width: 10, height: 10, borderRadius: 5 },
  pillText: { color: '#fff', fontSize: 14 },
  gear: { width: 44, height: 44, marginRight: -8, alignItems: 'center', justifyContent: 'center' },
});
