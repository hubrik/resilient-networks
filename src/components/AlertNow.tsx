// The official alert that matters most here, above the wildfire answers: what it says, who said it, and
// how old it is. It informs the choice and never makes it. Emergency opens without the app lock, so the
// names of saved places are left out while the lock is on.
import { Text, View } from 'react-native';
import { getSetting, useQuery } from '../db';
import type { AlertState } from '../lib/alerts';
import { coversWhat, isEvacuation, touches } from '../lib/core/alerts.ts';
import { useTheme } from '../lib/theme';
import { when } from '../lib/when';
import { Status } from './EmergencyKit';
import { LeaveHome } from './LeaveHome';

const SOURCE = 'evac';
/** What to read aloud with the question, too. */
export function alertNow({ alerts, sources }: AlertState, secret: boolean) {
  const source = sources.find((s) => s.key === SOURCE);
  if (!source) return null;
  const all = alerts.filter(isEvacuation);
  const mine = all.filter(touches);
  const top = mine[0] ?? all[0];
  return { source, top, others: all.length - 1, title: top && (coversWhat(top, secret) ?? `Evacuation ${top.level === 'order' ? 'Order' : 'Alert'} in your region`) };
}
export const useSecret = () => useQuery((d) => getSetting(d, 'appLock', false), true);

export function AlertNow({ now, practice }: { now: NonNullable<ReturnType<typeof alertNow>>; practice: boolean }) {
  const t = useTheme();
  const { source, top, others, title } = now;
  if (!top) {
    return source.failed || !source.at ? <Status icon="alert-circle">Official alerts could not be checked. Go by what you see, local radio and officials.</Status> : null;
  }
  const red = top.level === 'order' || touches(top);
  return (
    <View accessible style={{ borderRadius: 20, borderWidth: 2, borderColor: red ? t.red : t.fire, backgroundColor: t.bg, padding: 16, gap: 4 }}>
      {practice && <Text style={{ color: t.ink, fontWeight: '700' }}>This alert is real, not part of the practice.</Text>}
      <Text style={{ color: red ? t.redText : t.fireText, fontSize: 19, lineHeight: 25, fontWeight: '800' }}>{title}</Text>
      <Text style={{ color: t.ink, fontSize: 16, lineHeight: 22 }}>{`${top.title}. ${top.agency}`}</Text>
      <LeaveHome a={top} />
      {!touches(top) && <Text style={{ color: t.ink, fontSize: 16, lineHeight: 22 }}>Check if it includes you.</Text>}
      <Text style={{ color: t.mute, fontSize: 14, lineHeight: 20 }}>
        {[others > 0 && `${others} more in your region.`, source.failed ? `The last check did not work. This is from ${when(source.at)}.` : `Checked ${when(source.at)}.`].filter(Boolean).join(' ')}
      </Text>
    </View>
  );
}
