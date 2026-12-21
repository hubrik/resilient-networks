import { Pressable, Text, View } from 'react-native';
import type { Person } from '../db';
import { useTheme } from '../lib/theme';
import { Card, P } from './ui';

/** A status without its time can mislead: "Safe" last month says nothing about today. */
export const when = (ms: number) => new Date(ms).toLocaleString(undefined, { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' });

export function PersonRow({ p, onPress }: { p: Person; onPress?: () => void }) {
  const t = useTheme();
  const label = p.status === 'safe' ? 'Safe' : p.status === 'help' ? 'Needs help' : 'No word yet';
  const bg = p.status === 'safe' ? '#caecc8' : p.status === 'help' ? '#f9bebe' : t.line;
  const fg = p.status === 'safe' ? '#0b4d2c' : p.status === 'help' ? '#6b0d0d' : t.mute;
  return (
    <Pressable onPress={onPress} disabled={!onPress} accessibilityRole={onPress ? 'button' : undefined}>
      <Card style={{ flexDirection: 'row', alignItems: 'center', gap: 10, padding: 10 }}>
        <View style={{ width: 40, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center', backgroundColor: p.circle === 'resources' ? t.fire : t.lake2 }}>
          <Text style={{ color: '#fff', fontWeight: '700' }}>{p.name.slice(0, 1).toUpperCase()}</Text>
        </View>
        <View style={{ flex: 1 }}>
          <Text style={{ fontWeight: '700', color: t.ink }}>{p.name}</Text>
          <P mute size={13}>{[p.role, p.i_check_on ? 'you check on them' : '', p.no_phone ? 'no smartphone' : '', p.remote_user ? 'connected' : '', p.status !== 'unknown' && p.status_at ? when(p.status_at) : ''].filter(Boolean).join(' · ')}</P>
        </View>
        {p.circle !== 'resources' && (
          <View style={{ backgroundColor: bg, borderRadius: 999, paddingHorizontal: 10, paddingVertical: 3 }}>
            <Text style={{ color: fg, fontSize: 13, fontWeight: '700' }}>{label}</Text>
          </View>
        )}
      </Card>
    </Pressable>
  );
}
