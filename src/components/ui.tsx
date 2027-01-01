import Ionicons from '@expo/vector-icons/Ionicons';
import { useNetworkState } from 'expo-network';
import { useEffect, useRef, useState, type ComponentRef, type ReactNode } from 'react';
import { ActivityIndicator, Linking, Pressable, StyleSheet, Text, TextInput, View, type TextInputProps, type ViewStyle } from 'react-native';
import type { Help, Link } from '../content/steps';
import { useTheme } from '../lib/theme';

export function useOnline() {
  const s = useNetworkState();
  return !!(s.isConnected && s.isInternetReachable !== false);
}

/** Keeps fields and buttons above the keyboard, and lets a drag put it away. */
export const KEYBOARD = { keyboardShouldPersistTaps: 'handled', keyboardDismissMode: 'on-drag', automaticallyAdjustKeyboardInsets: true } as const;

/** `max` limits how far a title grows with the phone's text size, where it must share a bar with a button. */
export function H({ children, size = 20, max }: { children: ReactNode; size?: number; max?: number }) {
  const t = useTheme();
  return <Text accessibilityRole="header" maxFontSizeMultiplier={max} style={{ fontSize: size, fontWeight: '800', color: t.ink }}>{children}</Text>;
}
export function P({ children, mute, size = 16 }: { children: ReactNode; mute?: boolean; size?: number }) {
  const t = useTheme();
  return <Text style={{ fontSize: size, lineHeight: size * 1.4, color: mute ? t.mute : t.ink }}>{children}</Text>;
}

/**
 * `spoken` is what a screen reader says, when that is more than the label. `busy` is for something that takes a
 * moment: a spinner takes the icon's place, and the button is dimmed and cannot be pressed again.
 */
export function Button({ label, spoken = label, icon, onPress, color, ghost, big, busy, style, max }: { spoken?: string; busy?: boolean; max?: number; big?: boolean; label: string; icon?: keyof typeof Ionicons.glyphMap; onPress: () => void; color?: string; ghost?: boolean; style?: ViewStyle }) {
  const t = useTheme();
  return (
    <Pressable
      onPress={onPress}
      disabled={busy}
      accessibilityRole="button"
      accessibilityLabel={spoken}
      accessibilityState={{ busy: !!busy, disabled: !!busy }}
      style={({ pressed }) => [
        styles.btn,
        ghost ? { borderWidth: 1, borderColor: t.line } : { backgroundColor: color ?? t.lake },
        { transform: [{ scale: pressed ? 0.97 : 1 }], opacity: busy ? 0.6 : 1 },
        style,
      ]}
    >
      {busy ? <ActivityIndicator color={ghost ? t.ink : '#fff'} /> : icon && <Ionicons name={icon} size={big ? 24 : 20} color={ghost ? t.ink : '#fff'} />}
      <Text maxFontSizeMultiplier={max} style={[styles.btnText, big && { fontSize: 21 }, { color: ghost ? t.ink : '#fff' }]}>{label}</Text>
    </Pressable>
  );
}

export function Card({ children, style }: { children: ReactNode; style?: ViewStyle }) {
  const t = useTheme();
  return <View style={[{ backgroundColor: t.bg, borderRadius: 16, padding: 14, gap: 8 }, style]}>{children}</View>;
}

/** How far along something is. The words beside it say the same, so a screen reader skips the bar. */
export function Progress({ done, total }: { done: number; total: number }) {
  const t = useTheme();
  return (
    <View accessibilityElementsHidden importantForAccessibility="no-hide-descendants" style={{ height: 8, borderRadius: 4, backgroundColor: t.line, overflow: 'hidden' }}>
      <View style={{ height: 8, borderRadius: 4, width: `${total ? (done / total) * 100 : 0}%`, backgroundColor: t.fire }} />
    </View>
  );
}

/** The number of a step or task, and a tick once it is done. A screen reader hears that from the row around it. */
export function NumberTick({ n, done, begun, size = 32 }: { n: number; done: boolean; begun?: boolean; size?: number }) {
  const t = useTheme();
  return (
    <View accessibilityElementsHidden importantForAccessibility="no-hide-descendants" style={{ width: size, height: size, borderRadius: size / 2, borderWidth: 2, alignItems: 'center', justifyContent: 'center', backgroundColor: done ? t.safe : t.card, borderColor: done ? t.safe : begun ? t.fire : t.mute }}>
      <Text maxFontSizeMultiplier={1.2} style={{ fontWeight: '700', color: done ? '#fff' : t.ink }}>{done ? '✓' : n}</Text>
    </View>
  );
}

/** A task has its number, `n`, until it is ticked. Without `n` it is a choice, with an empty box, and a tick does not cross it out. */
export function CheckRow({ label, checked, onToggle, big, n }: { n?: number; label: string; checked: boolean; onToggle: () => void; big?: boolean }) {
  const t = useTheme();
  return (
    <Pressable
      onPress={onToggle}
      accessibilityRole="checkbox"
      accessibilityState={{ checked }}
      style={[styles.check, { backgroundColor: t.bg }]}
    >
      {n ? <NumberTick n={n} done={checked} /> : (
        <View style={[styles.box, { borderColor: checked ? t.safe : t.mute, backgroundColor: checked ? t.safe : 'transparent' }]}>
          {checked && <Text style={{ color: '#fff', fontWeight: '800' }}>✓</Text>}
        </View>
      )}
      <Text style={{ flex: 1, fontSize: big ? 19 : 16, color: t.ink, opacity: checked && n ? 0.6 : 1, textDecorationLine: checked && n ? 'line-through' : 'none' }}>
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
export function Field({ value, defaultValue, onChangeText, onFocus, onBlur, wrap, bare, ...props }: TextInputProps & {
  label: string;
  /** For a sentence: long text runs on to the next line, so all of it can be read. Return still finishes. `multiline` is for more than that. */
  wrap?: boolean;
  /** The label is already on the screen, so it is only read aloud. */
  bare?: boolean;
}) {
  const t = useTheme();
  const tall = !!props.multiline;
  const input = useRef<ComponentRef<typeof TextInput>>(null);
  const typed = useRef(value);
  const [writing, setWriting] = useState(false);
  const [length, setLength] = useState((value ?? defaultValue ?? '').length);
  const [set, setSet] = useState({ text: value ?? defaultValue, n: 0 });
  useEffect(() => {
    if (value === undefined || value === typed.current) return;
    typed.current = value;
    setSet((s) => ({ text: value, n: s.n + 1 }));
    setLength(value.length);
  }, [value]);
  const left = (props.maxLength ?? Infinity) - length;
  return (
    <View style={{ gap: 4 }}>
      {!bare && <Text style={{ fontWeight: '700', color: t.ink }}>{props.label}</Text>}
      <TextInput
        ref={input}
        placeholderTextColor={t.mute}
        accessibilityLabel={props.label}
        key={set.n}
        defaultValue={set.text}
        onChangeText={(x) => {
          typed.current = x;
          if (tall) setLength(x.length);
          onChangeText?.(x);
        }}
        onFocus={(e) => { setWriting(true); onFocus?.(e); }}
        onBlur={(e) => { setWriting(false); onBlur?.(e); }}
        {...props}
        {...(wrap && { multiline: true, submitBehavior: 'blurAndSubmit', returnKeyType: 'done' })}
        style={[
          { fontSize: 16, padding: 12, borderRadius: 12, borderWidth: 1, borderColor: writing ? t.lakeText : t.line, backgroundColor: t.bg, color: t.ink },
          (tall || wrap) && { lineHeight: 23, textAlignVertical: 'top' }, tall && { minHeight: 96 }, props.style,
        ]}
      />
      {/* Here the return key starts a new line, so putting the keyboard away needs a button. */}
      {tall && writing && (
        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12 }}>
          <View style={{ flex: 1 }}>{left <= 60 && <P mute size={14}>{left === 1 ? '1 letter left' : `${left} letters left`}</P>}</View>
          <Pressable onPress={() => input.current?.blur()} accessibilityRole="button" accessibilityLabel="Done writing" style={({ pressed }) => ({ minHeight: 44, paddingHorizontal: 8, justifyContent: 'center', opacity: pressed ? 0.6 : 1 })}>
            <Text style={{ color: t.lakeText, fontWeight: '700', fontSize: 16 }}>Done writing</Text>
          </Pressable>
        </View>
      )}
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
  link: { flexDirection: 'row', alignItems: 'center', gap: 8, alignSelf: 'flex-start', borderWidth: 1.5, borderRadius: 12, paddingHorizontal: 14, minHeight: 44 },
  btn: { flexDirection: 'row', gap: 8, paddingVertical: 8, minHeight: 52, borderRadius: 14, paddingHorizontal: 16, alignItems: 'center', justifyContent: 'center' },
  btnText: { fontSize: 17, fontWeight: '700', flexShrink: 1, textAlign: 'center' },
  check: { flexDirection: 'row', gap: 12, alignItems: 'center', padding: 12, borderRadius: 14, minHeight: 52 },
  box: { width: 28, height: 28, borderRadius: 8, borderWidth: 2, alignItems: 'center', justifyContent: 'center' },
  chip: { borderWidth: 1, borderRadius: 999, paddingHorizontal: 14, paddingVertical: 10, minHeight: 44, justifyContent: 'center' },
});
