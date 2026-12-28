// The groups one person is in, as far as this phone knows.
import { useLocalSearchParams } from 'expo-router';
import { Links } from '../components/List';
import { LockGate } from '../components/LockGate';
import { Page } from '../components/Page';
import { P } from '../components/ui';
import { getPeople, useQuery } from '../db';
import { getSharedGroups, type SharedGroup } from '../db/shared';
import { getGroupFaces } from '../lib/faces';

export default function PersonGroups() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const person = useQuery(getPeople, []).find((p) => p.id === id);
  const groups = useQuery(getSharedGroups, null as SharedGroup[] | null)?.filter((g) => g.person === id);
  const faces = useQuery((d) => getGroupFaces(d), {} as Record<string, string>);
  return (
    <Page title="Groups you share" sub={person?.name}>
      <LockGate>
        {!!person && !!groups && (groups.length ? (
          <>
            <Links rows={groups.map((g) => ({ key: g.id, href: `/group/${g.id}`, title: g.name, detail: g.type, face: { name: g.name, src: faces[g.id], square: true } }))} />
            <P mute size={14}>Only groups you are in too. You cannot see their other groups.</P>
          </>
        ) : person.remote_user ? (
          <P>{`You and ${person.name} do not share a group that shows its members to you.`}</P>
        ) : (
          <>
            <P>{`Your phone is not connected to ${person.name}’s, so the app cannot tell which groups you share.`}</P>
            {!person.no_phone && <Links rows={[{ href: `/connect?from=${id}`, icon: 'phone-portrait-outline', title: 'Connect in person', detail: 'When you are together' }]} />}
          </>
        ))}
      </LockGate>
    </Page>
  );
}
