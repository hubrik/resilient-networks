// Rows that go somewhere. A button does something; a row with an arrow opens a page.
import Ionicons from '@expo/vector-icons/Ionicons';
import { router, type Href } from 'expo-router';
import { Pressable, Text, View } from 'react-native';
import { useTheme } from '../lib/theme';
import { Face } from './Face';

export type LinkRow = { href: Href; title: string; detail?: string; icon?: keyof typeof Ionicons.glyphMap;
  /** The photo or initials of a person or a group, in place of an icon. */
  face?: { name: string; src?: string; square?: boolean };
  /** Colours the detail, for a status. */
  tone?: string; key?: string;
  /** Someone may be in danger: the title and icon are red. */
  alert?: boolean;
  /** Only the icon is red, for a moment that would be urgent. */
  urgent?: boolean };

export function Links({ rows }: { rows: LinkRow[] }) {
  const t = useTheme();
  return (
    <View style={{ backgroundColor: t.bg, borderRadius: 16, overflow: 'hidden' }}>
      {rows.map(({ href, title, detail, icon, tone, key, alert, urgent, face }, i) => (
        <Pressable
          key={key ?? title}
          onPress={() => router.push(href)}
          accessibilityRole="button"
          accessibilityLabel={detail ? `${title}. ${detail}` : title}
          style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', gap: 14, minHeight: 64, paddingHorizontal: 14, paddingVertical: 10, borderTopWidth: i ? 1 : 0, borderColor: t.line, opacity: pressed ? 0.6 : 1 })}
        >
          {face && <Face {...face} />}
          {icon && !face && <Ionicons name={icon} size={24} color={alert || urgent ? t.redText : t.lakeText} />}
          <View style={{ flex: 1, gap: 2 }}>
            <Text style={{ fontWeight: '700', fontSize: 17, color: alert ? t.redText : t.ink }}>{title}</Text>
            {!!detail && <Text style={{ fontSize: 14, color: tone ?? t.mute, fontWeight: tone ? '700' : '400' }}>{detail}</Text>}
          </View>
          <Ionicons name="chevron-forward" size={20} color={t.mute} />
        </Pressable>
      ))}
    </View>
  );
}
