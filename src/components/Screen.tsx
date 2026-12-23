// The main screen of each part in the bottom bar: Home, People, Places and Toolkit.
import Ionicons from '@expo/vector-icons/Ionicons';
import { router, type Href } from 'expo-router';
import type { ReactNode } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useIsBottom } from '../lib/nav';
import { useTheme } from '../lib/theme';
import { Logo } from './Logo';
import { MenuButton } from './Menu';
import { Page } from './Page';
import { KEYBOARD, useOnline } from './ui';

/** One icon on the right of the title. `label` is read aloud. */
type Action = { icon: keyof typeof Ionicons.glyphMap; label: string; href: Href };

function Header({ title, action }: { title?: string; action?: Action }) {
  const t = useTheme();
  const online = useOnline();
  return (
    <View style={[styles.header, { backgroundColor: t.lake }]}>
      <MenuButton />
      {title ? (
        <Text accessibilityRole="header" maxFontSizeMultiplier={1.5} style={styles.title}>{title}</Text>
      ) : (
        <View style={styles.brand} accessible accessibilityRole="header" accessibilityLabel="Resilient Networks">
          <Logo size={48} />
          <Text style={styles.brandText} numberOfLines={2} maxFontSizeMultiplier={1.2}>Resilient Networks</Text>
        </View>
      )}
      <View style={styles.pill} accessible accessibilityLabel={online ? 'Online' : 'Offline, everything still works'}>
        <View style={[styles.dot, { backgroundColor: online ? '#4ade80' : '#fbbf24' }]} />
        <Text style={styles.pillText} maxFontSizeMultiplier={1.3}>{online ? 'Online' : 'Offline'}</Text>
      </View>
      {action && (
        <Pressable onPress={() => router.push(action.href)} accessibilityRole="button" accessibilityLabel={action.label} style={({ pressed }) => [styles.gear, { opacity: pressed ? 0.6 : 1 }]}>
          <Ionicons name={action.icon} size={26} color="#fff" />
        </Pressable>
      )}
    </View>
  );
}

/** Shows the app's name when there is no `title`. */
export function Screen({ title, action, children }: { title?: string; action?: Action; children: ReactNode }) {
  const t = useTheme();
  const bottom = useIsBottom();
  // Opened on top of something else, from Emergency or a notification: it needs a way back.
  if (!bottom) return <Page title={title ?? 'Home'} action={action && { ...action, onPress: () => router.push(action.href) }}>{children}</Page>;
  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: t.lake }} edges={['top']}>
      <Header title={title} action={action} />
      <ScrollView style={{ flex: 1, backgroundColor: t.card }} contentContainerStyle={{ padding: 16, gap: 16, paddingBottom: 40 }} {...KEYBOARD}>
        {children}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  header: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 16, paddingVertical: 6, minHeight: 60 },
  brand: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 8 },
  brandText: { color: '#fff', opacity: 0.6, fontSize: 14, lineHeight: 18, fontWeight: '600', flexShrink: 1 },
  title: { flex: 1, color: '#fff', fontSize: 22, fontWeight: '800' },
  pill: { flexDirection: 'row', alignItems: 'center', gap: 8, backgroundColor: '#ffffff22', borderRadius: 999, paddingHorizontal: 12, paddingVertical: 8 },
  dot: { width: 10, height: 10, borderRadius: 5 },
  pillText: { color: '#fff', fontSize: 14 },
  gear: { width: 44, height: 44, marginRight: -8, alignItems: 'center', justifyContent: 'center' },
});
