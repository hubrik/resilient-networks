// The one thing someone said they would change after a practice or an event.
import { Text } from 'react-native';
import { getItems, useQuery } from '../db';
import { useEngine } from '../lib/sync';
import { useTheme } from '../lib/theme';
import { Button, Card } from './ui';

export function Fixes() {
  const t = useTheme();
  const engine = useEngine();
  const items = useQuery((d) => getItems(d, '', 'fix'), []);
  return items.slice(0, 3).map((i) => (
    <Card key={i.id}>
      <Text style={{ color: t.fireText, fontWeight: '800' }}>You said you would change</Text>
      <Text style={{ color: t.ink, fontSize: 17, fontWeight: '700' }}>{i.data.what}</Text>
      <Button ghost label="Done" onPress={() => void engine?.removeItem(i.id)} />
    </Card>
  ));
}
