// Everyone I would want to reach, with a search box.
import { router } from 'expo-router';
import { Finder } from '../components/Finder';
import { LockGate } from '../components/LockGate';
import { Page } from '../components/Page';
import { Button, P } from '../components/ui';
import { CIRCLES, type Circle } from '../content/recover';
import { getPeople, useQuery, type Person } from '../db';
import { getSharedGroups, type SharedGroup } from '../db/shared';
import { getFaces } from '../lib/faces';
import { personRow } from '../lib/people';
import { useTheme } from '../lib/theme';

const add = () => router.push('/person/new?pick=1');

export default function MyPeople() {
  return <Page title="My people" action={{ icon: 'add', label: 'Add a person', onPress: add }}><LockGate><Body /></LockGate></Page>;
}

function Body() {
  const t = useTheme();
  const people = useQuery(getPeople, null as Person[] | null);
  const shared = useQuery(getSharedGroups, [] as SharedGroup[]);
  const faces = useQuery((d) => getFaces(d), {} as Record<string, string>);
  if (!people) return null;
  if (!people.length) return (
    <>
      <P>Who would you want to reach in an emergency? Start with someone at home and someone who lives far away.</P>
      <Button label="Add from my contacts" color={t.fire} onPress={add} />
    </>
  );
  const parts = (Object.keys(CIRCLES) as Circle[])
    .map((c) => ({ title: CIRCLES[c], rows: people.filter((p) => p.circle === c).map((p) => personRow(p, t, shared, faces[p.id])) }))
    .filter((x) => x.rows.length);
  // One heading over everyone says nothing.
  return <Finder label="Search my people" parts={parts.length > 1 ? parts : [{ rows: parts[0].rows }]} />;
}
