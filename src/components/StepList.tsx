// Numbered steps, each opening its own page, with a tick once it is done.
import { router, type Href } from 'expo-router';
import { Pressable, Text, View } from 'react-native';
import { progress, type Answers, type Seen, type Step } from '../content/steps';
import { useTheme } from '../lib/theme';
import { Card, P } from './ui';

export function StepList({ steps, answers, seen }: { steps: Step[]; answers: Record<string, Answers>; seen: Seen[] }) {
  return steps.map((s, i) => <StepRow key={s.id} n={i + 1} href={`/step/${s.id}`} step={s} p={progress(s, answers, seen)} />);
}

export function StepRow({ n, href, step, p }: { n: number; href: Href; step: Pick<Step, 'title' | 'summary' | 'minutes'>; p: { done: number; total: number; complete: boolean; stale?: boolean } }) {
  const t = useTheme();
  const detail = p.complete ? 'Done' : p.stale ? 'Time to check this again' : p.done ? `${p.done} of ${p.total} done` : `${step.summary}. ${step.minutes} min`;
  return (
    <Pressable onPress={() => router.push(href)} accessibilityRole="button" accessibilityLabel={`Step ${n}. ${step.title}. ${detail}`}>
      <Card style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
        <View style={{ width: 36, height: 36, borderRadius: 18, alignItems: 'center', justifyContent: 'center', backgroundColor: p.complete ? t.safe : t.card, borderWidth: 2, borderColor: p.complete ? t.safe : p.done ? t.fire : t.line }}>
          <Text style={{ fontWeight: '700', color: p.complete ? '#fff' : t.ink }}>{p.complete ? '✓' : n}</Text>
        </View>
        <View style={{ flex: 1 }}>
          <Text style={{ fontWeight: '700', color: t.ink }}>{step.title}</Text>
          <P mute size={14}>{detail}</P>
        </View>
      </Card>
    </Pressable>
  );
}
