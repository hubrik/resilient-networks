// What to do next on Home: the most important thing large, and a few more below it.
import Ionicons from '@expo/vector-icons/Ionicons';
import { router, type Href } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { Pressable, Text, View } from 'react-native';
import Svg, { Circle, G, Path, Polyline } from 'react-native-svg';
import { useQuery } from '../db';
import { PRACTISE_EVERY, type Next } from '../lib/core/next.ts';
import { bringBack, getNext, kitChecked, putOffNext } from '../lib/next';
import { useEngine } from '../lib/sync';
import { useTheme } from '../lib/theme';
import { Links, type LinkRow } from './List';
import { Button, Card, H, P } from './ui';

/** How many are offered under the main one. */
const MORE = 3;
const month = (at: number) => new Date(at).toLocaleDateString(undefined, { month: 'long', year: 'numeric' });

/** `also` is a row that is always at the bottom. */
export function NextUp({ also }: { also: LinkRow }) {
  // Nothing is drawn until it is worked out, so that Home never shows one thing and then another.
  const found = useQuery(getNext, null);
  if (!found) return null;
  const { list, putOff, steps, stepsDone, practisedAt } = found;
  const [top, ...rest] = list;
  // A promise with no page of its own waits for its turn in the large card.
  const more = rest.filter((n) => n.href).slice(0, MORE);
  return (
    <>
      {top ? <TopCard n={top} steps={steps} stepsDone={stepsDone} /> : <AllClear putOff={putOff} practisedAt={practisedAt} />}
      {more.length > 0 && (
        <View style={{ gap: 8 }}>
          <H size={17}>Also worth doing</H>
          <Links rows={more.map((n) => ({ key: n.key, href: n.href as Href, icon: `${n.icon}-outline` as const, title: n.title, detail: n.label }))} />
        </View>
      )}
      <Links
        rows={[
          ...(top?.step ? [] : [{ href: '/steps', icon: 'checkmark-circle-outline', title: 'Getting ready', detail: stepsDone === steps ? `All ${steps} steps done` : `${stepsDone} of ${steps} steps done` } as LinkRow]),
          also,
        ]}
      />
    </>
  );
}

function TopCard({ n, steps, stepsDone }: { n: Next; steps: number; stepsDone: number }) {
  const db = useSQLiteContext();
  const t = useTheme();
  const engine = useEngine();
  const { done } = n;
  const finish = () => void (done === 'kit' ? kitChecked(db) : done && engine?.removeItem(done.fix));
  return (
    <View style={{ borderRadius: 20, overflow: 'hidden', backgroundColor: n.step ? t.lake2 : t.lake }}>
      <View style={{ padding: 18, paddingBottom: n.step ? 4 : 10, gap: 6 }}>
        {n.all && !n.step ? (
          <Pressable
            onPress={() => router.push(n.all!.href as Href)} accessibilityRole="button" accessibilityLabel={`${n.label}. See all steps`}
            style={({ pressed }) => ({ minHeight: 44, marginVertical: -10, justifyContent: 'center', opacity: pressed ? 0.6 : 1 })}
          >
            <Why n={n} />
          </Pressable>
        ) : <Why n={n} />}
        <Text accessibilityRole="header" style={{ color: '#fff', fontSize: 25, lineHeight: 30, fontWeight: '800' }}>{n.title}</Text>
        <Text style={{ color: '#fff', fontSize: 16, lineHeight: 22 }}>{n.detail}</Text>
      </View>
      {n.step && <Trail pct={steps ? stepsDone / steps : 0} />}
      <View style={{ backgroundColor: t.lake, padding: 18, paddingTop: n.step ? 10 : 4, paddingBottom: 8, gap: 8 }}>
        <Button label={n.go} color={t.fire} onPress={() => (n.href ? router.push(n.href as Href) : finish())} />
        {!!done && !!n.href && <Button label="This is done" color="#ffffff22" onPress={finish} />}
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-around', columnGap: 16 }}>
          <TextButton label="Not now" spoken={`Not now: ${n.title}. It comes back in two weeks`} onPress={() => void putOffNext(db, n.key)} />
          {n.all && <TextButton label={n.all.label} onPress={() => router.push(n.all!.href as Href)} />}
        </View>
      </View>
    </View>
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

/** Nothing to do is good news, and small. */
function AllClear({ putOff, practisedAt }: { putOff: number; practisedAt: number }) {
  const db = useSQLiteContext();
  const t = useTheme();
  return (
    <Card style={{ gap: 10 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 14 }}>
        <Ionicons name="checkmark-circle" size={28} color={t.safeText} />
        <View style={{ flex: 1, gap: 2 }}>
          <H size={18}>Nothing to do right now</H>
          <P mute size={14}>{practisedAt ? `Next practice: around ${month(practisedAt + PRACTISE_EVERY)}` : 'Something new will show up here when it is time'}</P>
        </View>
      </View>
      {putOff > 0 && <Button ghost label="Show what I put off" onPress={() => void bringBack(db)} />}
    </Card>
  );
}

/** From the lake to the summit. The hills are drawn twice as high and pressed flat, to keep the card short. */
const TRAIL = [[40, 115], [150, 102], [70, 87], [190, 75], [120, 59], [230, 47], [262, 26]];

function Trail({ pct }: { pct: number }) {
  const seg = pct * (TRAIL.length - 1);
  const i = Math.min(TRAIL.length - 2, Math.floor(seg));
  const f = seg - i;
  const x = TRAIL[i][0] + (TRAIL[i + 1][0] - TRAIL[i][0]) * f;
  const y = TRAIL[i][1] + (TRAIL[i + 1][1] - TRAIL[i][1]) * f;
  const walked = [...TRAIL.slice(0, i + 1), [x, y]].map((p) => p.join(',')).join(' ');
  return (
    <Svg viewBox="0 0 400 125" width="100%" style={{ aspectRatio: 400 / 125 }}>
      <G transform="scale(1 0.5)">
        <Path d="M0 250V150l90-70 60 40 112-90 80 70 58-30v180z" fill="#0c3a5b" />
        <Path d="M262 30l26 22-12-3-14 10-12-9-14 4z" fill="#e8f1f7" />
        <Path d="M0 250v-20c90 10 180-8 260 0s110-6 140-2v22z" fill="#2b7fb4" />
      </G>
      <Polyline points={TRAIL.map((p) => p.join(',')).join(' ')} fill="none" stroke="#ffffff55" strokeWidth={3} strokeDasharray="6 6" />
      <Polyline points={walked} fill="none" stroke="#ff5a1f" strokeWidth={4} strokeLinecap="round" />
      <Circle cx={x} cy={y} r={9} fill="#ff5a1f" stroke="#fff" strokeWidth={3} />
    </Svg>
  );
}

export function TextButton({ label, spoken = label, onPress }: { label: string; spoken?: string; onPress: () => void }) {
  return (
    <Pressable onPress={onPress} accessibilityRole="button" accessibilityLabel={spoken} style={({ pressed }) => ({ minHeight: 44, alignItems: 'center', justifyContent: 'center', opacity: pressed ? 0.6 : 1 })}>
      <Text style={{ color: '#fff', fontSize: 16, fontWeight: '700', textAlign: 'center' }}>{label}</Text>
    </Pressable>
  );
}
