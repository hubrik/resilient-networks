// Official alerts, word for word, with who said it and when it was checked.
import { useSQLiteContext } from 'expo-sqlite';
import { useState } from 'react';
import { Pressable, Text } from 'react-native';
import { Page } from '../components/Page';
import { when } from '../lib/when';
import { LeaveHome } from '../components/LeaveHome';
import { Links } from '../components/List';
import { Card, H, LinkButton, P, useOnline } from '../components/ui';
import { useQuery } from '../db';
import { checkAlerts, useAlerts } from '../lib/alerts';
import { coversWhat } from '../lib/core/alerts.ts';
import { getSpots } from '../lib/spots';
import { useTheme } from '../lib/theme';

export default function Alerts() {
  const db = useSQLiteContext();
  const t = useTheme();
  const online = useOnline();
  const { alerts, sources, region } = useAlerts();
  const [open, setOpen] = useState<string | null>(null);
  const noHome = useQuery(async (d) => !(await getSpots(d)).some((s) => s.mine), false);
  const [busy, setBusy] = useState(false);
  const check = async () => {
    setBusy(true);
    await checkAlerts(db);
    setBusy(false);
  };
  // The details are at the bottom, so anything that makes the list old is also said here.
  const state = !sources.length ? '' : busy ? 'Checking...' : !online ? 'No connection: showing what is saved' : sources.some((s) => s.failed) ? 'The last check did not fully work' : '';
  return (
    <Page title="Official alerts" sub={[region, state].filter(Boolean).join('. ')} action={sources.length ? { icon: 'refresh', label: 'Check again', onPress: check, busy, disabled: !online } : undefined}>
      {!sources.length && <P>There is no alert feed for this region yet. Check your local government and radio.</P>}
      {alerts.map((a) => (
        <Card key={a.id} style={{ borderLeftWidth: 5, borderLeftColor: a.level === 'order' ? t.red : a.level === 'alert' ? t.fire : t.line }}>
          <Pressable onPress={() => setOpen(open === a.id ? null : a.id)} accessibilityRole="button" accessibilityState={{ expanded: open === a.id }} style={{ gap: 4, minHeight: 44 }}>
            {!!coversWhat(a) && <Text style={{ color: t.redText, fontWeight: '800' }}>{coversWhat(a)}</Text>}
            <H size={17}>{a.title}</H>
            <P mute size={14}>{a.agency}{a.at ? `, updated ${when(a.at)}` : ''}</P>
            {open === a.id || a.level === 'order' ? <P>{a.text}</P> : <P mute size={14}>Tap to read</P>}
            <LeaveHome a={a} />
          </Pressable>
        </Card>
      ))}
      {sources.some((s) => s.at && !s.failed) && !alerts.length && <P>These sources listed nothing active for {region} when last checked.</P>}
      {noHome && sources.length > 0 && <Links rows={[{ href: '/new-place?type=home', icon: 'home-outline', title: 'Save your home on the map', detail: 'Then this page says when an alert covers it' }]} />}
      <P>This list can miss things. Follow local radio and officials, and leave if you feel unsafe, even with no alert here.</P>
      {sources.some((s) => s.name.startsWith('BC')) && <LinkButton link={{ label: 'EmergencyInfoBC', url: 'https://www.emergencyinfobc.gov.bc.ca/' }} />}
      {sources.map((s) => (
        <P key={s.name} mute={!s.failed} size={14}>
          {s.name}: {!s.at ? 'not checked yet' : `checked ${when(s.at)}`}{s.failed ? '. The last try did not work, so this may be out of date.' : ''}
        </P>
      ))}
      <P mute size={13}>Alerts come straight from the agencies and are shown unchanged. The app asks about the whole region, not where you are or what you saved. Your phone works out what covers you. Contains information licensed under the Open Government Licence - British Columbia. Weather data: Environment and Climate Change Canada.</P>
    </Page>
  );
}
