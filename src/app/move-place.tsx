// Move a place, or make its spot more precise: choose the spot, then see how far it moves before saving.
import { useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Text } from 'react-native';
import { close, Page } from '../components/Page';
import { Button, Card, P } from '../components/ui';
import { WhereIsIt } from '../components/WhereIsIt';
import { getGroup, getItem, useQuery } from '../db';
import { movedBy, showPoint, valid, type Point } from '../lib/core/geo.ts';
import { useEngine } from '../lib/sync';
import { useTheme } from '../lib/theme';

export default function MovePlace() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const t = useTheme();
  const engine = useEngine();
  const i = useQuery((d) => getItem(d, id), undefined, id);
  const { group } = useQuery((d) => getGroup(d, i?.group_id ?? ''), { group: null, members: [] }, i?.group_id);
  const [to, setTo] = useState<Point | null>(null);
  // Where the pin was left, so that going back to the map does not lose it.
  const [last, setLast] = useState<Point | null>(null);
  if (i === undefined || !engine || (i?.group_id && !group)) return <Page title="Edit location">{null}</Page>;
  if (!i || i.kind !== 'place' || !valid(i.data)) return <Page title="Edit location"><P>This place is no longer here.</P></Page>;
  if (i.group_id && group?.role !== 'organizer') return <Page title="Edit location"><P>Only organizers can move this place.</P></Page>;
  const from = { lat: i.data.lat, lon: i.data.lon };
  if (!to) return <WhereIsIt title="Edit location" from={last ?? from} onPick={(p) => { setLast(p); setTo(p); }} />;
  const moved = movedBy(from, to);
  return (
    <Page title={moved ? 'Move it here?' : 'Same spot'} sub={i.data.what} onClose={() => setTo(null)}>
      <Card>
        <Text accessibilityRole="header" style={{ fontSize: 22, fontWeight: '800', color: t.ink }}>{moved ? `Moves ${moved}` : 'It is already there'}</Text>
        <P mute size={14}>{showPoint(to)}</P>
      </Card>
      {!!moved && !!i.group_id && <P>{`Everyone in ${group?.name} will see the new spot. They get no alert, so tell them if it matters.`}</P>}
      {moved ? (
        <Button label="Save new location" color={t.fire} onPress={async () => {
          await engine.saveItem(i.group_id, 'place', { ...i.data, lat: to.lat, lon: to.lon }, i.id);
          close();
        }} />
      ) : <Button label="Done" onPress={close} />}
      <Button label="Choose a different spot" ghost onPress={() => setTo(null)} />
    </Page>
  );
}
