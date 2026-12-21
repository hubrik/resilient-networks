// A practice running in one of this person's groups. It must never be
// mistaken for the real thing, so it says PRACTICE and its answers go nowhere else.
import { router } from 'expo-router';
import { Text, View } from 'react-native';
import { SCENARIOS } from '../content/scenarios';
import { getShared, useQuery } from '../db';
import { drillAnswers, openDrill } from '../lib/core/together.ts';
import { useEngine } from '../lib/sync';
import { useTheme } from '../lib/theme';
import { useNow } from './LateCard';
import { Button, Card, P } from './ui';

export function DrillCards({ only }: { only?: string }) {
  const t = useTheme();
  const engine = useEngine();
  const now = useNow();
  const items = useQuery((d) => getShared(d, 'drill', 'drillin'), []);
  if (!engine) return null;
  const groups = only ? [only] : [...new Set(items.map((i) => i.group_id))];
  return groups.map((g) => {
    const d = openDrill(items, g, now);
    const s = SCENARIOS.find((x) => x.id === d?.data.scenario);
    if (!d || !s) return null;
    const m = s.moments[Math.min(d.data.moment ?? 0, s.moments.length - 1)];
    const mine = drillAnswers(items, d.id)[''];
    const say = (status: 'safe' | 'help') => {
      const old = items.find((i) => i.kind === 'drillin' && !i.owner && i.data.drill === d.id);
      void engine.saveItem(g, 'drillin', { drill: d.id, status }, old?.id);
    };
    return (
      <Card key={d.id} style={{ borderWidth: 3, borderStyle: 'dashed', borderColor: t.lakeText }}>
        <Text style={{ color: t.lakeText, fontWeight: '800' }}>PRACTICE, not real · {d.group}</Text>
        <Text style={{ color: t.ink, fontWeight: '800', fontSize: 18 }} accessibilityLiveRegion="polite">{m.text}</Text>
        <P>{m.ask}</P>
        {mine && <P mute size={14}>Your practice answer: {mine === 'safe' ? 'safe' : 'need help'}. It reaches the organizer when this phone has a connection.</P>}
        <View style={{ flexDirection: 'row', gap: 10 }}>
          <Button label="Practice: safe" color={t.safe} style={{ flex: 1 }} onPress={() => say('safe')} />
          <Button label="Practice: help" color={t.red} style={{ flex: 1 }} onPress={() => say('help')} />
        </View>
        <Button ghost label="Open the guide (practice)" onPress={() => router.push(`/emergency?practice=1&start=${s.tree}`)} />
        {d.role === 'organizer' && <Button ghost label="Run this practice" onPress={() => router.push(`/practice?group=${g}`)} />}
        <P mute size={14}>If something real happens, use the red Emergency button or call 911.</P>
      </Card>
    );
  });
}
