// "Are you okay?" One tap answers for every group.
import { useSQLiteContext } from 'expo-sqlite';
import { Text, View } from 'react-native';
import { getUnanswered, useQuery } from '../db';
import { enqueue } from '../lib/outbox';
import { useTheme } from '../lib/theme';
import { Button } from './ui';

export function RollcallPrompt() {
  const db = useSQLiteContext();
  const t = useTheme();
  const open = useQuery(getUnanswered, []);
  if (!open.length) return null;
  return (
    <View style={{ backgroundColor: t.lake, borderRadius: 20, padding: 16, gap: 10 }} accessibilityLiveRegion="polite">
      <Text style={{ color: '#fff', fontSize: 22, fontWeight: '800' }}>Are you okay?</Text>
      <Text style={{ color: '#fff' }}>{open.map((r) => r.name).join(' and ')} {open.length > 1 ? 'are' : 'is'} checking on everyone. Your answer goes to every group you share your status with.</Text>
      <View style={{ flexDirection: 'row', gap: 10 }}>
        <Button label="I'm safe" color={t.safe} style={{ flex: 1 }} onPress={() => void enqueue(db, 'checkin', "I'm safe.")} />
        <Button label="I need help" color={t.red} style={{ flex: 1 }} onPress={() => void enqueue(db, 'help', 'I need help.')} />
      </View>
    </View>
  );
}
