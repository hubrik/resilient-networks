// Prepare: a guided path, one next step at a time.
import Ionicons from '@expo/vector-icons/Ionicons';
import { Redirect, router } from 'expo-router';
import { Pressable, Text, View } from 'react-native';
import Svg, { Circle, Path, Polyline } from 'react-native-svg';
import { Card, H, P, Screen } from '../components/ui';
import { progress } from '../content/steps';
import { getAnswers, useQuery } from '../db';
import { useRegion } from '../lib/region';
import { useTheme } from '../lib/theme';

const TRAIL = [[40, 230], [150, 205], [70, 175], [190, 150], [120, 118], [230, 95], [262, 52]];

function Trail({ pct }: { pct: number }) {
  const seg = pct * (TRAIL.length - 1);
  const i = Math.min(TRAIL.length - 2, Math.floor(seg));
  const f = seg - i;
  const x = TRAIL[i][0] + (TRAIL[i + 1][0] - TRAIL[i][0]) * f;
  const y = TRAIL[i][1] + (TRAIL[i + 1][1] - TRAIL[i][1]) * f;
  const walked = [...TRAIL.slice(0, i + 1), [x, y]].map((p) => p.join(',')).join(' ');
  return (
    <Svg viewBox="0 0 400 250" preserveAspectRatio="xMidYMax slice" style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0 }}>
      <Path d="M0 250V150l90-70 60 40 112-90 80 70 58-30v180z" fill="#0c3a5b" />
      <Path d="M262 30l26 22-12-3-14 10-12-9-14 4z" fill="#e8f1f7" />
      <Path d="M0 250v-20c90 10 180-8 260 0s110-6 140-2v22z" fill="#2b7fb4" />
      <Polyline points={TRAIL.map((p) => p.join(',')).join(' ')} fill="none" stroke="#ffffff55" strokeWidth={3} strokeDasharray="6 6" />
      <Polyline points={walked} fill="none" stroke="#ff5a1f" strokeWidth={4} strokeLinecap="round" />
      <Circle cx={x} cy={y} r={9} fill="#ff5a1f" stroke="#fff" strokeWidth={3} />
    </Svg>
  );
}

export default function Prepare() {
  const t = useTheme();
  const answers = useQuery(getAnswers, {});
  const region = useRegion();
  const STEPS = region.steps;
  const states = STEPS.map((s) => ({ s, p: progress(s, answers) }));
  const done = states.filter((x) => x.p.complete).length;
  const next = states.find((x) => !x.p.complete);
  const pct = done / STEPS.length;

  if (region.ready && !region.id) return <Redirect href="/region?welcome=1" />;

  return (
    <Screen>
      <Pressable
        onPress={() => router.push('/region')}
        accessibilityRole="button"
        accessibilityLabel={`Guidance for ${region.name}. Change region`}
        style={{ flexDirection: 'row', alignItems: 'center', gap: 6, minHeight: 44, marginVertical: -8 }}
      >
        <Ionicons name="location" size={18} color={t.lake} />
        <Text style={{ flex: 1, color: t.ink }} numberOfLines={1}>
          <Text style={{ fontWeight: '700' }}>{region.name}</Text>
          {region.auto ? ' · following your location' : ''}
        </Text>
        <Text style={{ color: t.lake, fontWeight: '700' }}>Change</Text>
      </Pressable>
      <View style={{ height: 240, borderRadius: 20, overflow: 'hidden', backgroundColor: t.lake2, padding: 18 }}>
        <Trail pct={pct} />
        <View style={{ maxWidth: '62%' }}>
          <Text style={{ color: '#fff', opacity: 0.9 }}>Your readiness</Text>
          <Text style={{ color: '#fff', fontSize: 28, fontWeight: '800' }}>{done === STEPS.length ? 'Summit reached' : `${Math.round(pct * 100)}% ready`}</Text>
          <Text style={{ color: '#fff', opacity: 0.9 }}>
            {done === 0 ? `${STEPS.length} short steps. Start with two minutes.` : done < STEPS.length ? `${done} of ${STEPS.length} steps done. Keep climbing.` : "You're ready. Check your kit each spring."}
          </Text>
        </View>
      </View>

      {next && (
        <Pressable
          onPress={() => router.push(`/step/${next.s.id}`)}
          accessibilityRole="button"
          style={({ pressed }) => ({ backgroundColor: t.fire, borderRadius: 20, padding: 16, gap: 6, transform: [{ scale: pressed ? 0.98 : 1 }] })}
        >
          <Text style={{ color: '#fff', opacity: 0.9 }}>Next up, about {next.s.minutes} min</Text>
          <Text style={{ color: '#fff', fontSize: 22, fontWeight: '800' }}>{next.s.title}</Text>
          <Text style={{ color: '#fff' }}>{next.s.summary}</Text>
          <View style={{ alignSelf: 'flex-start', backgroundColor: '#fff', borderRadius: 999, paddingHorizontal: 16, paddingVertical: 8, marginTop: 4 }}>
            <Text style={{ color: t.fire, fontWeight: '700' }}>{next.p.done ? 'Continue' : 'Start'}</Text>
          </View>
        </Pressable>
      )}

      <H>Your path</H>
      {states.map(({ s, p }, i) => (
        <Pressable key={s.id} onPress={() => router.push(`/step/${s.id}`)} accessibilityRole="button">
          <Card style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
            <View
              style={{
                width: 40, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center', borderWidth: 2,
                borderColor: p.complete ? t.safe : p.done ? t.fire : t.line, backgroundColor: p.complete ? t.safe : t.card,
              }}
            >
              <Text style={{ fontWeight: '700', color: p.complete ? '#fff' : p.done ? t.fire : t.ink }}>{p.complete ? '✓' : i + 1}</Text>
            </View>
            <View style={{ flex: 1 }}>
              <Text style={{ fontWeight: '700', fontSize: 16, color: t.ink }}>{s.title}</Text>
              <P mute size={14}>{p.complete ? 'Done' : p.done ? `${p.done} of ${p.total} done` : s.summary}</P>
            </View>
            <P mute size={13}>{s.minutes} min</P>
          </Card>
        </Pressable>
      ))}
    </Screen>
  );
}
