// One group: what needs you, and four choices that each open their own page (group-part.tsx).
// Until setup is finished or put off, an organizer sees only setup, and anything that cannot wait.
import { router, useLocalSearchParams } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { View } from 'react-native';
import { DrillCards } from '../../components/DrillCard';
import { LeaveGroup } from '../../components/LeaveGroup';
import { Links, type LinkRow } from '../../components/List';
import { LockGate } from '../../components/LockGate';
import { Page } from '../../components/Page';
import { Tile, Tiles } from '../../components/Tile';
import { Button, Card, H, P, Progress } from '../../components/ui';
import { getGroup, getSetting, setSetting, useQuery, type Group } from '../../db';
import { getGroupFaces } from '../../lib/faces';
import { joinError } from '../../lib/invites';
import { useGroupParts } from '../../lib/groupparts';
import { useTheme } from '../../lib/theme';
import { purposeOf } from '../../lib/core/setup.ts';

export default function GroupScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { group } = useQuery((d) => getGroup(d, id), { group: null, members: [] }, id);
  const face = useQuery(async (d) => (await getGroupFaces(d, id))[id], undefined as string | undefined, id);
  if (!group) return <Page title="Group"><P>This group is not on this phone.</P></Page>;
  return (
    <Page title={group.name} sub={group.type} face={face} action={{ icon: 'settings-outline', label: 'Group settings', onPress: () => router.push(`/group-settings?group=${id}`) }}>
      <LockGate><GroupBody id={id} /></LockGate>
    </Page>
  );
}

function GroupBody({ id }: { id: string }) {
  const t = useTheme();
  const db = useSQLiteContext();
  const parts = useGroupParts(id);
  const failed = useQuery((d) => joinError(d, id), null, id);
  const later = useQuery((d) => getSetting<string[]>(d, 'setupLater', []), []);
  const welcomed = useQuery((d) => getSetting<string[]>(d, 'welcomed', []), []);
  if (!parts) return null;
  const { roster: { group, organizer, active, lines, hidden }, work, news, on, urgent, inviteFirst } = parts;
  if (!group) return null;

  const purpose = purposeOf(group, work.work.rows);
  // "Not now" opens the whole page, where setup is under Work together.
  const offered = work.setup && work.organizer && work.next && !later.includes(id) ? work.next : null;
  // The yearly check waits until setup is done or put off.
  const others = parts.others.filter((r) => !offered || r.key !== 'yearly');
  const needsYou: LinkRow[] = urgent.length + others.length <= 2 || others.length === 1 ? [...urgent, ...others]
    : [...urgent, ...(others.length ? [{ href: parts.needs, icon: 'notifications-outline', title: `${others.length} ${urgent.length ? 'more ' : ''}things need you`, detail: others.slice(0, 2).map((r) => r.title).join(', ') } as LinkRow] : [])];

  return (
    <>
      {!!failed && <Card><P>{failed.error}</P></Card>}
      {group.state === 'joining' && !failed && <Card><P>You will finish joining as soon as you have a connection. Nothing else to do.</P></Card>}
      {group.state === 'pending' && <Card><P>An organizer needs to confirm you. You will see the group here once they do.</P></Card>}
      {group.state === 'left' && <Card><P>You are no longer in this group. If that is a surprise, ask an organizer to invite you again.</P></Card>}
      {!offered && !!purpose && <P>{purpose}</P>}
      {needsYou.length > 0 && <Links rows={needsYou} />}
      {on && !work.organizer && group.created_at > work.now - 14 * 86400_000 && !welcomed.includes(id) && (
        <Welcome runBy={active.filter((m) => m.role === 'organizer' && !m.me).map((m) => m.name || 'An organizer')} group={group} meeting={news.next} onDone={() => void setSetting(db, 'welcomed', [...welcomed, id])} />
      )}
      {parts.seesPeople && <DrillCards only={id} />}

      {on && hidden && !offered && <Card><P>In this group, only organizers see check-ins. Yours reach them if you leave sharing on.</P></Card>}

      {offered && (
        <Card style={{ gap: 10 }}>
          <H size={20}>Set up this group</H>
          <Progress done={work.done} total={work.steps.length} />
          <P mute size={14}>{work.done} of {work.steps.length} steps done</P>
          <View style={{ gap: 2, paddingVertical: 4 }}>
            <P mute size={14}>Next step, about {offered.step.minutes} min</P>
            <H size={17}>{offered.step.title}</H>
            <P>{offered.step.summary}</P>
          </View>
          <Button label={offered.p.done ? 'Continue' : 'Start'} color={t.fire} onPress={() => router.push(`/setup-step?group=${id}&step=${offered.step.id}`)} />
          <Button label="See all steps" icon="list-outline" ghost onPress={() => router.push(`/setup?group=${id}`)} />
          <Button label="Not now" ghost onPress={() => void setSetting(db, 'setupLater', [...later, id])} />
        </Card>
      )}
      {!offered && inviteFirst && <Button label="Invite people" icon="person-add-outline" onPress={() => router.push(`/invite?group=${id}`)} />}
      {!offered && organizer && !hidden && !lines.length && <Button label="Add someone without a smartphone" ghost onPress={() => router.push(`/paper?group=${id}`)} />}
      {!offered && parts.choices.length > 0 && <Tiles>{parts.choices.map(({ part, ...c }) => <Tile key={part} {...c} />)}</Tiles>}
      {group.state === 'left' && <LeaveGroup group={group} />}
    </>
  );
}

/** For someone who just joined: who runs this, what others see, and one useful thing to do first. */
function Welcome({ runBy, group, meeting, onDone }: { runBy: string[]; group: Group; meeting: boolean; onDone: () => void }) {
  const first = meeting ? { label: 'See the next meeting', href: `/meetings?group=${group.id}` as const }
    : group.broadcast ? { label: 'Read the news', href: `/news?group=${group.id}` as const }
      : group.kind === 'Family' ? { label: 'See where we meet', href: `/places?group=${group.id}` as const }
        : { label: 'Add something you can do', href: `/board?group=${group.id}&tab=skill` as const };
  return (
    <Card style={{ gap: 10 }}>
      <H size={20}>Welcome</H>
      {runBy.length > 0 && <P>{runBy.slice(0, 3).join(', ')} {runBy.length === 1 ? 'runs' : 'run'} this group.</P>}
      <P>{group.broadcast ? 'Only organizers see your name and your check-ins.' : 'Everyone here sees your name, and your check-ins if you share them.'} You can stop sharing check-ins in the settings, at the top.</P>
      <Button label={first.label} onPress={() => { onDone(); router.push(first.href); }} />
      <Button label="Got it" ghost onPress={onDone} />
    </Card>
  );
}
