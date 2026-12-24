// A page that opens on top of a main screen, with a title and a way back.
import Ionicons from '@expo/vector-icons/Ionicons';
import { router } from 'expo-router';
import { useState, type ReactNode } from 'react';
import { ActivityIndicator, Pressable, ScrollView, Switch, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useWhere } from '../lib/nav';
import { useTheme } from '../lib/theme';
import { Button, Card, H, KEYBOARD, P } from './ui';

export const close = () => (router.canGoBack() ? router.back() : router.replace('/'));

/** `closeLabel` puts a worded button on the right instead of the back arrow. Null leaves out both. */
export function Page({ title, sub, closeLabel, onClose = close, action, fixed, children }: {
  title: string; sub?: string; closeLabel?: string | null; onClose?: () => void; children: ReactNode;
  /** One icon on the right, such as a gear. `label` is read aloud. `busy` shows a spinner in its place. */
  action?: { icon: keyof typeof Ionicons.glyphMap; label: string; onPress: () => void; busy?: boolean; disabled?: boolean };
  /** The page does not scroll: its content fills the space, as a map does. */
  fixed?: boolean;
}) {
  const t = useTheme();
  const { home, covered } = useWhere();
  const barBelow = !!home && !covered;
  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: t.card }} edges={barBelow ? ['top', 'left', 'right'] : undefined}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4, minHeight: 60, paddingVertical: 8, paddingHorizontal: 12, borderBottomWidth: 1, borderColor: t.line }}>
        {closeLabel === undefined && (
          <Pressable onPress={onClose} accessibilityRole="button" accessibilityLabel="Back" style={({ pressed }) => ({ width: 44, height: 44, marginLeft: -8, alignItems: 'center', justifyContent: 'center', opacity: pressed ? 0.6 : 1 })}>
            <Ionicons name="chevron-back" size={28} color={t.lakeText} />
          </Pressable>
        )}
        <View style={{ flex: 1 }}>
          <H size={18} max={1.7}>{title}</H>
          {!!sub && <P mute size={13}>{sub}</P>}
        </View>
        {closeLabel && <Button label={closeLabel} ghost onPress={onClose} max={1.5} />}
        {action && (
          <Pressable onPress={action.onPress} disabled={action.busy || action.disabled} accessibilityRole="button" accessibilityLabel={action.label} accessibilityState={{ busy: !!action.busy, disabled: !!(action.busy || action.disabled) }} style={({ pressed }) => ({ width: 44, height: 44, alignItems: 'center', justifyContent: 'center', opacity: action.disabled ? 0.4 : pressed ? 0.6 : 1 })}>
            {action.busy ? <ActivityIndicator color={t.lakeText} /> : <Ionicons name={action.icon} size={24} color={t.lakeText} />}
          </Pressable>
        )}
      </View>
      {fixed ? <View style={{ flex: 1 }}>{children}</View> : (
        <ScrollView contentContainerStyle={{ padding: 16, gap: 14, paddingBottom: 40 }} {...KEYBOARD}>
          {children}
        </ScrollView>
      )}
    </SafeAreaView>
  );
}

export function Toggle({ label, hint, value, onChange }: { label: string; hint?: string; value: boolean; onChange: (v: boolean) => void }) {
  const t = useTheme();
  return (
    <Card style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
      <View style={{ flex: 1 }}>
        <Text style={{ fontWeight: '700', color: t.ink }}>{label}</Text>
        {!!hint && <P mute size={13}>{hint}</P>}
      </View>
      <Switch value={value} onValueChange={onChange} accessibilityLabel={label} />
    </Card>
  );
}

/** One line in a list: a title, a detail and something on the right. */
export function Row({ title, detail, right }: { title: string; detail?: string; right?: ReactNode }) {
  const t = useTheme();
  return (
    <Card style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
      <View style={{ flex: 1 }}>
        <Text style={{ fontWeight: '700', color: t.ink }}>{title}</Text>
        {!!detail && <P mute size={13}>{detail}</P>}
      </View>
      {right}
    </Card>
  );
}

/** For things that cannot be undone: the first tap asks, the second does it. */
export function Confirm({ label, sure, onConfirm }: { label: string; sure: string; onConfirm: () => void }) {
  const t = useTheme();
  const [ask, setAsk] = useState(false);
  if (!ask) return <Button label={label} ghost onPress={() => setAsk(true)} />;
  return (
    <Card>
      <P>{sure}</P>
      <View style={{ flexDirection: 'row', gap: 10 }}>
        <Button label="Go back" ghost style={{ flex: 1 }} onPress={() => setAsk(false)} />
        <Button label="Yes, go ahead" color={t.red} style={{ flex: 1 }} onPress={() => { setAsk(false); onConfirm(); }} />
      </View>
    </Card>
  );
}
