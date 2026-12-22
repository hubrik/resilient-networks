// One group: what needs you, how everyone is, one main thing to do, and a row for everything else.
import Ionicons from '@expo/vector-icons/Ionicons';
import { router, useLocalSearchParams } from 'expo-router';
import { Pressable, Text, View } from 'react-native';
import { DrillCards } from '../../components/DrillCard';
import { LeaveGroup } from '../../components/LeaveGroup';
import { Links, type LinkRow } from '../../components/List';
import { LockGate } from '../../components/LockGate';
import { useNews } from '../../components/Notices';
import { Page } from '../../components/Page';
import { when } from '../../lib/when';
import { Button, Card, H, P } from '../../components/ui';
import { getGroup, useQuery } from '../../db';
import { joinError } from '../../lib/invites';
import { useRoster, type Look } from '../../lib/roster';
import { syncConfigured, useEngine } from '../../lib/sync';
import { useTheme } from '../../lib/theme';
import { useWork } from '../../lib/todo';

export default function GroupScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { group } = useQuery((d) => getGroup(d, id), { group: null, members: [] }, id);
  if (!group) return <Page title="Group"><P>This group is not on this phone.</P></Page>;
  return (
    <Page title={group.name} sub={group.kind} action={{ icon: 'settings-outline', label: 'Group settings', onPress: () => router.push(`/group-settings?group=${id}`) }}>
      <LockGate><GroupBody id={id} /></LockGate>
    </Page>
  );
}

function GroupBody({ id }: { id: string }) {
  const engine = useEngine();
  const { group, live, organizer, active, lines, late, pending, count, hidden } = useRoster(id);
  const failed = useQuery((d) => joinError(d, id), null, id);
  const work = useWork(id);
  const news = useNews(id);
  if (!group) return null;

  const { rollcall } = live;
  const on = group.state === 'active';
  const everyone = `/everyone?group=${id}` as const;
  const alone = !lines.length && !pending.length;
  const canInvite = (group.state === 'local' || organizer) && !!engine && syncConfigured();
  const inviteFirst = canInvite && alone;
  const { setup, next } = work;
  const todo = work.todos.filter((x) => !x.done);
  const mine = todo.filter((x) => x.mine).length;

  const needsYou: LinkRow[] = !on || !engine || hidden ? [] : [
    ...(organizer && pending.length ? [{ href: everyone, icon: 'person-add-outline', title: pending.length === 1 ? `${pending[0].name || 'Someone'} would like to join` : `${pending.length} people would like to join`, detail: 'Confirm that you know them' } as LinkRow] : []),
    ...lines.filter((l) => late[l.id]).map((l): LinkRow => ({ href: everyone, icon: 'time-outline', title: `${l.name} has not checked in`, detail: `Planned to by ${when(late[l.id].due)}` })),
    ...active.filter((m) => m.keys_changed && !m.me && !m.blocked).map((m): LinkRow => ({ href: everyone, icon: 'phone-portrait-outline', title: `${m.name || 'Someone'} has a new phone`, detail: 'Check that it is really them' })),
  ];

  const rows: LinkRow[] = [
    ...(on ? [
      { href: `/news?group=${id}`, icon: 'chatbox-ellipses-outline', title: group.broadcast ? 'News' : 'News and meetings', detail: news.summary },
      { href: `/places?group=${id}`, icon: 'location-outline', title: 'Places', detail: 'Where to meet, shelter and water' },
    ] as LinkRow[] : []),
    ...((on || group.state === 'local') && !group.broadcast ? [{ href: `/todo?group=${id}`, icon: 'checkbox-outline', title: 'To do', detail: mine ? `${mine} for you` : todo.length ? `${todo.length} to do` : 'Share out what needs doing' } as LinkRow] : []),
    ...(on && !group.broadcast ? [{ href: `/board?group=${id}`, icon: 'hand-left-outline', title: 'Skills and supplies', detail: 'Who can help, and what we share' } as LinkRow] : []),
    ...(group.state !== 'left' ? [{ href: `/practice?group=${id}`, icon: 'flag-outline', title: 'Practice', detail: 'Try a scenario together' } as LinkRow] : []),
    // Organizers have the next step as a card. Everyone else, and a group that has finished, finds setup here.
    ...(setup && (on || work.organizer) && !(work.organizer && next) ? [{ href: `/setup?group=${id}`, icon: 'people-outline', title: setup.title, detail: next ? `${work.done} of ${work.steps.length} steps done` : 'All steps done' } as LinkRow] : []),
    ...(canInvite && !inviteFirst ? [{ href: `/invite?group=${id}`, icon: 'add-circle-outline', title: 'Invite people', detail: 'Show a code, or send a link' } as LinkRow] : []),
  ];

  return (
    <>
      {!!failed && <Card><P>{failed.error}</P></Card>}
      {group.state === 'joining' && !failed && <Card><P>You will finish joining as soon as you have a connection. Nothing else to do.</P></Card>}
      {group.state === 'pending' && <Card><P>An organizer needs to confirm you. You will see the group here once they do.</P></Card>}
      {group.state === 'left' && <Card><P>You are no longer in this group. If that is a surprise, ask an organizer to invite you again.</P></Card>}
      {!!group.purpose && <P>{group.purpose}</P>}
      {needsYou.length > 0 && <><H size={17}>Needs you</H><Links rows={needsYou} /></>}
      {on && engine && !hidden && <DrillCards only={id} />}

      {on && engine && !hidden && (
        <>
          <H size={17}>How everyone is</H>
          {lines.length > 0
            ? <Counts count={count} onPress={() => router.push(everyone)} />
            : <P mute>{alone ? 'It is just you so far.' : 'No one else has joined yet.'}</P>}
          {rollcall && (
            <Card>
              <H size={17}>Asking everyone now</H>
              <P size={15}>Started {when(rollcall.started_at)}. Each person answers with one tap.</P>
              {organizer && <Button label="Stop asking" ghost onPress={() => engine.endRollcall(rollcall.id)} />}
            </Card>
          )}
          {organizer && !rollcall && lines.length > 0 && <Button label="Check on everyone" onPress={() => engine.startRollcall(id)} />}
        </>
      )}
      {on && hidden && <Card><P>In a group this size, only organizers see check-ins. Yours reach them if you leave sharing on.</P></Card>}

      {setup && work.organizer && next && (
        <Card style={{ gap: 10 }}>
          <P mute size={14}>Next for this group. {work.done} of {work.steps.length} steps done</P>
          <H size={20}>{next.step.title}</H>
          <P>{next.step.summary}</P>
          <Button label={next.p.done ? 'Continue' : 'Start'} onPress={() => router.push(`/setup-step?group=${id}&step=${next.step.id}`)} />
          <Button label="See all steps" ghost onPress={() => router.push(`/setup?group=${id}`)} />
        </Card>
      )}
      {inviteFirst && <Button label="Invite people" ghost={!!(setup && next)} onPress={() => router.push(`/invite?group=${id}`)} />}
      {organizer && !hidden && !lines.length && <Button label="Add someone without a smartphone" ghost onPress={() => router.push(`/paper?group=${id}`)} />}
      {rows.length > 0 && <Links rows={rows} />}
      {group.state === 'left' && <LeaveGroup group={group} />}
    </>
  );
}

/** The three numbers. Tapping them opens the list of people. */
function Counts({ count, onPress }: { count: (l: Look) => number; onPress: () => void }) {
  const t = useTheme();
  const parts: [Look, string, string][] = [['safe', 'Safe', t.safeText], ['waiting', 'No word yet', t.ink], ['help', count('help') === 1 ? 'Needs help' : 'Need help', t.redText]];
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={`${parts.map(([k, label]) => `${count(k)} ${label.toLowerCase()}`).join(', ')}. See each person`}
      style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', backgroundColor: t.bg, borderRadius: 16, padding: 14, opacity: pressed ? 0.6 : 1 })}
    >
      {parts.map(([k, label, color]) => (
        <View key={k} style={{ flex: 1, alignItems: 'center' }}>
          <Text style={{ fontSize: 28, fontWeight: '800', color: count(k) ? color : t.mute }}>{count(k)}</Text>
          <Text style={{ fontSize: 14, color: t.mute, textAlign: 'center' }}>{label}</Text>
        </View>
      ))}
      <Ionicons name="chevron-forward" size={20} color={t.mute} />
    </Pressable>
  );
}
