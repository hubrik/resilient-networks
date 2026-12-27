// The way in to organizing a neighbourhood: opens the group it belongs to, or starts one.
import { Redirect, router } from 'expo-router';
import { Links } from '../components/List';
import { Page } from '../components/Page';
import { Button, P } from '../components/ui';
import { SETUPS } from '../content/setup';
import { getGroups, useQuery, type Group } from '../db';

export default function Organize() {
  const groups = useQuery<Group[] | null>(getGroups, null);
  if (!groups) return <Page title="Organize your neighbourhood"><P mute>One moment…</P></Page>;
  const mine = groups.filter((g) => g.kind === 'Neighbourhood' && (g.state === 'local' || (g.state === 'active' && g.role === 'organizer')));
  if (mine.length === 1) return <Redirect href={`/setup?group=${mine[0].id}`} />;
  if (mine.length) return (
    <Page title="Organize your neighbourhood">
      <P>Which one?</P>
      <Links rows={mine.map((g) => ({ key: g.id, href: `/setup?group=${g.id}`, icon: 'people-outline', title: g.name, detail: g.type }))} />
    </Page>
  );
  return (
    <Page title="Organize your neighbourhood">
      <P>{`${SETUPS.Neighbourhood!.steps.length} steps, one at a time: meet, look out for each other, and share skills, food and supplies.`}</P>
      <P>It starts with a group. Others can help you organize it, and you all see the same progress.</P>
      <Button label="Start a neighbourhood group" onPress={() => router.replace('/new-group?kind=Neighbourhood')} />
      <P mute size={14}>Did some of the steps before? You can bring them into the group.</P>
    </Page>
  );
}
