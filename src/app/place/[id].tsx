// One place: how far, which way, how to get there, and who uses it for what.
import { router, useLocalSearchParams } from 'expo-router';
import { Text, View } from 'react-native';
import { Links } from '../../components/List';
import { close, Confirm, Page } from '../../components/Page';
import { away, typeName } from '../../components/PlaceInfo';
import { hasFit, PlaceFit } from '../../components/PlaceFit';
import { PlaceUses } from '../../components/PlaceUses';
import { Button, Card, P } from '../../components/ui';
import { getGroup, getItem, useQuery } from '../../db';
import { useAlerts } from '../../lib/alerts';
import { coversWhat } from '../../lib/core/alerts.ts';
import { DANGERS } from '../../lib/core/goto.ts';
import { bearing, valid } from '../../lib/core/geo.ts';
import { everyday } from '../../lib/core/places.ts';
import { useHere } from '../../lib/here';
import { useEngine } from '../../lib/sync';
import { useTheme } from '../../lib/theme';
import { openMap } from '../../lib/whereabouts';
import { named } from '../../lib/core/kind.ts';

export default function PlaceScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const t = useTheme();
  const engine = useEngine();
  const i = useQuery((d) => getItem(d, id), null, id);
  const { group } = useQuery((d) => getGroup(d, i?.group_id ?? ''), { group: null, members: [] }, i?.group_id);
  const { here, heading, allowed, ask } = useHere();
  if (!i || !valid(i.data)) return <Page title="Place"><P>This place is no longer here.</P></Page>;
  const p = { lat: i.data.lat, lon: i.data.lon };
  const far = away(here, i);
  const turn = here && far !== 'you are here' ? bearing(here, p) : null;
  const canChange = !!engine && (!i.group_id || group?.role === 'organizer');
  const unfit = DANGERS.filter(([k]) => i.data.unfit?.includes(k)).map(([, label]) => label.toLowerCase());
  const goodFor = [i.data.far && 'For when you cannot stay near home.', unfit.length > 0 && `Not a good place in: ${unfit.join(', ')}.`].filter(Boolean);
  return (
    <Page title={i.data.what} sub={i.group_id ? named(group) : 'Only on this phone'}>
      <Card style={{ alignItems: 'center', gap: 6, paddingVertical: 20 }}>
        {turn !== null && (
          <Text accessible={false} style={{ fontSize: 64, lineHeight: 76, fontWeight: '800', color: i.data.type === 'hazard' ? t.redText : t.lakeText, transform: [{ rotate: `${turn - (heading ?? 0)}deg` }] }}>↑</Text>
        )}
        {!!far && <Text accessibilityRole="header" style={{ fontSize: 25, fontWeight: '800', color: t.ink, textAlign: 'center' }}>{far === 'you are here' ? 'You are here' : far}</Text>}
        <View><P mute>{typeName(i.data.type)}</P></View>
        {allowed === false && <Button label="Show how far it is" ghost onPress={ask} />}
        {allowed && !here && <P mute size={14}>Finding where you are. Outside, this takes a few seconds.</P>}
        {turn !== null && heading === null && <P mute size={13}>The arrow points as if the top of your phone faces north.</P>}
      </Card>
      {hasFit(i.data.type) && (canChange
        ? <Card><PlaceFit type={i.data.type} fit={i.data} onChange={(fit) => void engine.saveItem(i.group_id, 'place', { ...i.data, ...fit }, i.id)} /></Card>
        : goodFor.length > 0 && <P>{goodFor.join(' ')}</P>)}
      {!!i.data.detail && <P>{i.data.detail}</P>}
      <Button label="Open in maps" onPress={() => openMap(p.lat, p.lon, i.data.what)} />
      {canChange && <Button label="Edit location" ghost onPress={() => router.push(`/move-place?id=${i.id}`)} />}
      {everyday(i.data.type) ? <Covered id={i.id} /> : <PlaceUses place={i} />}
      {canChange && <Confirm label="Remove" sure={i.group_id ? `Remove “${i.data.what}” for everyone in the group?` : `Remove “${i.data.what}”?`} onConfirm={() => { void engine.removeItem(i.id); close(); }} />}
    </Page>
  );
}

/** What official alerts say about an everyday place. No alert is never put as good news: the list can miss things. */
function Covered({ id }: { id: string }) {
  const t = useTheme();
  const { alerts, sources } = useAlerts();
  const mine = alerts.flatMap((a) => {
    const places = a.places.filter((p) => p.id === id);
    return places.length ? [{ a, says: coversWhat({ ...a, here: null, places })! }] : [];
  });
  if (!sources.length) return null;
  return mine.length > 0
    ? <Links rows={mine.map(({ a, says }) => ({ key: a.id, href: '/alerts', icon: 'warning-outline', title: a.title, detail: says, tone: t.redText }))} />
    : <P mute size={14}>Official alerts are checked against this spot while the app is open. The Home screen says so when one covers it.</P>;
}
