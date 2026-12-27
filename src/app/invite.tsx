// Invite people to a group: choose how. Each way has its own page.
import { useLocalSearchParams } from 'expo-router';
import { Links } from '../components/List';
import { Page } from '../components/Page';
import { getGroup, useQuery } from '../db';

export default function Invite() {
  const { group: id } = useLocalSearchParams<{ group: string }>();
  const { group } = useQuery((d) => getGroup(d, id), { group: null, members: [] }, id);
  if (!group) return null;
  return (
    <Page title={`Invite to ${group.name}`} sub={group.type}>
      <Links rows={[
        { href: `/invite-in-person?group=${id}`, icon: 'qr-code-outline', title: 'Invite in person', detail: 'They scan a code on your phone' },
        { href: `/invite-distance?group=${id}`, icon: 'paper-plane-outline', title: 'Invite from a distance', detail: 'Send a text or a link, or read out a code' },
        { href: `/invite-poster?group=${id}`, icon: 'print-outline', title: 'Print a poster', detail: 'For a door or a notice board' },
      ]} />
    </Page>
  );
}
