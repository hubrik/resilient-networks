// The look of the emergency screens: calm colours, one thing at a time, and a
// picture beside every choice. Steps to tick off stay plain. Red is kept for what is urgent.
import Ionicons from '@expo/vector-icons/Ionicons';
import { Stack } from 'expo-router';
import type { ReactNode } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import type { IconName } from '../content/tree';
import { AlwaysDark, useTheme } from '../lib/theme';

/** Wide enough to read, narrow enough that a tablet does not stretch the buttons. */
const WIDTH = 600;

/**
 * The frame. `saver` makes it black to save battery. `id` changes with each
 * step, so a new one always starts at the top. Practice keeps a blue bar, so
 * nobody takes it for the real thing. `footer` stays in reach while the rest scrolls.
 */
export function EmergencyScreen({ title, icon, id, saver, practice, onBack, onClose, right, footer, children }: {
  title: string; icon: IconName; id?: string; saver: boolean; practice?: boolean; onBack?: () => void; onClose: () => void; right?: ReactNode; footer?: ReactNode; children: ReactNode;
}) {
  const t = useTheme(saver);
  const page = saver ? t.emergencyBg : t.card;
  const ink = practice ? '#ffffff' : t.ink;
  return (
    <AlwaysDark value={saver}>
      <Stack.Screen options={{ statusBarStyle: practice || t.dark ? 'light' : 'dark' }} />
      <SafeAreaView style={{ flex: 1, backgroundColor: practice ? t.lake : page }} edges={['top', 'left', 'right']}>
        <View style={styles.bar}>
          {onBack && <BarButton icon="chevron-back" label="Back" onPress={onBack} color={ink} />}
          <View style={styles.name}>
            <Ionicons name={icon} size={20} color={practice ? ink : t.redText} />
            <Text accessibilityRole="header" numberOfLines={1} adjustsFontSizeToFit maxFontSizeMultiplier={1.3} style={{ flexShrink: 1, color: ink, fontSize: 18, fontWeight: '700' }}>{title}</Text>
          </View>
          {right}
          <BarButton icon="close" label="Close" onPress={onClose} color={ink} />
        </View>
        <ScrollView key={id} style={{ backgroundColor: page }} contentContainerStyle={styles.scroll}>
          <SafeAreaView edges={footer ? [] : ['bottom']} style={styles.column}>{children}</SafeAreaView>
        </ScrollView>
        {!!footer && (
          <SafeAreaView edges={['bottom']} style={[styles.footer, { backgroundColor: page, borderColor: t.line }]}>
            <View style={styles.footerColumn}>{footer}</View>
          </SafeAreaView>
        )}
      </SafeAreaView>
    </AlwaysDark>
  );
}

/** A round button in the bar. `label` is read aloud. `on` makes it a switch, filled in while it is on. */
export function BarButton({ icon, label, on, color, onPress }: { icon: IconName; label: string; on?: boolean; color: string; onPress: () => void }) {
  const t = useTheme();
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole={on === undefined ? 'button' : 'switch'}
      accessibilityState={on === undefined ? undefined : { checked: on }}
      accessibilityLabel={label}
      style={({ pressed }) => [styles.barButton, { backgroundColor: on ? color : `${color}14`, opacity: pressed ? 0.6 : 1 }]}
    >
      <Ionicons name={icon} size={22} color={!on ? color : color === '#ffffff' ? t.lake : t.card} />
    </Pressable>
  );
}

/** A picture in a soft circle. The words beside it say the same, so a screen reader skips it. */
export function Badge({ icon, size = 44, color, fill }: { icon: IconName; size?: number; color?: string; fill?: string }) {
  const t = useTheme();
  const c = color ?? t.lakeText;
  return (
    <View accessibilityElementsHidden importantForAccessibility="no-hide-descendants" style={{ width: size, height: size, borderRadius: size / 2, alignItems: 'center', justifyContent: 'center', backgroundColor: fill ?? `${c}1c` }}>
      <Ionicons name={icon} size={size * 0.52} color={c} />
    </View>
  );
}

/** The question, in the middle of the screen, with a calm word above it. `note` says how to tell. */
export function Ask({ icon, calm, text, note }: { icon: IconName; calm: string; text: string; note?: string }) {
  const t = useTheme();
  return (
    <View style={styles.ask}>
      <View style={[styles.ring, { backgroundColor: `${t.lakeText}0f` }]}><Badge icon={icon} size={88} /></View>
      <Text maxFontSizeMultiplier={1.3} style={[styles.calm, { color: t.safeText, textAlign: 'center' }]}>{calm}</Text>
      <Text accessibilityRole="header" maxFontSizeMultiplier={1.4} style={[styles.title, { color: t.ink, textAlign: 'center' }]}>{text}</Text>
      {!!note && <Text style={[styles.note, { color: t.ink, textAlign: 'center' }]}>{note}</Text>}
    </View>
  );
}

/** What to do now. Smaller than a question, so the first steps are on screen at once. */
export function Head({ icon, calm, text, note }: { icon: IconName; calm?: string; text: string; note?: string }) {
  const t = useTheme();
  return (
    <View style={{ gap: 10, paddingBottom: 4 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 14 }}>
        <Badge icon={icon} size={60} />
        <Text accessibilityRole="header" maxFontSizeMultiplier={1.4} style={[styles.title, { flex: 1, color: t.ink }]}>{text}</Text>
      </View>
      {!!calm && <Text maxFontSizeMultiplier={1.3} style={[styles.calm, { color: t.safeText }]}>{calm}</Text>}
      {!!note && <Text style={[styles.note, { color: t.ink }]}>{note}</Text>}
    </View>
  );
}

/** One large choice. The urgent one is red. */
export function Pick({ icon, label, urgent, onPress }: { icon: IconName; label: string; urgent?: boolean; onPress: () => void }) {
  const t = useTheme();
  const ink = urgent ? '#ffffff' : t.ink;
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={label}
      style={({ pressed }) => [styles.pick, { backgroundColor: urgent ? t.red : t.bg, borderColor: urgent ? t.red : t.line, transform: [{ scale: pressed ? 0.98 : 1 }] }]}
    >
      <Badge icon={icon} color={urgent ? '#ffffff' : undefined} fill={urgent ? '#ffffff2e' : undefined} />
      <Text maxFontSizeMultiplier={2} style={{ flex: 1, fontSize: 20, fontWeight: '700', color: ink }}>{label}</Text>
      <Ionicons name="chevron-forward" size={22} color={urgent ? '#ffffff' : t.mute} />
    </Pressable>
  );
}

/** Rows that belong together, with a thin line between them. */
export function Panel({ title, children }: { title?: string; children: ReactNode }) {
  const t = useTheme();
  return (
    <View style={{ gap: 8 }}>
      {!!title && <Text accessibilityRole="header" style={{ fontSize: 17, fontWeight: '700', color: t.ink }}>{title}</Text>}
      <View style={[styles.panel, { backgroundColor: t.bg, borderColor: t.line }]}>{children}</View>
    </View>
  );
}

/** A step to tick off. `go` opens what the step mentions. It is its own button, so opening it never ticks the step. */
export function Step({ label, checked, first, go, onToggle }: { label: string; checked: boolean; first?: boolean; go?: { label: string; web?: boolean; onPress: () => void }; onToggle: () => void }) {
  const t = useTheme();
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', borderTopWidth: first ? 0 : 1, borderColor: t.line }}>
      <Pressable
        onPress={onToggle}
        accessibilityRole="checkbox"
        accessibilityLabel={label}
        accessibilityState={{ checked }}
        style={({ pressed }) => [styles.row, { flex: 1, minHeight: 64, opacity: pressed ? 0.6 : 1 }]}
      >
        <View style={[styles.tick, { borderColor: checked ? t.safe : t.mute, backgroundColor: checked ? t.safe : 'transparent' }]}>
          {checked && <Ionicons name="checkmark" size={20} color="#ffffff" />}
        </View>
        <Text style={{ flex: 1, fontSize: 18, lineHeight: 24, fontWeight: '500', color: checked ? t.mute : t.ink }}>{label}</Text>
      </Pressable>
      {go && (
        <Pressable
          onPress={go.onPress}
          accessibilityRole={go.web ? 'link' : 'button'}
          accessibilityLabel={`${go.label}. ${label}`}
          style={({ pressed }) => [styles.go, { borderColor: t.lakeText, backgroundColor: t.card, opacity: pressed ? 0.6 : 1 }]}
        >
          <Text maxFontSizeMultiplier={1.3} style={{ fontSize: 15, fontWeight: '700', color: t.lakeText }}>{go.label}</Text>
        </Pressable>
      )}
    </View>
  );
}

/** One fact from the household plan. */
export function Fact({ icon, label, value, first, big }: { icon: IconName; label: string; value: unknown; first?: boolean; big?: boolean }) {
  const t = useTheme();
  return (
    <View accessible accessibilityLabel={`${label}: ${value ? String(value) : 'Not set yet'}`} style={[styles.row, { borderTopWidth: first ? 0 : 1, borderColor: t.line }]}>
      <Badge icon={icon} size={big ? 44 : 36} />
      <View style={{ flex: 1 }}>
        <Text style={{ color: t.mute, fontSize: 14 }}>{label}</Text>
        <Text style={{ color: value ? t.ink : t.mute, fontSize: big ? 22 : 17, fontWeight: '700' }}>{value ? String(value) : 'Not set yet'}</Text>
      </View>
    </View>
  );
}

/** Someone I care about, and the last word from them. */
export function Someone({ name, status, detail, first }: { name: string; status: 'safe' | 'help' | 'unknown'; detail: string; first?: boolean }) {
  const t = useTheme();
  const tone = { safe: t.safeText, help: t.redText, unknown: t.mute }[status];
  return (
    <View accessible accessibilityLabel={`${name}: ${detail}`} style={[styles.row, { borderTopWidth: first ? 0 : 1, borderColor: t.line }]}>
      <Badge icon={({ safe: 'checkmark', help: 'alert', unknown: 'person' } as const)[status]} size={36} color={tone} />
      <View style={{ flex: 1 }}>
        <Text style={{ color: t.ink, fontSize: 17, fontWeight: '700' }}>{name}</Text>
        <Text style={{ color: tone, fontSize: 15, fontWeight: '600' }}>{detail}</Text>
      </View>
    </View>
  );
}

/** A quiet line about the connection or location. */
export function Status({ icon, children }: { icon: IconName; children: ReactNode }) {
  const t = useTheme();
  return (
    <View style={{ flexDirection: 'row', gap: 10 }}>
      <Ionicons name={icon} size={18} color={t.mute} style={{ marginTop: 1 }} />
      <Text style={{ flex: 1, fontSize: 14, lineHeight: 20, color: t.mute }}>{children}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  bar: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 16, paddingVertical: 8, minHeight: 60 },
  name: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 8 },
  barButton: { width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center' },
  scroll: { flexGrow: 1, alignItems: 'center', paddingHorizontal: 16, paddingTop: 12, paddingBottom: 16 },
  column: { flexGrow: 1, width: '100%', maxWidth: WIDTH, gap: 14 },
  footer: { alignItems: 'center', borderTopWidth: 1, paddingHorizontal: 16 },
  footerColumn: { width: '100%', maxWidth: WIDTH, gap: 10, paddingVertical: 10 },
  ask: { flexGrow: 1, alignItems: 'center', justifyContent: 'center', gap: 14, paddingVertical: 12, paddingHorizontal: 8 },
  ring: { width: 124, height: 124, borderRadius: 62, alignItems: 'center', justifyContent: 'center' },
  calm: { fontSize: 16, lineHeight: 22, fontWeight: '600' },
  note: { fontSize: 17, lineHeight: 24 },
  title: { fontSize: 28, lineHeight: 34, fontWeight: '700', letterSpacing: -0.4 },
  pick: { flexDirection: 'row', alignItems: 'center', gap: 14, minHeight: 76, borderRadius: 20, borderWidth: 1, paddingHorizontal: 16, paddingVertical: 14 },
  panel: { borderRadius: 20, borderWidth: 1, overflow: 'hidden' },
  row: { flexDirection: 'row', alignItems: 'center', gap: 14, paddingHorizontal: 14, paddingVertical: 12 },
  go: { minHeight: 44, justifyContent: 'center', borderWidth: 1.5, borderRadius: 22, paddingHorizontal: 14, marginRight: 14, marginVertical: 10 },
  tick: { width: 30, height: 30, borderRadius: 15, borderWidth: 2, alignItems: 'center', justifyContent: 'center' },
});
