// The person at the centre, and the circles around them: family, neighbourhood and town. Each lights up as it is done.
// The pictures are made by scripts/rings.py: one of the whole scene, and one of each ring lit, laid on top.
import Ionicons from '@expo/vector-icons/Ionicons';
import { router, type Href } from 'expo-router';
import { Image, Pressable, Text, View } from 'react-native';
import { LEVELS, type Level, type Levels } from '../lib/core/levels.ts';

const BASE = require('../../assets/rings/base.webp');
const LIT = {
  you: require('../../assets/rings/you.webp'), family: require('../../assets/rings/family.webp'),
  near: require('../../assets/rings/near.webp'), town: require('../../assets/rings/town.webp'),
};
const SHAPE = 932 / 628;
/** How bright each part is, from 0 to 1. */
export type Lit = Record<'you' | Level, number>;
const GLOW = { none: 0, waiting: 0.4, in: 1 };
export const litBy = (you: number, levels: Levels): Lit => ({ you, family: GLOW[levels.family], near: GLOW[levels.near], town: GLOW[levels.town] });

/** Only a picture: the words around it say the same. It needs a dark blue behind it. */
export function Rings({ lit, width = '80%' }: { lit: Lit; width?: `${number}%` }) {
  const fill = { position: 'absolute', width: '100%', height: '100%' } as const;
  return (
    <View accessibilityElementsHidden importantForAccessibility="no-hide-descendants" style={{ width, maxWidth: 420, aspectRatio: SHAPE, alignSelf: 'center' }}>
      <Image source={BASE} style={fill} />
      {(['town', 'near', 'family', 'you'] as const).map((k) => lit[k] > 0 && <Image key={k} source={LIT[k]} style={[fill, { opacity: lit[k] }]} />)}
    </View>
  );
}

const SAID = { none: 'not yet', waiting: 'waiting for an organizer', in: 'you have a group' };

/** The same four, as small buttons under the picture. `now` is the one being worked on. */
export function RingsKey({ steps, stepsDone, levels, now }: { steps: number; stepsDone: number; levels: Levels; now?: 'you' | Level }) {
  const all = [
    { id: 'you', name: 'You', href: '/steps', done: stepsDone >= steps, wait: false, said: `${stepsDone} of ${steps} steps done` },
    ...LEVELS.map((l) => ({ id: l.id, name: l.name, href: `/level?at=${l.id}`, done: levels[l.id] === 'in', wait: levels[l.id] === 'waiting', said: SAID[levels[l.id]] })),
  ];
  return (
    <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
      {all.map((x) => (
        <Pressable
          key={x.id} onPress={() => router.push(x.href as Href)} accessibilityRole="button" accessibilityLabel={`${x.name}, ${x.said}`}
          style={({ pressed }) => ({ flexGrow: 1, minHeight: 48, alignItems: 'center', justifyContent: 'center', gap: 2, opacity: pressed ? 0.6 : 1 })}
        >
          <Ionicons name={x.done ? 'checkmark-circle' : x.wait ? 'time' : x.id === now ? 'radio-button-on' : 'ellipse-outline'} size={20} color="#fff" />
          <Text maxFontSizeMultiplier={1.3} style={{ color: '#fff', fontSize: 13, fontWeight: x.id === now ? '800' : '400' }}>{x.name}</Text>
        </Pressable>
      ))}
    </View>
  );
}
