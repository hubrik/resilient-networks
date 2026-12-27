// The parts every task to tick off is made of, in group setup and in an emergency.
import Ionicons from '@expo/vector-icons/Ionicons';
import type { ReactNode } from 'react';
import { Pressable, Text, View } from 'react-native';
import { useTheme } from '../lib/theme';

/** The box and the words. Tapping either one ticks it. `big` is for an emergency. */
export function Tick({ label, checked, faded = checked, disabled, big, spoken = label, onToggle, children }: {
  label: string; checked: boolean; faded?: boolean; disabled?: boolean; big?: boolean;
  /** What a screen reader says, when that is more than the label. */
  spoken?: string;
  onToggle: () => void; children?: ReactNode;
}) {
  const t = useTheme();
  return (
    <Pressable
      onPress={onToggle} disabled={disabled}
      accessibilityRole="checkbox" accessibilityState={{ checked: faded, disabled: !!disabled }} accessibilityLabel={spoken}
      style={({ pressed }) => ({ flex: 1, flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: big ? 52 : 44, opacity: pressed ? 0.6 : 1 })}
    >
      <View style={{ width: 28, height: 28, borderRadius: 8, borderWidth: 2, alignItems: 'center', justifyContent: 'center', borderColor: checked ? t.safe : t.mute, backgroundColor: checked ? t.safe : 'transparent' }}>
        {checked && <Text maxFontSizeMultiplier={1.2} style={{ color: '#fff', fontWeight: '800' }}>✓</Text>}
      </View>
      <View style={{ flex: 1 }}>
        <Text style={{ fontSize: big ? 18 : 16, lineHeight: big ? 24 : undefined, color: faded ? t.mute : t.ink }}>{label}</Text>
        {children}
      </View>
    </Pressable>
  );
}

/** Opens what the task mentions. It is its own button under the words, so opening it never ticks the task. */
export function TaskLink({ label, icon, web, big, flush, spoken = label, onPress }: { label: string; icon?: keyof typeof Ionicons.glyphMap; web?: boolean; big?: boolean; /** Not under a tick box, so not set in. */ flush?: boolean; spoken?: string; onPress: () => void }) {
  const t = useTheme();
  return (
    <Pressable
      onPress={onPress} accessibilityRole={web ? 'link' : 'button'} accessibilityLabel={spoken}
      style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', gap: 4, minHeight: big ? 48 : 44, marginLeft: flush ? 0 : 40, opacity: pressed ? 0.6 : 1 })}
    >
      {icon && <Ionicons name={icon} size={18} color={t.lakeText} />}
      <Text style={{ flexShrink: 1, color: t.lakeText, fontWeight: '700', fontSize: big ? 18 : 16 }}>{label}</Text>
      <Ionicons name="chevron-forward" size={18} color={t.lakeText} />
    </Pressable>
  );
}
