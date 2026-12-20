import { router, usePathname } from 'expo-router';
import { useNetworkState } from 'expo-network';
import type { ReactNode } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, TextInput, View, type TextInputProps, type ViewStyle } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useTheme } from '../lib/theme';

export function useOnline() {
  const s = useNetworkState();
  return !!(s.isConnected && s.isInternetReachable !== false);
}

export function Header({ title }: { title: string }) {
  const t = useTheme();
  const online = useOnline();
  return (
    <View style={[styles.header, { backgroundColor: t.lake }]}>
      <Text style={styles.headerTitle}>{title}</Text>
      <View style={styles.pill} accessibilityLabel={online ? 'Online' : 'Offline, everything still works'}>
        <View style={[styles.dot, { backgroundColor: online ? '#4ade80' : '#fbbf24' }]} />
        <Text style={styles.pillText}>{online ? 'Online' : 'Offline'}</Text>
      </View>
    </View>
  );
}

const TABS = [
  { href: '/', label: 'Prepare' },
  { href: '/people', label: 'My people' },
  { href: '/emergency', label: 'EMERGENCY' },
  { href: '/recover', label: 'Recover' },
  { href: '/ask', label: 'Ask' },
] as const;

export function BottomBar() {
  const t = useTheme();
  const path = usePathname();
  return (
    <View style={[styles.tabs, { backgroundColor: t.card, borderTopColor: t.line }]}>
      {TABS.map((tab) =>
        tab.href === '/emergency' ? (
          <Pressable
            key={tab.href}
            onPress={() => router.push('/emergency')}
            accessibilityRole="button"
            accessibilityLabel="Emergency. Tap for help now"
            style={({ pressed }) => [styles.sos, { backgroundColor: t.red, transform: [{ scale: pressed ? 0.96 : 1 }] }]}
          >
            <Text style={styles.sosText}>EMERGENCY</Text>
            <Text style={styles.sosSub}>Tap for help</Text>
          </Pressable>
        ) : (
          <Pressable
            key={tab.href}
            onPress={() => router.replace(tab.href)}
            accessibilityRole="tab"
            accessibilityState={{ selected: path === tab.href }}
            style={styles.tab}
          >
            <Text style={[styles.tabText, { color: path === tab.href ? t.fire : t.mute }]}>{tab.label}</Text>
          </Pressable>
        ),
      )}
    </View>
  );
}

export function Screen({ title = 'Resilient Networks', children }: { title?: string; children: ReactNode }) {
  const t = useTheme();
  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: t.lake }} edges={['top']}>
      <Header title={title} />
      <ScrollView style={{ flex: 1, backgroundColor: t.card }} contentContainerStyle={{ padding: 16, gap: 16, paddingBottom: 40 }} keyboardShouldPersistTaps="handled">
        {children}
      </ScrollView>
      <SafeAreaView edges={['bottom']} style={{ backgroundColor: t.card }}>
        <BottomBar />
      </SafeAreaView>
    </SafeAreaView>
  );
}

export function H({ children, size = 20 }: { children: ReactNode; size?: number }) {
  const t = useTheme();
  return <Text style={{ fontSize: size, fontWeight: '800', color: t.ink }}>{children}</Text>;
}
export function P({ children, mute, size = 16 }: { children: ReactNode; mute?: boolean; size?: number }) {
  const t = useTheme();
  return <Text style={{ fontSize: size, lineHeight: size * 1.4, color: mute ? t.mute : t.ink }}>{children}</Text>;
}

export function Button({ label, onPress, color, ghost, style }: { label: string; onPress: () => void; color?: string; ghost?: boolean; style?: ViewStyle }) {
  const t = useTheme();
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      style={({ pressed }) => [
        styles.btn,
        ghost ? { borderWidth: 1, borderColor: t.line } : { backgroundColor: color ?? t.lake },
        { transform: [{ scale: pressed ? 0.97 : 1 }] },
        style,
      ]}
    >
      <Text style={[styles.btnText, { color: ghost ? t.ink : '#fff' }]}>{label}</Text>
    </Pressable>
  );
}

export function Card({ children, style }: { children: ReactNode; style?: ViewStyle }) {
  const t = useTheme();
  return <View style={[{ backgroundColor: t.bg, borderRadius: 16, padding: 14, gap: 8 }, style]}>{children}</View>;
}

export function CheckRow({ label, checked, onToggle, big }: { label: string; checked: boolean; onToggle: () => void; big?: boolean }) {
  const t = useTheme();
  return (
    <Pressable
      onPress={onToggle}
      accessibilityRole="checkbox"
      accessibilityState={{ checked }}
      style={[styles.check, { backgroundColor: t.bg }]}
    >
      <View style={[styles.box, { borderColor: checked ? t.safe : t.mute, backgroundColor: checked ? t.safe : 'transparent' }]}>
        {checked && <Text style={{ color: '#fff', fontWeight: '800' }}>✓</Text>}
      </View>
      <Text style={{ flex: 1, fontSize: big ? 19 : 16, color: t.ink, opacity: checked ? 0.6 : 1, textDecorationLine: checked ? 'line-through' : 'none' }}>
        {label}
      </Text>
    </Pressable>
  );
}

export function Field(props: TextInputProps & { label: string }) {
  const t = useTheme();
  return (
    <View style={{ gap: 4 }}>
      <Text style={{ fontWeight: '700', color: t.ink }}>{props.label}</Text>
      <TextInput
        placeholderTextColor={t.mute}
        {...props}
        style={[{ fontSize: 16, padding: 12, borderRadius: 12, borderWidth: 1, borderColor: t.line, backgroundColor: t.bg, color: t.ink }, props.style]}
      />
    </View>
  );
}

export function Chip({ label, on, onPress }: { label: string; on: boolean; onPress: () => void }) {
  const t = useTheme();
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityState={{ selected: on }}
      style={[styles.chip, { borderColor: on ? t.lake : t.line, backgroundColor: on ? t.lake : t.bg }]}
    >
      <Text style={{ color: on ? '#fff' : t.ink }}>{label}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 16, paddingVertical: 12 },
  headerTitle: { color: '#fff', fontSize: 20, fontWeight: '800' },
  pill: { flexDirection: 'row', alignItems: 'center', gap: 8, backgroundColor: '#ffffff22', borderRadius: 999, paddingHorizontal: 12, paddingVertical: 8 },
  dot: { width: 10, height: 10, borderRadius: 5 },
  pillText: { color: '#fff', fontSize: 14 },
  tabs: { flexDirection: 'row', alignItems: 'flex-end', borderTopWidth: 1, paddingHorizontal: 4, paddingTop: 6, paddingBottom: 6 },
  tab: { flex: 1, minHeight: 52, alignItems: 'center', justifyContent: 'center' },
  tabText: { fontSize: 13, fontWeight: '700' },
  sos: { flex: 1.3, minHeight: 70, marginTop: -26, borderRadius: 22, alignItems: 'center', justifyContent: 'center', marginHorizontal: 2 },
  sosText: { color: '#fff', fontWeight: '800', fontSize: 14 },
  sosSub: { color: '#fff', fontSize: 11 },
  btn: { minHeight: 52, borderRadius: 14, paddingHorizontal: 16, alignItems: 'center', justifyContent: 'center' },
  btnText: { fontSize: 17, fontWeight: '700' },
  check: { flexDirection: 'row', gap: 12, alignItems: 'center', padding: 12, borderRadius: 14, minHeight: 52 },
  box: { width: 28, height: 28, borderRadius: 8, borderWidth: 2, alignItems: 'center', justifyContent: 'center' },
  chip: { borderWidth: 1, borderRadius: 999, paddingHorizontal: 14, paddingVertical: 10, minHeight: 44, justifyContent: 'center' },
});
