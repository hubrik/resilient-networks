// Every group I am in, with a search box.
import { router } from 'expo-router';
import { Finder } from '../components/Finder';
import { LockGate } from '../components/LockGate';
import { Page } from '../components/Page';
import { Button, P } from '../components/ui';
import { useQuery } from '../db';
import { getGroupRows, groupRow, type GroupRow } from '../lib/roster';
import { useTheme } from '../lib/theme';

export default function Groups() {
  return <Page title="Groups" action={{ icon: 'add', label: 'Join or start a group', onPress: () => router.push('/add') }}><LockGate><Body /></LockGate></Page>;
}

function Body() {
  const t = useTheme();
  const groups = useQuery(getGroupRows, null as GroupRow[] | null);
  if (!groups) return null;
  if (!groups.length) return (
    <>
      <P>A group is your family, your street or your community, checking on each other.</P>
      <Button label="Join or start a group" color={t.fire} onPress={() => router.push('/add')} />
    </>
  );
  return <Finder label="Search my groups" parts={[{ rows: groups.map((g) => ({ ...groupRow(g, t), find: `${g.name} ${g.kind}` })) }]} />;
}
