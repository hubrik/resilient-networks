// Which steps these are: for someone at home, close by, away or on the road. It can always be corrected,
// and nobody has to answer it to see steps.
import { useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import { coversWhat, isEvacuation, reaches } from '../lib/core/alerts.ts';
import type { Where } from '../lib/core/where.ts';
import type { AlertState } from '../lib/alerts';
import type { WhereNow } from '../lib/where';
import { useTheme } from '../lib/theme';
import { when } from '../lib/when';
import { Status } from './EmergencyKit';
import { Button, Chip } from './ui';

const PLACE: Record<Where, string> = { home: 'at home', close: 'close to home', away: 'away from home', road: 'on the road' };
const CHOICES: [Where, string][] = [['home', 'At home'], ['close', 'Close to home'], ['away', 'Away from home'], ['road', 'On the road']];

/** `quick` is for a fire that is here: one line, so that nothing comes before the steps. */
export function WhereLine({ now, quick }: { now: WhereNow; quick: boolean }) {
  const t = useTheme();
  const [open, setOpen] = useState(false);
  const { where, moved } = now;
  const asking = open || (!where && !moved && !quick);
  const text = moved ? `You seem to be ${PLACE[moved]} now.` : where ? `You ${now.bySelf ? 'are' : 'seem to be'} ${PLACE[where]}.` : asking ? 'Where are you?' : 'These steps are for someone at home.';
  const link = (label: string, spoken: string, onPress: () => void) => (
    <Pressable onPress={onPress} accessibilityRole="button" accessibilityLabel={spoken} hitSlop={8} style={{ minHeight: 44, justifyContent: 'center' }}>
      <Text style={{ color: t.lakeText, fontSize: 16, fontWeight: '700', textDecorationLine: 'underline' }}>{label}</Text>
    </Pressable>
  );
  return (
    <View style={{ gap: 8 }}>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', columnGap: 14 }}>
        <Text style={{ flexShrink: 1, color: t.ink, fontSize: 16, lineHeight: 22, fontWeight: '600' }}>{text}</Text>
        {!!moved && link('Update the steps', `Show the steps for someone ${PLACE[moved]}`, () => { setOpen(false); now.follow(); })}
        {!asking && link(where || moved ? 'Change' : 'I am somewhere else', 'Change where you are', () => setOpen(true))}
      </View>
      {asking && (
        <>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
            {CHOICES.map(([w, label]) => <Chip key={w} label={label} on={where === w} onPress={() => { now.say(w); setOpen(false); }} />)}
          </View>
          {!where && <Text style={{ color: t.mute, fontSize: 14, lineHeight: 20 }}>You can skip this. The steps below are for someone at home.</Text>}
        </>
      )}
    </View>
  );
}

const HOUR = 3600_000;
/**
 * You and your home are two questions: is this spot in an Order, and is home? It only ever makes the steps
 * more urgent. `onOrder` is missing on the Order's own screen.
 */
export function OrderLine({ now, alerts: { alerts, sources }, practice, onOrder }: { now: WhereNow; alerts: AlertState; practice: boolean; onOrder?: () => void }) {
  const t = useTheme();
  const [opened] = useState(() => Date.now());
  const source = sources.find((s) => s.key === 'evac');
  if (!source) return null;
  const { spot, homes } = now;
  const orders = alerts.filter((a) => isEvacuation(a) && a.level === 'order').map((a) => ({ ...a, here: spot && reaches(a, spot), places: a.places.filter((p) => p.mine) }));
  const here = orders.find((a) => a.here);
  const home = orders.find((a) => a.places.length);
  const old = source.failed || source.at < opened - HOUR;
  if (!here && !home) return onOrder && old ? <Status icon="alert-circle">{`We can’t tell if there is an Order here. ${source.at ? `Alerts were last checked ${when(source.at)}.` : 'Alerts could not be checked.'} Follow local radio and officials.`}</Status> : null;
  // Two Orders can each cover one of them.
  const title = coversWhat({ ...(here ?? home)!, here: here?.here ?? null, places: home?.places ?? [] });
  const todo = here && home ? 'Leave now, from where you are. If you are not at home, do not go back for anything.' : here ? 'Leave now, from where you are.' : 'If you are at home, leave now. If you are away, do not go back.';
  return (
    <View style={{ borderRadius: 20, borderWidth: 2, borderColor: t.red, backgroundColor: t.bg, padding: 16, gap: 6 }}>
      {practice && <Text style={{ color: t.ink, fontWeight: '700' }}>This alert is real, not part of the practice.</Text>}
      <Text style={{ color: t.redText, fontSize: 19, lineHeight: 25, fontWeight: '800' }}>{title}</Text>
      <Text style={{ color: t.ink, fontSize: 16, lineHeight: 22 }}>{todo}</Text>
      {!!here && !home && homes.length > 0 && !old && <Text style={{ color: t.ink, fontSize: 16, lineHeight: 22 }}>{`Your home was not in the Order area when alerts were checked, ${when(source.at)}.`}</Text>}
      {(!!home || !homes.length || old) && <Text style={{ color: t.mute, fontSize: 14 }}>{`Checked ${when(source.at)}.`}</Text>}
      {onOrder && <Button label="What to do in an Order" icon="exit" color={t.red} onPress={onOrder} />}
    </View>
  );
}
