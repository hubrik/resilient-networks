// One group: what needs you, how everyone is, one main thing to do, and a row for everything else.
// Until setup is finished or put off, an organizer sees only setup, and anything that cannot wait.
import Ionicons from '@expo/vector-icons/Ionicons';
import { router, useLocalSearchParams } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { Pressable, Text, View } from 'react-native';
import { DrillCards } from '../../components/DrillCard';
import { LeaveGroup } from '../../components/LeaveGroup';
import { Links, type LinkRow } from '../../components/List';
import { LockGate } from '../../components/LockGate';
import { useNews } from '../../components/Notices';
import { Page } from '../../components/Page';
import { when } from '../../lib/when';
import { Button, Card, H, P, Progress } from '../../components/ui';
import { getGroup, getItems, getLinks, getSetting, setSetting, useQuery, type Group } from '../../db';
import { joinError } from '../../lib/invites';
import { useRoster, type Look } from '../../lib/roster';
import { syncConfigured, useEngine } from '../../lib/sync';
import { useTheme } from '../../lib/theme';
import { sideOf } from '../../lib/core/plans.ts';
import { inWords, received, sum } from '../../lib/core/links.ts';
import { purposeOf } from '../../lib/core/setup.ts';
import { yearlyFor } from '../../lib/yearly';
import { useWork } from '../../lib/todo';

export default function GroupScreen() {
  // `all` opens the whole page, for a setup task that is done here.
  const { id, all } = useLocalSearchParams<{ id: string; all?: string }>();
  const { group } = useQuery((d) => getGroup(d, id), { group: null, members: [] }, id);
  if (!group) return <Page title="Group"><P>This group is not on this phone.</P></Page>;
  return (
    <Page title={group.name} sub={group.kind} action={{ icon: 'settings-outline', label: 'Group settings', onPress: () => router.push(`/group-settings?group=${id}`) }}>
      <LockGate><GroupBody id={id} all={!!all} /></LockGate>
    </Page>
  );
}

function GroupBody({ id, all }: { id: string; all: boolean }) {
  const t = useTheme();
  const engine = useEngine();
  const { group, live, organizer, active, lines, late, pending, count, hidden } = useRoster(id);
  const failed = useQuery((d) => joinError(d, id), null, id);
  const work = useWork(id);
  const sent = received(useQuery((d) => getItems(d, id, 'total'), [], id), work.now);
  const links = useQuery((d) => getLinks(d, id), [], id);
  const news = useNews(id);
  const pets = useQuery((d) => getItems(d, id, 'pet'), [], id).length;
  const db = useSQLiteContext();
  const later = useQuery((d) => getSetting<string[]>(d, 'setupLater', []), []);
  const solo = useQuery((d) => getSetting<string[]>(d, 'soloOrganizer', []), []);
  const welcomed = useQuery((d) => getSetting<string[]>(d, 'welcomed', []), []);
  if (!group) return null;

  const { rollcall } = live;
  const on = group.state === 'active';
  const everyone = `/everyone?group=${id}` as const;
  const alone = !lines.length && !pending.length;
  const canInvite = (group.state === 'local' || organizer) && !!engine && syncConfigured();
  const inviteFirst = canInvite && alone;
  const { setup, next } = work;
  const purpose = purposeOf(group, work.work.rows);
  // "Not now" opens the whole page, where setup is the first row.
  const offered = setup && work.organizer && next && !all && !later.includes(id) ? next : null;
  const todo = work.todos.filter((x) => !x.done);
  const mine = todo.filter((x) => x.mine).length;

  const yearly = on && organizer ? yearlyFor(group, work.work.rows, work.now) : null;
  const needsYou: LinkRow[] = !on || !engine || hidden ? [] : [
    ...(offered && news.urgent ? [{ href: `/news?group=${id}`, icon: 'alert-circle-outline', title: 'Urgent news', detail: news.urgent } as LinkRow] : []),
    ...(yearly?.due && !offered ? [{ href: `/yearly?group=${id}`, icon: 'refresh-outline', title: 'Yearly check', detail: 'Ten minutes to see that the plan is still right' } as LinkRow] : []),
    ...(organizer && pending.length ? [{ href: everyone, icon: 'person-add-outline', title: pending.length === 1 ? `${pending[0].name || 'Someone'} would like to join` : `${pending.length} people would like to join`, detail: 'Confirm that you know them' } as LinkRow] : []),
    ...(organizer ? links : []).filter((l) => l.totals && l.larger && l.mine === undefined).map((l): LinkRow => ({ href: `/linked?group=${id}`, icon: 'git-network-outline', title: `Send totals to ${l.larger!.name}?`, detail: 'Another organizer turned this on. Your phone asks you first' })),
    ...lines.filter((l) => late[l.id]).map((l): LinkRow => ({ href: everyone, icon: 'time-outline', title: `${l.name} has not checked in`, detail: `Planned to by ${when(late[l.id].due)}` })),
    ...active.filter((m) => m.keys_changed && !m.me && !m.blocked).map((m): LinkRow => ({ href: everyone, icon: 'phone-portrait-outline', title: `${m.name || 'Someone'} has a new phone`, detail: 'Check that it is really them' })),
  ];

  const setupRow: LinkRow[] = setup && (on || work.organizer) ? [{ href: `/setup?group=${id}`, icon: 'people-outline', title: setup.title, detail: next ? `${work.done} of ${work.steps.length} steps done` : 'All steps done' }] : [];
  const rows: LinkRow[] = [
    ...(work.organizer && next ? setupRow : []),
    ...(on ? [
      { href: `/news?group=${id}`, icon: 'chatbox-ellipses-outline', title: 'News', detail: news.summary },
      ...(group.broadcast ? [] : [{ href: `/meetings?group=${id}`, icon: 'calendar-outline', title: 'Meetings', detail: news.meetings }]),
    ] as LinkRow[] : []),
    ...(on || group.state === 'local' ? [{ href: `/places?group=${id}`, icon: 'location-outline', title: 'Places', detail: 'Where to meet, shelter and water' } as LinkRow] : []),
    ...((on || group.state === 'local') && sideOf(group.kind) ? [{ href: `/plans?group=${id}`, icon: 'map-outline', title: 'Plans', detail: 'What to do in a wildfire and more' } as LinkRow] : []),
    ...((on || group.state === 'local') && (setup || !group.broadcast) ? [{ href: `/todo?group=${id}`, icon: 'checkbox-outline', title: 'To do', detail: mine ? `${mine} for you` : todo.length ? `${todo.length} to do` : 'Share out what needs doing' } as LinkRow] : []),
    ...(on && !group.broadcast ? [{ href: `/board?group=${id}`, icon: 'hand-left-outline', title: 'Skills and supplies', detail: 'Who can help, and what we share' } as LinkRow] : []),
    ...(on && pets ? [{ href: `/pets?group=${id}`, icon: 'paw-outline', title: 'Pets', detail: pets === 1 ? '1 pet, with a photo and who to call' : `${pets} pets, with photos and who to call` } as LinkRow] : []),
    ...(group.state !== 'left' ? [{ href: `/practice?group=${id}`, icon: 'flag-outline', title: 'Practice', detail: 'Try a scenario together' } as LinkRow] : []),
    ...(work.organizer && next ? [] : setupRow),
    ...(on && sent.length && !hidden ? [{ href: `/linked?group=${id}`, icon: 'git-network-outline', title: 'Linked groups', detail: inWords(sum(sent)) } as LinkRow] : []),
    ...(on && organizer && engine ? [{ href: `/room?group=${id}`, icon: 'lock-closed-outline', title: 'Organizers’ room', detail: 'Private notes and drafts. Members cannot read it' } as LinkRow] : []),
    ...(canInvite && !inviteFirst ? [{ href: `/invite?group=${id}`, icon: 'person-add-outline', title: 'Invite people', detail: 'Show a code, or send a link' } as LinkRow] : []),
  ];

  return (
    <>
      {!!failed && <Card><P>{failed.error}</P></Card>}
      {group.state === 'joining' && !failed && <Card><P>You will finish joining as soon as you have a connection. Nothing else to do.</P></Card>}
      {group.state === 'pending' && <Card><P>An organizer needs to confirm you. You will see the group here once they do.</P></Card>}
      {group.state === 'left' && <Card><P>You are no longer in this group. If that is a surprise, ask an organizer to invite you again.</P></Card>}
      {!offered && !!purpose && <P>{purpose}</P>}
      {needsYou.length > 0 && <><H size={17}>Needs you</H><Links rows={needsYou} /></>}
      {on && !work.organizer && group.created_at > work.now - 14 * 86400_000 && !welcomed.includes(id) && (
        <Welcome runBy={active.filter((m) => m.role === 'organizer' && !m.me).map((m) => m.name || 'An organizer')} group={group} meeting={news.next} onDone={() => void setSetting(db, 'welcomed', [...welcomed, id])} />
      )}
      {on && engine && !hidden && <DrillCards only={id} />}

      {on && engine && !hidden && (!offered || !!rollcall || count('help') > 0) && (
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
      {!offered && on && organizer && active.length >= 3 && active.filter((m) => m.role === 'organizer').length === 1 && !solo.includes(id) && (
        <Card style={{ gap: 10 }}>
          <H size={17}>Choose a second organizer</H>
          <P>You are the only one. If you are away or lose your phone, someone else can keep the group going.</P>
          <Button label="Choose someone" onPress={() => router.push(everyone)} />
          <Button label="Not now" ghost onPress={() => void setSetting(db, 'soloOrganizer', [...solo, id])} />
        </Card>
      )}
      {!offered && inviteFirst && <Button label="Invite people" icon="person-add-outline" onPress={() => router.push(`/invite?group=${id}`)} />}
      {!offered && organizer && !hidden && !lines.length && <Button label="Add someone without a smartphone" ghost onPress={() => router.push(`/paper?group=${id}`)} />}
      {!offered && rows.length > 0 && <Links rows={rows} />}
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
