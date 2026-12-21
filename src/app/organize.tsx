// Bringing a neighbourhood together: a project of seven steps for the person who starts it.
import { router } from 'expo-router';
import { Pressable, Text, View } from 'react-native';
import { Page } from '../components/Page';
import { Card, P } from '../components/ui';
import { ORGANIZE } from '../content/organize';
import { progress } from '../content/steps';
import { getAnswers, useQuery } from '../db';
import { useTheme } from '../lib/theme';

export default function Organize() {
  const t = useTheme();
  const answers = useQuery(getAnswers, {});
  const done = ORGANIZE.filter((s) => progress(s, answers).complete).length;
  return (
    <Page title="Organize your neighbourhood" sub={`${done} of ${ORGANIZE.length} steps done`}>
      <P>One step at a time: meet, look out for each other, and share skills, food and supplies.</P>
      {ORGANIZE.map((s, i) => {
        const pr = progress(s, answers);
        return (
          <Pressable key={s.id} onPress={() => router.push(`/step/${s.id}`)} accessibilityRole="button">
            <Card style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
              <View style={{ width: 36, height: 36, borderRadius: 18, alignItems: 'center', justifyContent: 'center', backgroundColor: pr.complete ? t.safe : t.card, borderWidth: 2, borderColor: pr.complete ? t.safe : pr.done ? t.fire : t.line }}>
                <Text style={{ fontWeight: '700', color: pr.complete ? '#fff' : t.ink }}>{pr.complete ? '✓' : i + 1}</Text>
              </View>
              <View style={{ flex: 1 }}>
                <Text style={{ fontWeight: '700', color: t.ink }}>{s.title}</Text>
                <P mute size={14}>{pr.complete ? 'Done' : pr.done ? `${pr.done} of ${pr.total} done` : s.summary}</P>
              </View>
            </Card>
          </Pressable>
        );
      })}
    </Page>
  );
}
