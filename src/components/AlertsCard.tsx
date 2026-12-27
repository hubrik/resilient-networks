// Official alerts: what is active, large on the home screen, and one row for when nothing is.
import { router } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { Pressable, Text, View } from 'react-native';
import { getSetting, setSetting, useQuery } from '../db';
import { useAlerts } from '../lib/alerts';
import { coversWhat, isEvacuation, touches } from '../lib/core/alerts.ts';
import { enqueue } from '../lib/outbox';
import { useTheme } from '../lib/theme';
import { LeaveHome } from './LeaveHome';
import type { LinkRow } from './List';
import { when } from '../lib/when';
import { Button, Card, P } from './ui';

/** The row for when nothing is active. `unsure` when the last check did not work. */
export function useQuietAlerts(): { unsure: boolean; row: LinkRow } | null {
  const { alerts, sources, region } = useAlerts();
  if (!sources.length || alerts.length) return null;
  const unsure = sources.some((s) => s.failed || !s.at);
  const at = Math.min(...sources.map((s) => s.at));
  return { unsure, row: {
    href: '/alerts', icon: unsure ? 'alert-circle-outline' : 'shield-checkmark-outline',
    title: unsure ? 'Official alerts could not be checked' : 'No official alerts found',
    detail: `${region}${at ? `, checked ${when(at)}` : ''}`,
  } };
}

export function AlertsCard() {
  const db = useSQLiteContext();
  const t = useTheme();
  const { alerts, sources } = useAlerts();
  const answered = useQuery((d) => getSetting<string[]>(d, 'alertAnswered', []), []);
  const top = alerts[0];
  if (!sources.length || !top) return null;
  // Ask once per evacuation order or alert that covers where this phone is.
  const ask = alerts.find((a) => a.here && isEvacuation(a) && !answered.includes(a.id));
  const answer = (kind: 'checkin' | 'help') => {
    void enqueue(db, kind, kind === 'checkin' ? "I'm safe." : 'I need help.');
    void setSetting(db, 'alertAnswered', [...answered, ask!.id].slice(-50));
  };
  const red = top.level === 'order' || (touches(top) && top.level === 'alert');
  return (
    <Card style={{ borderWidth: 2, borderColor: red ? t.red : t.fire }}>
      <Pressable onPress={() => router.push('/alerts')} accessibilityRole="button" style={{ gap: 4 }}>
        <Text style={{ color: red ? t.redText : t.fireText, fontWeight: '800' }}>{coversWhat(top) ?? 'Official alert in your region'}</Text>
        <Text style={{ color: t.ink, fontWeight: '800', fontSize: 18 }}>{top.title}</Text>
        <P mute size={14}>{top.agency}{alerts.length > 1 ? ` · ${alerts.length - 1} more` : ''} · Tap to read</P>
        <LeaveHome a={top} />
      </Pressable>
      {ask && (
        <>
          <P>Are you okay? Your answer goes to every group you share your status with.</P>
          <View style={{ flexDirection: 'row', gap: 10 }}>
            <Button label="I'm safe" color={t.safe} style={{ flex: 1 }} onPress={() => answer('checkin')} />
            <Button label="I need help" color={t.red} style={{ flex: 1 }} onPress={() => answer('help')} />
          </View>
        </>
      )}
    </Card>
  );
}
