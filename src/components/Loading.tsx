// The loading screen: the logo grows in on a plain background while the saved
// data opens. Its colours match the splash screen in app.json, which the phone
// shows first. That one has a blank picture: without any, iOS ignores its colour.
// A tap skips this screen, and it never covers Emergency.
import { usePathname } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { useEffect, useState } from 'react';
import { Animated, Platform, Pressable, StyleSheet } from 'react-native';
import { FULL_SCREEN } from '../lib/nav';
import { useTheme } from '../lib/theme';
import { Mark, useMark } from './Mark';

// Android would otherwise fade the plain screen out over the start of the animation.
SplashScreen.setOptions({ duration: 0 });

/** Goes inside the database provider, which draws nothing until the data is open. */
export function Loaded({ onReady }: { onReady: () => void }) {
  useEffect(onReady, [onReady]);
  return null;
}

export function Loading({ ready, onDone }: { ready: boolean; onDone: () => void }) {
  const t = useTheme();
  const urgent = FULL_SCREEN.includes(usePathname().slice(1));
  const { parts, play } = useMark('grow');
  const [played, setPlayed] = useState(false);
  const [fade] = useState(() => new Animated.Value(1));

  useEffect(() => void play(() => setPlayed(true)), [play]);
  useEffect(() => {
    if (ready && urgent) return onDone();
    if (!ready || !played) return;
    const out = Animated.timing(fade, { toValue: 0, duration: 200, useNativeDriver: Platform.OS !== 'web' });
    out.start(({ finished }) => { if (finished) onDone(); });
    return () => out.stop();
  }, [ready, played, urgent, fade, onDone]);

  return (
    <Animated.View style={[StyleSheet.absoluteFill, { backgroundColor: t.bg, opacity: fade }]}>
      <Pressable onPress={() => setPlayed(true)} accessibilityLabel="Resilient Networks is opening" style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }}>
        <Mark size={112} color={t.dark ? t.ink : '#000000'} parts={parts} />
      </Pressable>
    </Animated.View>
  );
}
