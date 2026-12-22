// Numbered steps, each opening its own page, with a tick once it is done.
import { router } from 'expo-router';
import { Pressable, Text, View } from 'react-native';
import { progress, type Answers, type Step } from '../content/steps';
import { useTheme } from '../lib/theme';
import { Card, P } from './ui';

export function StepList({ steps, answers }: { steps: Step[]; answers: Record<string, Answers> }) {
  const t = useTheme();
  return steps.map((s, i) => {
    const pr = progress(s, answers);
    return (
      <Pressable key={s.id} onPress={() => router.push(`/step/${s.id}`)} accessibilityRole="button">
        <Card style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
          <View style={{ width: 36, height: 36, borderRadius: 18, alignItems: 'center', justifyContent: 'center', backgroundColor: pr.complete ? t.safe : t.card, borderWidth: 2, borderColor: pr.complete ? t.safe : pr.done ? t.fire : t.line }}>
            <Text style={{ fontWeight: '700', color: pr.complete ? '#fff' : t.ink }}>{pr.complete ? '✓' : i + 1}</Text>
          </View>
          <View style={{ flex: 1 }}>
            <Text style={{ fontWeight: '700', color: t.ink }}>{s.title}</Text>
            <P mute size={14}>{pr.complete ? 'Done' : pr.done ? `${pr.done} of ${pr.total} done` : `${s.summary}. ${s.minutes} min`}</P>
          </View>
        </Card>
      </Pressable>
    );
  });
}
