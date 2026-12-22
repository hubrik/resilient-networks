// Everyone I would want to reach, with a search box.
import { router } from 'expo-router';
import { Finder } from '../components/Finder';
import { LockGate } from '../components/LockGate';
import { Page } from '../components/Page';
import { Button, P } from '../components/ui';
import { CIRCLES } from '../content/recover';
import { getPeople, useQuery, type Person } from '../db';
import { getSharedGroups, type SharedGroup } from '../db/shared';
import { byCircle, personRow } from '../lib/people';
import { useTheme } from '../lib/theme';

const add = () => router.push('/person/new?pick=1');

export default function MyPeople() {
  return <Page title="My people" action={{ icon: 'add', label: 'Add a person', onPress: add }}><LockGate><Body /></LockGate></Page>;
}

function Body() {
  const t = useTheme();
  const people = useQuery(getPeople, null as Person[] | null);
  const shared = useQuery(getSharedGroups, [] as SharedGroup[]);
  if (!people) return null;
  if (!people.length) return (
    <>
      <P>Who would you want to reach in an emergency? Start with someone at home and someone who lives far away.</P>
      <Button label="Add from my contacts" color={t.fire} onPress={add} />
    </>
  );
  const part = (local: boolean) => people.filter((p) => (p.circle === 'resources') === local).sort(byCircle).map((p) => personRow(p, t, shared));
  return <Finder label="Search my people" parts={[{ rows: part(false) }, { title: CIRCLES.resources, rows: part(true) }]} />;
}
