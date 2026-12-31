// The person at the centre, and the rings around them: family, circles and town. Each lights up as it is done, and the
// one that is picked rises. Every ring is a picture of its own, made by scripts/rings.py.
import Ionicons from '@expo/vector-icons/Ionicons';
import { useEffect, useState } from 'react';
import { AccessibilityInfo, Animated, Easing, Image, Platform, Pressable, Text, View, type ImageSourcePropType } from 'react-native';
import { LEVELS, type Level, type Levels } from '../lib/core/levels.ts';

export type Ring = 'you' | Level;
/** How bright each part is, from 0 to 1. */
export type Lit = Record<Ring, number>;
const GLOW = { none: 0, waiting: 0.4, in: 1 };
export const litBy = (you: number, levels: Levels): Lit => ({ you, family: GLOW[levels.family], near: GLOW[levels.near], town: GLOW[levels.town] });

const [WIDE, HIGH] = [918, 616];
/** Where each picture goes in the whole. `mid` is the middle of a ring: the half below it is in front of what is inside. */
type Layer = { dim: ImageSourcePropType; lit: ImageSourcePropType; x: number; y: number; w: number; h: number; mid: number };
const LAYERS: Record<Ring, Layer> = {
  you: { dim: require('../../assets/rings/you.webp'), lit: require('../../assets/rings/you-lit.webp'), x: 341, y: 236, w: 236, h: 157, mid: 75 },
  family: { dim: require('../../assets/rings/family.webp'), lit: require('../../assets/rings/family-lit.webp'), x: 229, y: 200, w: 460, h: 259, mid: 117 },
  near: { dim: require('../../assets/rings/near.webp'), lit: require('../../assets/rings/near-lit.webp'), x: 115, y: 167, w: 688, h: 365, mid: 157 },
  town: { dim: require('../../assets/rings/town.webp'), lit: require('../../assets/rings/town-lit.webp'), x: 0, y: 135, w: 918, h: 481, mid: 194 },
};
const PERSON = require('../../assets/rings/person.webp');
const IDS = ['you', 'family', 'near', 'town'] as const;
/** How far a picked ring rises, in the picture's own points. */
const RISE = 34;
const NATIVE = Platform.OS !== 'web';

/** One number for each ring that moves to where it should be. With reduced motion it is just there. */
function useMoving(to: Lit, spring: boolean) {
  const [at] = useState(() => ({ you: new Animated.Value(to.you), family: new Animated.Value(to.family), near: new Animated.Value(to.near), town: new Animated.Value(to.town) }));
  const { you, family, near, town } = to;
  useEffect(() => {
    let gone = false;
    const goal = { you, family, near, town };
    void AccessibilityInfo.isReduceMotionEnabled().catch(() => false).then((still) => {
      if (gone) return;
      for (const id of IDS) {
        if (still) at[id].setValue(goal[id]);
        else if (spring) Animated.spring(at[id], { toValue: goal[id], speed: 14, bounciness: 7, useNativeDriver: NATIVE }).start();
        else Animated.timing(at[id], { toValue: goal[id], duration: 450, easing: Easing.out(Easing.quad), useNativeDriver: NATIVE }).start();
      }
    });
    return () => { gone = true; };
  }, [at, you, family, near, town, spring]);
  return at;
}

/** Only a picture: the words around it say the same. It needs a dark blue behind it. */
export function Rings({ lit, picked, width = '80%' }: { lit: Lit; picked?: Ring | null; width?: `${number}%` }) {
  const [wide, setWide] = useState(0);
  const k = wide / WIDE;
  const glow = useMoving(lit, false);
  const up = useMoving({ you: +(picked === 'you'), family: +(picked === 'family'), near: +(picked === 'near'), town: +(picked === 'town') }, true);
  const ring = (id: Ring, front?: boolean) => <RingPart key={`${id}${front ? '+' : ''}`} layer={LAYERS[id]} k={k} glow={glow[id]} up={up[id]} front={front} />;
  return (
    <View
      accessibilityElementsHidden importantForAccessibility="no-hide-descendants" pointerEvents="none"
      onLayout={(e) => setWide(e.nativeEvent.layout.width)} style={{ width, maxWidth: 420, aspectRatio: WIDE / HIGH, alignSelf: 'center' }}
    >
      {wide > 0 && (
        <>
          {ring('town')}{ring('near')}{ring('family')}{ring('you')}
          <Animated.View style={{ position: 'absolute', left: 393 * k, top: 0, transform: [{ translateY: rise(up.you, k) }] }}>
            <Image source={PERSON} style={{ width: 133 * k, height: 299 * k }} />
          </Animated.View>
          {ring('family', true)}{ring('near', true)}{ring('town', true)}
        </>
      )}
    </View>
  );
}
const rise = (up: Animated.Value, k: number) => up.interpolate({ inputRange: [0, 1], outputRange: [0, -RISE * k] });

/** A ring, or only the half of it that is nearest. What is inside a ring is drawn between the two. */
function RingPart({ layer: { dim, lit, x, y, w, h, mid }, k, glow, up, front }: { layer: Layer; k: number; glow: Animated.Value; up: Animated.Value; front?: boolean }) {
  const from = front ? mid * k : 0;
  const box = { position: 'absolute', left: x * k, top: y * k + from, width: w * k, height: h * k - from, overflow: 'hidden' } as const;
  const pic = { position: 'absolute', left: 0, top: -from, width: w * k, height: h * k } as const;
  const part = (n: number) => up.interpolate({ inputRange: [0, 1], outputRange: [0, n], extrapolate: 'clamp' });
  // A ring that is already lit needs less, or it would turn pale.
  const bright = Animated.multiply(part(0.45), glow.interpolate({ inputRange: [0, 1], outputRange: [1, 0.3] }));
  return (
    <>
      <Animated.View style={[box, { opacity: part(0.45) }]}><Image source={dim} tintColor="#04192b" style={pic} /></Animated.View>
      <Animated.View style={[box, { transform: [{ translateY: rise(up, k) }] }]}>
        <Image source={dim} style={pic} />
        <Animated.Image source={lit} style={[pic, { opacity: glow }]} />
        <Animated.Image source={dim} tintColor="#cfeaff" style={[pic, { opacity: bright }]} />
      </Animated.View>
    </>
  );
}

const SAID = { none: 'not yet', waiting: 'waiting for an organizer', in: 'you have a group' };

/** The same four, as small buttons under the picture. `now` is the one the next step is about, `picked` the one whose steps show. */
export function RingsKey({ steps, stepsDone, levels, now, picked, onPick }: {
  steps: number; stepsDone: number; levels: Levels; now?: Ring; picked: Ring | null; onPick: (ring: Ring) => void;
}) {
  const all: { id: Ring; name: string; done: boolean; wait: boolean; said: string }[] = [
    { id: 'you', name: 'You', done: stepsDone >= steps, wait: false, said: `${stepsDone} of ${steps} steps done` },
    ...LEVELS.map((l) => ({ id: l.id, name: l.name, done: levels[l.id] === 'in', wait: levels[l.id] === 'waiting', said: SAID[levels[l.id]] })),
  ];
  return (
    <View style={{ flexDirection: 'row', justifyContent: 'space-between', gap: 4 }}>
      {all.map((x) => {
        const on = x.id === picked;
        return (
          <Pressable
            key={x.id} onPress={() => onPick(x.id)} accessibilityRole="button" accessibilityState={{ expanded: on, selected: on }}
            accessibilityLabel={`${x.name}, ${x.said}`} accessibilityHint={on ? 'Hides its steps' : 'Shows its steps below'}
            style={({ pressed }) => ({ flexGrow: 1, minHeight: 52, borderRadius: 12, paddingHorizontal: 4, alignItems: 'center', justifyContent: 'center', gap: 2, backgroundColor: on ? '#ffffff2e' : 'transparent', opacity: pressed ? 0.6 : 1 })}
          >
            <Ionicons name={x.done ? 'checkmark-circle' : x.wait ? 'time' : x.id === (picked ?? now) ? 'radio-button-on' : 'ellipse-outline'} size={20} color="#fff" />
            <Text maxFontSizeMultiplier={1.3} style={{ color: '#fff', fontSize: 13, fontWeight: x.id === (picked ?? now) ? '800' : '400' }}>{x.name}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}
