// One answer to a question, as a large row. With `on`, it shows whether it is picked.
import Ionicons from '@expo/vector-icons/Ionicons';
import { Pressable, Text, View } from 'react-native';
import { useTheme } from '../lib/theme';
import { P } from './ui';

export function Choice({ title, detail, on, many, onPress }: { title: string; detail?: string; on?: boolean; many?: boolean; onPress: () => void }) {
  const t = useTheme();
  const pick = on !== undefined;
  const icon = !pick ? 'chevron-forward' : many ? (on ? 'checkbox' : 'square-outline') : on ? 'radio-button-on' : 'radio-button-off';
  return (
    <Pressable
      onPress={onPress} accessibilityRole={!pick ? 'button' : many ? 'checkbox' : 'radio'} accessibilityState={pick ? { checked: on } : undefined}
      accessibilityLabel={detail ? `${title}. ${detail}` : title}
      style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 56, padding: 14, borderRadius: 16, backgroundColor: t.bg, borderWidth: 2, borderColor: on ? t.lakeText : 'transparent', opacity: pressed ? 0.6 : 1 })}
    >
      <View style={{ flex: 1 }}>
        <Text style={{ fontWeight: '700', fontSize: 16, color: t.ink }}>{title}</Text>
        {!!detail && <P mute size={14}>{detail}</P>}
      </View>
      <Ionicons name={icon} size={22} color={on ? t.lakeText : t.mute} />
    </Pressable>
  );
}
