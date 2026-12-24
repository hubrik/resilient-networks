// The "rn" logo and its two animations. They are drawn here rather than played
// from the Lottie files, because each letter only stretches up from its foot:
// this way they take any colour and need nothing added to the native app.
// Sources: assets/rn.svg, assets/rn-home.json and assets/rn-header.json.
import { useCallback, useEffect, useState } from 'react';
import { AccessibilityInfo, Animated, Easing, Platform, StyleSheet, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';

const LETTERS = [
  'M6 184L6 80C6 0 135 0 141 58C128 58 115 62 106 68C97 40 41 43 41 80L41 184Z',
  'M78 184L78 123C78 44 194 44 194 123L194 184L162 184L162 123C162 85 110 85 110 123L110 184Z',
];
/** Both animations start the second letter a little after the first. Times are frames, 60 to a second. */
const MOVES = {
  grow: { from: 0, wait: 10, steps: [[1.04, 29], [1, 15]] },
  bounce: { from: 1, wait: 5, steps: [[0.91, 9], [1, 12]] },
} as const;
const ms = (frames: number) => (frames * 1000) / 60;
const EASE = Easing.bezier(0.333, 0, 0.667, 1);

/** `play` runs the animation once, then calls `done`. With reduced motion the logo just shows, whole. */
export function useMark(move: keyof typeof MOVES) {
  const { from, wait, steps } = MOVES[move];
  const [parts] = useState(() => LETTERS.map(() => new Animated.Value(from)));
  useEffect(() => () => parts.forEach((p) => p.stopAnimation()), [parts]);
  const play = useCallback(async (done?: () => void) => {
    const still = await AccessibilityInfo.isReduceMotionEnabled().catch(() => false);
    parts.forEach((p) => p.setValue(still ? 1 : from));
    if (still) return done?.();
    Animated.stagger(ms(wait), parts.map((p) => Animated.sequence(
      steps.map(([toValue, frames]) => Animated.timing(p, { toValue, duration: ms(frames), easing: EASE, useNativeDriver: Platform.OS !== 'web' })),
    ))).start(({ finished }) => { if (finished) done?.(); });
  }, [parts, from, wait, steps]);
  return { parts, play };
}

/** Without `parts` the logo stands still. */
export function Mark({ size, color, parts }: { size: number; color: string; parts?: Animated.Value[] }) {
  return (
    <View style={{ width: size, height: size }}>
      {LETTERS.map((d, i) => (
        // The letters stand on a line 184 down in a drawing 200 high.
        <Animated.View key={d} style={[StyleSheet.absoluteFill, { transformOrigin: '50% 92%', transform: [{ scaleY: parts ? parts[i] : 1 }] }]}>
          <Svg width={size} height={size} viewBox="0 0 200 200"><Path d={d} fill={color} /></Svg>
        </Animated.View>
      ))}
    </View>
  );
}
