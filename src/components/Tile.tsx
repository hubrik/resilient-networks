// Large buttons for a few choices, side by side. Each opens its own page.
import Ionicons from '@expo/vector-icons/Ionicons';
import { router, type Href } from 'expo-router';
import type { ReactNode } from 'react';
import { Pressable, Text, View } from 'react-native';
import { useTheme } from '../lib/theme';

export type Choice = { href: Href; icon: keyof typeof Ionicons.glyphMap; label: string; note?: string;
  /** How many are in the list it opens. */
  n?: number;
  /** Colours the note, for a status. */
  tone?: string };

export function Tiles({ children }: { children: ReactNode }) {
  return <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 12 }}>{children}</View>;
}

export function Tile({ href, icon, label, n, note, tone }: Choice) {
  const t = useTheme();
  return (
    <Pressable
      onPress={() => router.push(href)}
      accessibilityRole="button"
      accessibilityLabel={[n === undefined ? label : `${label}, ${n}`, note].filter(Boolean).join('. ')}
      style={({ pressed }) => ({ flexGrow: 1, flexBasis: 130, minHeight: 160, padding: 16, gap: 8, borderRadius: 20, backgroundColor: t.bg, opacity: pressed ? 0.6 : 1 })}
    >
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
        <Ionicons name={icon} size={40} color={t.lakeText} />
        <Ionicons name="chevron-forward" size={22} color={t.mute} />
      </View>
      {n !== undefined && <Text style={{ fontSize: 36, fontWeight: '800', color: t.ink }}>{n}</Text>}
      <Text style={{ fontSize: 18, fontWeight: '700', color: t.ink }}>{label}</Text>
      {!!note && <Text numberOfLines={3} style={{ fontSize: 14, color: tone ?? t.mute, fontWeight: tone ? '700' : '400' }}>{note}</Text>}
    </Pressable>
  );
}
