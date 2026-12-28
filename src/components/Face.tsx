// Someone's photo in a circle, or their initials. A group's is a rounded square. The name beside it says who it is, so a screen reader skips it.
import Ionicons from '@expo/vector-icons/Ionicons';
import { Image, Pressable, Text, View } from 'react-native';
import { initials } from '../lib/core/initials.ts';
import { useTheme } from '../lib/theme';

type Shape = { name: string; src?: string; square?: boolean };

export function Face({ name, src, square, size = 48 }: Shape & { size?: number }) {
  const t = useTheme();
  const round = { width: size, height: size, borderRadius: square ? size / 4 : size / 2 };
  const letters = initials(name);
  return (
    <View accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      {src ? <Image source={{ uri: src }} resizeMode="cover" style={round} /> : (
        <View style={{ ...round, alignItems: 'center', justifyContent: 'center', backgroundColor: t.lake }}>
          {letters ? <Text allowFontScaling={false} style={{ color: '#fff', fontWeight: '700', fontSize: size * 0.38 }}>{letters}</Text> : <Ionicons name={square ? 'people' : 'person'} size={size * 0.5} color="#fff" />}
        </View>
      )}
    </View>
  );
}

/** The large one, on someone's page or in a group's settings. Tapping it offers to add or change the photo. */
export function FaceButton({ name, src, square, open, onPress }: Shape & { open: boolean; onPress: () => void }) {
  const t = useTheme();
  const label = src ? 'Change photo' : 'Add a photo';
  return (
    <Pressable onPress={onPress} accessibilityRole="button" accessibilityLabel={label} accessibilityState={{ expanded: open }} style={({ pressed }) => ({ alignSelf: 'center', alignItems: 'center', gap: 6, minHeight: 44, opacity: pressed ? 0.6 : 1 })}>
      <View>
        <Face name={name} src={src} square={square} size={96} />
        <View style={{ position: 'absolute', right: -2, bottom: -2, width: 32, height: 32, borderRadius: 16, borderWidth: 2, borderColor: t.card, alignItems: 'center', justifyContent: 'center', backgroundColor: t.lake }}>
          <Ionicons name="camera" size={16} color="#fff" />
        </View>
      </View>
      <Text style={{ fontSize: 14, fontWeight: '700', color: t.lakeText }}>{label}</Text>
    </Pressable>
  );
}
