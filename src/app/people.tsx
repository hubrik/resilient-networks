// People: who needs help now, then two ways in, my people and my groups.
import { LateCard } from '../components/LateCard';
import { Links } from '../components/List';
import { LockGate } from '../components/LockGate';
import { RollcallPrompt } from '../components/RollcallPrompt';
import { Screen } from '../components/Screen';
import { Tile, Tiles } from '../components/Tile';
import { H } from '../components/ui';
import { getPeople, useQuery, type Person } from '../db';
import { getFaces } from '../lib/faces';
import { personRow } from '../lib/people';
import { getGroupRows, groupRow, type GroupRow } from '../lib/roster';
import { useTheme } from '../lib/theme';

export default function People() {
  return (
    <Screen title="People" action={{ icon: 'add', label: 'Add or join', href: '/add' }}>
      <RollcallPrompt />
      <LateCard />
      <LockGate><Network /></LockGate>
    </Screen>
  );
}

function Network() {
  const t = useTheme();
  const people = useQuery(getPeople, null as Person[] | null);
  const faces = useQuery((d) => getFaces(d), {} as Record<string, string>);
  const groups = useQuery(getGroupRows, null as GroupRow[] | null);
  if (!people || !groups) return null;
  const urgent = [
    ...people.filter((p) => p.status === 'help').map((p) => personRow(p, t, [], faces[p.id])),
    ...groups.filter((g) => g.look === 'help').map((g) => groupRow(g, t)),
  ];
  const joining = groups.reduce((n, g) => n + g.joining, 0);
  return (
    <>
      {urgent.length > 0 && (
        <>
          <H size={18}>Needs help</H>
          <Links rows={urgent} />
        </>
      )}
      <Tiles>
        <Tile href="/my-people" icon="person-outline" label="My people" n={people.length} note={people.length ? '' : 'Add someone'} />
        <Tile href="/groups" icon="people-outline" label="Groups" n={groups.length} note={!groups.length ? 'Join or start one' : joining ? `${joining} would like to join` : ''} />
      </Tiles>
    </>
  );
}
