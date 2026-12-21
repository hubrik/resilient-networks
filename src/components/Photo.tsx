import { useState } from 'react';
import { Image, Pressable, View } from 'react-native';
import { usePhoto } from '../lib/files';
import { useTheme } from '../lib/theme';

/** A small photo; tap to see it in full. */
export function StoredPhoto({ source, label, size = 64 }: { source: string; label: string; size?: number }) {
  const t = useTheme();
  const src = usePhoto(source);
  const [big, setBig] = useState(false);
  const box = big ? { width: '100%' as const, aspectRatio: 0.75 } : { width: size, height: size };
  return (
    <Pressable onPress={() => setBig(!big)} accessibilityRole="imagebutton" accessibilityLabel={label} accessibilityState={{ expanded: big }} style={big ? { width: '100%' } : undefined}>
      {src ? <Image source={{ uri: src }} resizeMode={big ? 'contain' : 'cover'} style={{ ...box, borderRadius: 8 }} /> : <View style={{ ...box, borderRadius: 8, backgroundColor: t.line }} />}
    </Pressable>
  );
}
