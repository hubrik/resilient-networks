// Invite people to a group: choose how, or open an invitation that still works.
import { useLocalSearchParams } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { confirmKey, invitation, useConfirmFirst } from '../components/Invite';
import { Links } from '../components/List';
import { LockGate } from '../components/LockGate';
import { Page, Toggle } from '../components/Page';
import { H } from '../components/ui';
import { getGroup, getInvites, setSetting, useQuery, type Invite as Row } from '../db';
import { titleOf, wayOf } from '../lib/core/invite.ts';

const ICON = { person: 'qr-code-outline', distance: 'paper-plane-outline', poster: 'print-outline' } as const;

export default function Invite() {
  const { group: id } = useLocalSearchParams<{ group: string }>();
  const { group } = useQuery((d) => getGroup(d, id), { group: null, members: [] }, id);
  const db = useSQLiteContext();
  const confirm = useConfirmFirst(id, group?.kind);
  const invites = useQuery((d) => getInvites(d, id), [] as Row[], id);
  if (!group) return null;
  return (
    <Page title={`Invite to ${group.name}`} sub={group.type}>
      <Links rows={[
        { href: `/invite-in-person?group=${id}`, icon: ICON.person, title: 'Invite in person', detail: 'They scan a code on your phone' },
        { href: `/invite-distance?group=${id}`, icon: ICON.distance, title: 'Invite from a distance', detail: 'Send a text or a link, or read out a code' },
        { href: `/invite-poster?group=${id}`, icon: ICON.poster, title: 'Print a poster', detail: 'For a door or a notice board' },
      ]} />
      {confirm !== null && (
        <Toggle label="I confirm each person first" value={confirm} onChange={(v) => void setSetting(db, confirmKey(id), v)}
          hint={`${confirm ? 'People who join wait until an organizer says yes.' : 'Anyone with an invitation joins right away.'}${invites.length ? ' Changing this is for new invitations only.' : ''}`} />
      )}
      {invites.length > 0 && (
        <LockGate>
          <H size={17}>Invitations that still work</H>
          <Links rows={invites.map((i) => ({
            key: i.id, href: invitation(i.id), icon: ICON[wayOf(i)], title: titleOf(i),
            detail: `${i.used ? `${i.used} joined` : 'Nobody has joined yet'} · Until ${new Date(i.expires_at).toLocaleDateString(undefined, { month: 'short', day: 'numeric' })}`,
          }))} />
        </LockGate>
      )}
    </Page>
  );
}
