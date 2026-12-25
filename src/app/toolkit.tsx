// Toolkit: a question box, and everything that is not needed every day.
import { router } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';
import { Links } from '../components/List';
import { when } from '../lib/when';
import { Screen } from '../components/Screen';
import { Button, Field } from '../components/ui';
import { getRepairs, getSetting, useQuery } from '../db';
import type { MyTimer } from '../lib/core/engine.ts';
import { getPets } from '../lib/pets';
import { useTheme } from '../lib/theme';

export default function Toolkit() {
  const timer = useQuery((d) => getSetting<MyTimer | null>(d, 'timer', null), null);
  const pets = useQuery(getPets, []);
  const broken = useQuery(getRepairs, { list: [], uid: '' }).list.length;
  return (
    <Screen title="Toolkit">
      <AskBox />
      <Links
        rows={[
          { href: '/records', title: 'My records', detail: 'Emergency cards, rescue sheet, documents, kit dates', icon: 'document-text-outline' },
          { href: '/repairs', title: 'Repairs', detail: broken ? `${broken} ${broken === 1 ? 'thing needs' : 'things need'} repair` : 'Keep track of what needs fixing', icon: 'build-outline' },
          { href: '/pets', title: 'Pets', detail: pets.length ? pets.map((p) => p.what).join(', ') : 'Photos and details, ready to share', icon: 'paw-outline' },
          { href: '/timer', title: 'Timed check-in', detail: timer && !timer.done ? `Check in by ${when(timer.due)}` : 'For a drive, a hike or working alone', icon: 'timer-outline' },
          { href: '/practice', title: 'Practice', detail: 'Try a scenario, alone or together', icon: 'flag-outline' },
          { href: '/recover', title: 'After an emergency', detail: 'Recovery steps, damage record, support', icon: 'construct-outline' },
          { href: '/kids', title: "Kids' corner", detail: 'Where we meet, who we call, and a bag of my own', icon: 'happy-outline' },
        ]}
      />
    </Screen>
  );
}

/** Its own component, so typing redraws only this. */
function AskBox() {
  const t = useTheme();
  const [q, setQ] = useState('');
  const ask = () => {
    const v = q.trim();
    setQ('');
    router.push(v ? `/ask?q=${encodeURIComponent(v)}` : '/ask');
  };
  return (
    <View style={{ flexDirection: 'row', alignItems: 'flex-end', gap: 8 }}>
      <View style={{ flex: 1 }}><Field label="Ask a question" value={q} onChangeText={setQ} onSubmitEditing={ask} returnKeyType="send" placeholder="What goes in my kit?" /></View>
      <Button label="Ask" color={t.fire} onPress={ask} />
    </View>
  );
}
