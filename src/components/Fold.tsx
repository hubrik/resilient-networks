// A row that opens in place, for a page that would be too long all at once.
import Ionicons from '@expo/vector-icons/Ionicons';
import { useState, type ReactNode } from 'react';
import { Pressable, Text, View } from 'react-native';
import { useTheme } from '../lib/theme';

/** `inside` is for a row within another one, on a plain background. */
export function Fold({ title, detail, icon, tone, urgent, inside, start = false, children }: {
  title: string; detail?: string; icon?: keyof typeof Ionicons.glyphMap;
  /** Colours the detail, for a status. */
  tone?: string; urgent?: boolean; inside?: boolean; /** Open from the start. */ start?: boolean; children: ReactNode;
}) {
  const t = useTheme();
  const [open, setOpen] = useState(start);
  return (
    <View style={{ backgroundColor: inside ? t.card : t.bg, borderRadius: inside ? 12 : 16, overflow: 'hidden' }}>
      <Pressable
        onPress={() => setOpen(!open)}
        accessibilityRole="button" accessibilityState={{ expanded: open }} accessibilityLabel={detail ? `${title}. ${detail}` : title}
        style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', gap: 14, minHeight: inside ? 56 : 64, paddingHorizontal: 14, paddingVertical: 10, opacity: pressed ? 0.6 : 1 })}
      >
        {icon && <Ionicons name={icon} size={24} color={urgent ? t.redText : t.lakeText} />}
        <View style={{ flex: 1, gap: 2 }}>
          <Text style={{ fontWeight: '700', fontSize: inside ? 16 : 17, color: t.ink }}>{title}</Text>
          {!!detail && <Text style={{ fontSize: 14, color: tone ?? t.mute, fontWeight: tone ? '700' : '400' }}>{detail}</Text>}
        </View>
        <Ionicons name={open ? 'chevron-up' : 'chevron-down'} size={20} color={t.mute} />
      </Pressable>
      {open && <View style={{ padding: 14, paddingTop: 4, gap: 14 }}>{children}</View>}
    </View>
  );
}
