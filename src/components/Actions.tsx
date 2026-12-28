// The few things to do with someone, in a grid at the top of their page.
import Ionicons from '@expo/vector-icons/Ionicons';
import { Pressable, Text, View } from 'react-native';
import { useTheme } from '../lib/theme';

export type Action = { icon: keyof typeof Ionicons.glyphMap; label: string; onPress: () => void;
  /** Dimmed. It can still be tapped, so that it can say what is missing. */
  off?: boolean;
  /** For one that shows or hides something below. */
  open?: boolean };

const ACROSS = 3;

export function Actions({ rows }: { rows: Action[] }) {
  const lines = Array.from({ length: Math.ceil(rows.length / ACROSS) }, (_, i) => rows.slice(i * ACROSS, (i + 1) * ACROSS));
  return <View style={{ gap: 8 }}>{lines.map((line) => <Line key={line[0].label} rows={line} />)}</View>;
}

function Line({ rows }: { rows: Action[] }) {
  const t = useTheme();
  return (
    <View style={{ flexDirection: 'row', gap: 8 }}>
      {rows.map(({ icon, label, onPress, off, open }) => (
        <Pressable
          key={label}
          onPress={onPress}
          accessibilityRole="button"
          accessibilityLabel={label}
          accessibilityState={{ expanded: open }}
          style={({ pressed }) => ({ flex: 1, alignItems: 'center', gap: 8, paddingVertical: 12, paddingHorizontal: 4, borderRadius: 16, backgroundColor: t.bg, opacity: pressed ? 0.6 : off ? 0.45 : 1 })}
        >
          <View style={{ width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center', backgroundColor: t.lake }}>
            <Ionicons name={icon} size={22} color="#fff" />
          </View>
          <Text maxFontSizeMultiplier={1.4} style={{ fontSize: 13, fontWeight: '700', textAlign: 'center', color: t.ink }}>{label}</Text>
        </Pressable>
      ))}
      {/* A short last line keeps its buttons as wide as the others. */}
      {Array.from({ length: ACROSS - rows.length }, (_, i) => <View key={i} style={{ flex: 1 }} />)}
    </View>
  );
}
