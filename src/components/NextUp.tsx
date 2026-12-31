// What to do next on Home: only the most important thing.
import Ionicons from '@expo/vector-icons/Ionicons';
import { router, type Href } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { Pressable, Text, View } from 'react-native';
import { PRACTISE_EVERY, type Next, type Nexts } from '../lib/core/next.ts';
import { bringBack, kitChecked, putOffNext } from '../lib/next';
import { useEngine } from '../lib/sync';
import { useTheme } from '../lib/theme';
import { litBy, Rings, RingsKey } from './Rings';
import { Button, Card, H, P } from './ui';

const month = (at: number) => new Date(at).toLocaleDateString(undefined, { month: 'long', year: 'numeric' });

export function NextUp({ found }: { found: Nexts & { steps: number } }) {
  const { list: [top], putOff, practisedAt } = found;
  return top ? <TopCard n={top} found={found} /> : <AllClear putOff={putOff} practisedAt={practisedAt} />;
}

function TopCard({ n, found: { steps, stepsDone, levels } }: { n: Next; found: Nexts & { steps: number } }) {
  const db = useSQLiteContext();
  const t = useTheme();
  const engine = useEngine();
  const { done } = n;
  const finish = () => void (done === 'kit' ? kitChecked(db) : done && engine?.removeItem(done.fix));
  return (
    <View style={{ borderRadius: 20, overflow: 'hidden', backgroundColor: n.level ? t.lake2 : t.lake }}>
      <View style={{ padding: 18, paddingBottom: n.level ? 4 : 10, gap: 6 }}>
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
      {n.level && <Rings lit={litBy(steps ? stepsDone / steps : 0, levels)} width="72%" />}
      <View style={{ backgroundColor: t.lake, padding: 18, paddingTop: n.level ? 8 : 4, paddingBottom: 8, gap: 8 }}>
        {n.level && <RingsKey steps={steps} stepsDone={stepsDone} levels={levels} now={n.level} />}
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

export function TextButton({ label, spoken = label, onPress }: { label: string; spoken?: string; onPress: () => void }) {
  return (
    <Pressable onPress={onPress} accessibilityRole="button" accessibilityLabel={spoken} style={({ pressed }) => ({ minHeight: 44, alignItems: 'center', justifyContent: 'center', opacity: pressed ? 0.6 : 1 })}>
      <Text style={{ color: '#fff', fontSize: 16, fontWeight: '700', textAlign: 'center' }}>{label}</Text>
    </Pressable>
  );
}
