// What to do next on Home: only the most important thing. A tap on a ring shows that ring's steps instead.
import Ionicons from '@expo/vector-icons/Ionicons';
import { router, type Href } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import { levelInfo } from '../lib/core/levels.ts';
import { PRACTISE_EVERY, type Next, type Nexts } from '../lib/core/next.ts';
import { bringBack, kitChecked, putOffNext } from '../lib/next';
import { useEngine } from '../lib/sync';
import { useTheme } from '../lib/theme';
import { litBy, Rings, RingsKey, type Ring } from './Rings';
import { RingSteps } from './RingSteps';
import { Button } from './ui';

const month = (at: number) => new Date(at).toLocaleDateString(undefined, { month: 'long', year: 'numeric' });

export function NextUp({ found }: { found: Nexts & { steps: number } }) {
  const t = useTheme();
  const { list: [n], steps, stepsDone, levels } = found;
  const [picked, setPicked] = useState<Ring | null>(null);
  // The words above the rings keep their height, so that the picture stays where it was tapped.
  const [high, setHigh] = useState(0);
  const pick = (ring: Ring) => setPicked(ring === picked ? null : ring);
  return (
    <>
      <View style={{ borderRadius: 20, overflow: 'hidden', backgroundColor: t.lake2 }}>
        <View
          onLayout={(e) => { if (!picked) setHigh(e.nativeEvent.layout.height); }}
          style={{ padding: 18, paddingBottom: 4, gap: 6, minHeight: picked ? high : undefined }}
        >
          {picked ? <PickedWords ring={picked} found={found} /> : n ? <NextWords n={n} /> : <ClearWords practisedAt={found.practisedAt} />}
        </View>
        <Rings lit={litBy(steps ? stepsDone / steps : 0, levels)} picked={picked} width="72%" />
        <View style={{ backgroundColor: t.lake, padding: 18, paddingTop: 8, paddingBottom: 8, gap: 8 }}>
          <RingsKey steps={steps} stepsDone={stepsDone} levels={levels} now={n?.level} picked={picked} onPick={pick} />
          {picked ? <TextButton label="Back to what is next" onPress={() => setPicked(null)} /> : n ? <NextButtons n={n} /> : <ClearButtons putOff={found.putOff} />}
        </View>
      </View>
      {picked && <RingSteps ring={picked} />}
    </>
  );
}

const TITLE = { color: '#fff', fontSize: 25, lineHeight: 30, fontWeight: '800' } as const;
const DETAIL = { color: '#fff', fontSize: 16, lineHeight: 22 } as const;

/** What the picked ring is. Its steps are below the card. */
function PickedWords({ ring, found: { steps, stepsDone } }: { ring: Ring; found: Nexts & { steps: number } }) {
  const level = levelInfo(ring);
  return (
    <View accessibilityLiveRegion="polite" style={{ gap: 6 }}>
      <Text accessibilityRole="header" style={TITLE}>{level?.name ?? 'You'}</Text>
      <Text style={DETAIL}>{level?.who ?? `Getting yourself ready. ${stepsDone} of ${steps} steps done`}</Text>
    </View>
  );
}

function NextWords({ n }: { n: Next }) {
  return (
    <>
      {n.all && !n.step ? (
        <Pressable
          onPress={() => router.push(n.all!.href as Href)} accessibilityRole="button" accessibilityLabel={`${n.label}. See all steps`}
          style={({ pressed }) => ({ minHeight: 44, marginVertical: -10, justifyContent: 'center', opacity: pressed ? 0.6 : 1 })}
        >
          <Why n={n} />
        </Pressable>
      ) : <Why n={n} />}
      <Text accessibilityRole="header" style={TITLE}>{n.title}</Text>
      <Text style={DETAIL}>{n.detail}</Text>
    </>
  );
}

function NextButtons({ n }: { n: Next }) {
  const db = useSQLiteContext();
  const t = useTheme();
  const engine = useEngine();
  const { done } = n;
  const finish = () => void (done === 'kit' ? kitChecked(db) : done && engine?.removeItem(done.fix));
  return (
    <>
      <Button label={n.go} color={t.fire} onPress={() => (n.href ? router.push(n.href as Href) : finish())} />
      {!!done && !!n.href && <Button label="This is done" color="#ffffff22" onPress={finish} />}
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-around', columnGap: 16 }}>
        <TextButton label="Not now" spoken={`Not now: ${n.title}. It comes back in two weeks`} onPress={() => void putOffNext(db, n.key)} />
        {n.all && <TextButton label={n.all.label} onPress={() => router.push(n.all!.href as Href)} />}
      </View>
    </>
  );
}

/** Why this is here. With an arrow when it opens the whole list of steps. */
function Why({ n }: { n: Next }) {
  const opens = !!n.all && !n.step;
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
      {!n.step && <Ionicons name={`${n.icon}-outline`} size={20} color="#fff" />}
      <Text style={{ flexShrink: 1, color: '#fff', fontSize: 15, fontWeight: opens ? '700' : '400' }}>{n.label}</Text>
      {opens && <Ionicons name="chevron-forward" size={18} color="#fff" />}
    </View>
  );
}

/** Nothing to do is good news. */
function ClearWords({ practisedAt }: { practisedAt: number }) {
  return (
    <>
      <Text accessibilityRole="header" style={TITLE}>Nothing to do right now</Text>
      <Text style={DETAIL}>{practisedAt ? `Next practice: around ${month(practisedAt + PRACTISE_EVERY)}` : 'Something new will show up here when it is time'}</Text>
    </>
  );
}
function ClearButtons({ putOff }: { putOff: number }) {
  const db = useSQLiteContext();
  return putOff > 0 && <TextButton label="Show what I put off" onPress={() => void bringBack(db)} />;
}

export function TextButton({ label, spoken = label, onPress }: { label: string; spoken?: string; onPress: () => void }) {
  return (
    <Pressable onPress={onPress} accessibilityRole="button" accessibilityLabel={spoken} style={({ pressed }) => ({ minHeight: 44, alignItems: 'center', justifyContent: 'center', opacity: pressed ? 0.6 : 1 })}>
      <Text style={{ color: '#fff', fontSize: 16, fontWeight: '700', textAlign: 'center' }}>{label}</Text>
    </Pressable>
  );
}
