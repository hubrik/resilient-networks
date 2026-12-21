import Ionicons from '@expo/vector-icons/Ionicons';
import { router, usePathname } from 'expo-router';
import { useNetworkState } from 'expo-network';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Linking, Pressable, ScrollView, StyleSheet, Text, TextInput, View, type TextInputProps, type ViewStyle } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import type { Help, Link } from '../content/steps';
import { useTheme } from '../lib/theme';
import { Logo } from './Logo';

export function useOnline() {
  const s = useNetworkState();
  return !!(s.isConnected && s.isInternetReachable !== false);
}

export function Header({ title }: { title?: string }) {
  const t = useTheme();
  const online = useOnline();
  return (
    <View style={[styles.header, { backgroundColor: t.lake }]}>
      {title ? (
        <Text maxFontSizeMultiplier={1.5} style={styles.headerTitle}>{title}</Text>
      ) : (
        <View style={styles.brand} accessible accessibilityRole="header" accessibilityLabel="Resilient Networks">
          <Logo size={48} />
          <Text style={styles.brandText} numberOfLines={1} maxFontSizeMultiplier={1.3}>Resilient Networks</Text>
        </View>
      )}
      <View style={styles.pill} accessible accessibilityLabel={online ? 'Online' : 'Offline, everything still works'}>
        <View style={[styles.dot, { backgroundColor: online ? '#4ade80' : '#fbbf24' }]} />
        <Text style={styles.pillText} maxFontSizeMultiplier={1.3}>{online ? 'Online' : 'Offline'}</Text>
      </View>
    </View>
  );
}

type IconName = keyof typeof Ionicons.glyphMap;
const TABS: { href: '/' | '/people' | '/emergency' | '/recover' | '/ask'; label: string; icon: IconName; on: IconName }[] = [
  { href: '/', label: 'Prepare', icon: 'shield-checkmark-outline', on: 'shield-checkmark' },
  { href: '/people', label: 'People', icon: 'people-outline', on: 'people' },
  { href: '/emergency', label: 'Emergency', icon: 'warning', on: 'warning' },
  { href: '/recover', label: 'Recover', icon: 'construct-outline', on: 'construct' },
  { href: '/ask', label: 'Ask', icon: 'chatbubble-ellipses-outline', on: 'chatbubble-ellipses' },
];

export function BottomBar() {
  const t = useTheme();
  const path = usePathname();
  return (
    <View style={[styles.tabs, { backgroundColor: t.card, borderTopColor: t.line }]}>
      {TABS.map((tab) => {
        if (tab.href === '/emergency') {
          return (
            <View key={tab.href} style={styles.tab}>
              <Pressable
                onPress={() => router.push('/emergency')}
                accessibilityRole="button"
                accessibilityLabel="Emergency. Tap for help now"
                style={({ pressed }) => [styles.sos, { backgroundColor: t.red, borderColor: t.card, transform: [{ scale: pressed ? 0.94 : 1 }] }]}
              >
                <Ionicons name="warning" size={30} color="#fff" />
              </Pressable>
              <Text numberOfLines={1} maxFontSizeMultiplier={1.3} style={[styles.tabText, { color: t.redText }]}>Emergency</Text>
            </View>
          );
        }
        const on = path === tab.href;
        return (
          <Pressable
            key={tab.href}
            onPress={() => router.replace(tab.href)}
            accessibilityRole="tab"
            accessibilityLabel={tab.label}
            accessibilityState={{ selected: on }}
            style={styles.tab}
          >
            <Ionicons name={on ? tab.on : tab.icon} size={24} color={on ? t.fireText : t.mute} />
            <Text numberOfLines={1} maxFontSizeMultiplier={1.3} style={[styles.tabText, { color: on ? t.fireText : t.mute }]}>{tab.label}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

/** Keeps fields and buttons above the keyboard, and lets a drag put it away. */
export const KEYBOARD = { keyboardShouldPersistTaps: 'handled', keyboardDismissMode: 'on-drag', automaticallyAdjustKeyboardInsets: true } as const;

export function Screen({ title, children }: { title?: string; children: ReactNode }) {
  const t = useTheme();
  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: t.lake }} edges={['top']}>
      <Header title={title} />
      <ScrollView style={{ flex: 1, backgroundColor: t.card }} contentContainerStyle={{ padding: 16, gap: 16, paddingBottom: 40 }} {...KEYBOARD}>
        {children}
      </ScrollView>
      <SafeAreaView edges={['bottom']} style={{ backgroundColor: t.card }}>
        <BottomBar />
      </SafeAreaView>
    </SafeAreaView>
  );
}

/** `max` limits how far a title grows with the phone's text size, where it must share a bar with a button. */
export function H({ children, size = 20, max }: { children: ReactNode; size?: number; max?: number }) {
  const t = useTheme();
  return <Text accessibilityRole="header" maxFontSizeMultiplier={max} style={{ fontSize: size, fontWeight: '800', color: t.ink }}>{children}</Text>;
}
export function P({ children, mute, size = 16 }: { children: ReactNode; mute?: boolean; size?: number }) {
  const t = useTheme();
  return <Text style={{ fontSize: size, lineHeight: size * 1.4, color: mute ? t.mute : t.ink }}>{children}</Text>;
}

export function Button({ label, onPress, color, ghost, style, max }: { max?: number; label: string; onPress: () => void; color?: string; ghost?: boolean; style?: ViewStyle }) {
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
      <Text maxFontSizeMultiplier={max} style={[styles.btnText, { color: ghost ? t.ink : '#fff' }]}>{label}</Text>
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

/** Opens a web page. Says so plainly when there is no connection. */
export function LinkButton({ link }: { link: Link }) {
  const t = useTheme();
  const online = useOnline();
  return (
    <View style={{ gap: 4 }}>
      <Pressable
        onPress={() => Linking.openURL(link.url).catch(() => {})}
        accessibilityRole="link"
        style={({ pressed }) => [styles.link, { borderColor: t.lakeText, opacity: pressed ? 0.7 : 1 }]}
      >
        <Ionicons name="open-outline" size={18} color={t.lakeText} />
        <Text style={{ color: t.lakeText, fontWeight: '700', fontSize: 16, flexShrink: 1 }}>{link.label}</Text>
      </Pressable>
      {!online && <P mute size={13}>This page needs internet. It will open when you are back online.</P>}
    </View>
  );
}

/** Puts an info button beside a task when it has a how-to note or a link. */
export function WithHelp({ help, label, children }: { help: Help; label: string; children: ReactNode }) {
  const t = useTheme();
  const [open, setOpen] = useState(false);
  if (!help.info && !help.link) return <>{children}</>;
  return (
    <View style={{ gap: 6 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
        <View style={{ flex: 1 }}>{children}</View>
        <Pressable
          onPress={() => setOpen(!open)}
          accessibilityRole="button"
          accessibilityLabel={`More information: ${label}`}
          accessibilityState={{ expanded: open }}
          hitSlop={6}
          style={{ width: 44, height: 44, alignItems: 'center', justifyContent: 'center' }}
        >
          <Ionicons name={open ? 'information-circle' : 'information-circle-outline'} size={28} color={t.lakeText} />
        </Pressable>
      </View>
      {open && (
        <View style={{ borderLeftWidth: 3, borderColor: t.lakeText, paddingLeft: 12, paddingVertical: 4, gap: 10, marginRight: 48 }}>
          {help.info && <P size={15}>{help.info}</P>}
          {help.link && <LinkButton link={help.link} />}
        </View>
      )}
    </View>
  );
}

/**
 * The phone's own text field keeps the text while someone types. Sending each
 * keystroke back to it (a "controlled" field) loses letters when typing fast.
 * It is set again only when the value changes from outside: a picked contact,
 * or a cleared form.
 */
export function Field({ value, defaultValue, onChangeText, ...props }: TextInputProps & { label: string }) {
  const t = useTheme();
  const typed = useRef(value);
  const [set, setSet] = useState({ text: value ?? defaultValue, n: 0 });
  useEffect(() => {
    if (value === undefined || value === typed.current) return;
    typed.current = value;
    setSet((s) => ({ text: value, n: s.n + 1 }));
  }, [value]);
  return (
    <View style={{ gap: 4 }}>
      <Text style={{ fontWeight: '700', color: t.ink }}>{props.label}</Text>
      <TextInput
        placeholderTextColor={t.mute}
        accessibilityLabel={props.label}
        key={set.n}
        defaultValue={set.text}
        onChangeText={(x) => {
          typed.current = x;
          onChangeText?.(x);
        }}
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
      style={[styles.chip, { borderColor: on ? t.lakeText : t.line, backgroundColor: on ? t.lake : t.bg }]}
    >
      <Text style={{ color: on ? '#fff' : t.ink }}>{label}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 16, paddingVertical: 6 },
  brand: { flexDirection: 'row', alignItems: 'center', gap: 8, flexShrink: 1 },
  brandText: { color: '#fff', opacity: 0.6, fontSize: 15, fontWeight: '600', flexShrink: 1 },
  headerTitle: { color: '#fff', fontSize: 20, fontWeight: '800' },
  pill: { flexDirection: 'row', alignItems: 'center', gap: 8, backgroundColor: '#ffffff22', borderRadius: 999, paddingHorizontal: 12, paddingVertical: 8 },
  dot: { width: 10, height: 10, borderRadius: 5 },
  pillText: { color: '#fff', fontSize: 14 },
  tabs: { flexDirection: 'row', alignItems: 'flex-end', borderTopWidth: 1, paddingHorizontal: 4, paddingTop: 6, paddingBottom: 4 },
  tab: { flex: 1, minHeight: 52, alignItems: 'center', justifyContent: 'flex-end', gap: 2 },
  tabText: { fontSize: 11, fontWeight: '600' },
  sos: {
    width: 62, height: 62, borderRadius: 31, marginTop: -30, alignItems: 'center', justifyContent: 'center',
    borderWidth: 4, borderColor: '#fff', shadowColor: '#d62828', shadowOpacity: 0.35, shadowRadius: 8, shadowOffset: { width: 0, height: 4 }, elevation: 6,
  },
  link: { flexDirection: 'row', alignItems: 'center', gap: 8, alignSelf: 'flex-start', borderWidth: 1.5, borderRadius: 12, paddingHorizontal: 14, minHeight: 44 },
  btn: { paddingVertical: 8, minHeight: 52, borderRadius: 14, paddingHorizontal: 16, alignItems: 'center', justifyContent: 'center' },
  btnText: { fontSize: 17, fontWeight: '700' },
  check: { flexDirection: 'row', gap: 12, alignItems: 'center', padding: 12, borderRadius: 14, minHeight: 52 },
  box: { width: 28, height: 28, borderRadius: 8, borderWidth: 2, alignItems: 'center', justifyContent: 'center' },
  chip: { borderWidth: 1, borderRadius: 999, paddingHorizontal: 14, paddingVertical: 10, minHeight: 44, justifyContent: 'center' },
});
