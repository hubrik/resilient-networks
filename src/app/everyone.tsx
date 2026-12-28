// Everyone in one group: how each person is, and what you can do for them.
import Ionicons from '@expo/vector-icons/Ionicons';
import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { AccessibilityInfo, Linking, Platform, Pressable, Text, View } from 'react-native';
import { LockGate } from '../components/LockGate';
import { Confirm, Page } from '../components/Page';
import { when } from '../lib/when';
import { ReadyScore } from '../components/Readiness';
import { Button, Card, Chip, H, P } from '../components/ui';
import { getApproving, getGroup, useQuery, type Group, type LiveMember } from '../db';
import { checkInTree } from '../lib/core/plan.ts';
import { useRoster } from '../lib/roster';
import { useEngine } from '../lib/sync';
import { useTheme } from '../lib/theme';
import { openMap } from '../lib/whereabouts';

export default function Everyone() {
  const { group: id = '' } = useLocalSearchParams<{ group?: string }>();
  const { group } = useQuery((d) => getGroup(d, id), { group: null, members: [] }, id);
  return <Page title="How everyone is" group={group}><LockGate><Body id={id} /></LockGate></Page>;
}

function Body({ id }: { id: string }) {
  const t = useTheme();
  const engine = useEngine();
  const { group, live, organizer, active, lines, timers, late, hidden } = useRoster(id);
  const places = Object.fromEntries(useQuery((d) => d.getAllAsync<{ user_id: string; lat: number; lon: number; exact: number; at: number }>('SELECT * FROM locations WHERE group_id = ? AND lat IS NOT NULL', id), [], id).map((x) => [x.user_id, x]));
  const [open, setOpen] = useState<string | null>(null);
  if (!group || !engine || group.state !== 'active') return <P>This group is not active on this phone.</P>;
  if (hidden) return <P>In this group, only organizers see check-ins.</P>;

  const { rollcall, helpers } = live;
  const tree = checkInTree(active.map((m) => ({ id: m.user_id, organizer: m.role === 'organizer' })), live.uid);
  const nameOf = (user: string) => (user === live.uid ? 'You' : active.find((m) => m.user_id === user)?.name || 'Member');
  const color = { help: t.redText, waiting: t.mute, safe: t.safeText };

  return (
    <>
      {organizer && <Joining group={group} members={live.members} />}
      {rollcall && <P mute size={14}>Asking everyone since {when(rollcall.started_at)}. Tap a name to choose who checks on them.</P>}
      {lines.length === 0 && <P mute>No one else has joined yet.</P>}
      {lines.map((l) => {
        const member = active.find((m) => m.user_id === l.id);
        const helper = helpers[l.id];
        return (
          <Card key={l.id}>
            <Pressable onPress={() => setOpen(open === l.id ? null : l.id)} accessibilityRole="button" accessibilityState={{ expanded: open === l.id }} style={{ minHeight: 44, flexDirection: 'row', alignItems: 'center', gap: 8 }}>
              <View style={{ flex: 1 }}>
                <Text style={{ fontWeight: '700', color: t.ink }}>{l.name}{l.paper ? ' (no smartphone)' : ''}{member?.role === 'organizer' ? ' · organizer' : ''}</Text>
                <Text style={{ color: color[l.look], fontWeight: '700', fontSize: 14 }}>{l.detail}</Text>
                {helper && <P mute size={13}>{nameOf(helper)} {helper === live.uid ? 'are' : 'is'} checking on them</P>}
              </View>
              <Ionicons name={open === l.id ? 'chevron-up' : 'chevron-down'} size={20} color={t.mute} />
            </Pressable>
            {late[l.id] && <Text style={{ color: t.redText, fontWeight: '700' }}>Did not check in by {when(late[l.id].due)}{late[l.id].note ? `: ${late[l.id].note}` : ''}</Text>}
            {!late[l.id] && timers[l.id] && <P mute size={13}>Will check in by {when(timers[l.id].due)}{timers[l.id].note ? `: ${timers[l.id].note}` : ''}</P>}
            {(late[l.id] || timers[l.id]?.trip) && <Button label={late[l.id] ? 'What to do now' : 'Trip details: open if overdue'} icon={late[l.id] ? 'list-outline' : 'lock-closed-outline'} ghost onPress={() => router.push(`/overdue?group=${id}&user=${l.id}`)} />}
            {places[l.id] && <Button label={`${places[l.id].exact ? 'Where they are' : 'Roughly where they are'}, ${when(places[l.id].at)}`} ghost onPress={() => openMap(places[l.id].lat, places[l.id].lon, l.name)} />}
            {!!member?.keys_changed && (
              <>
                <P size={14}>{l.name} is using a new phone or reinstalled the app, so their updates are on hold. Ask them in person or by phone before you accept.</P>
                <Button label="It's really them" ghost onPress={() => engine.acceptNewKeys(l.id)} />
              </>
            )}
            {open === l.id && (
              <View style={{ gap: 8 }}>
                {rollcall && l.look !== 'safe' && (
                  <>
                    <P mute size={13}>Who will check on {l.name}?</P>
                    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
                      {(organizer ? active : active.filter((m) => m.me)).filter((m) => m.user_id !== l.id).map((m) => (
                        <Chip key={m.user_id} label={m.me ? 'I will' : m.name || 'Member'} on={helper === m.user_id} onPress={() => engine.assign(rollcall.id, l.id, m.user_id)} />
                      ))}
                    </View>
                  </>
                )}
                {l.paper && (
                  <>
                    <View style={{ flexDirection: 'row', gap: 8 }}>
                      <Button label="Safe" color={t.safe} style={{ flex: 1 }} onPress={() => engine.setPaperStatus(l.id, 'safe')} />
                      <Button label="Needs help" color={t.red} style={{ flex: 1 }} onPress={() => engine.setPaperStatus(l.id, 'help')} />
                    </View>
                    {!!l.phone && <Button label={`Call ${l.phone}`} ghost onPress={() => void Linking.openURL(`tel:${l.phone!.replace(/[^\d+]/g, '')}`).catch(() => {})} />}
                    <Button label="Details and plan card" ghost onPress={() => router.push(`/paper?group=${id}&id=${l.id}`)} />
                  </>
                )}
                {member && organizer && (
                  <>
                    {member.role !== 'organizer' && <Button label="Make an organizer too" ghost onPress={() => engine.makeOrganizer(id, l.id)} />}
                    {member.role !== 'organizer' && <Confirm label="Remove from group" sure={`${l.name} will not see anything sent from now on. They can come back with a new invitation.`} onConfirm={() => engine.removeMember(id, l.id, false)} />}
                    {member.role !== 'organizer' && <Confirm label="Remove and block from joining again" sure={`${l.name} will be removed, and invitations to this group will not work for them.`} onConfirm={() => engine.removeMember(id, l.id, true)} />}
                  </>
                )}
                {member && <Confirm label="Block for me" sure="You will not see anything they send, and any direct connection ends. They stay in the group and are not told." onConfirm={() => engine.setBlocked(l.id, true)} />}
                {member && <Button label="Report" ghost onPress={() => router.push(`/report?group=${id}&user=${l.id}`)} />}
              </View>
            )}
          </Card>
        );
      })}
      {active.filter((m) => m.blocked && !m.me).map((m) => (
        <Card key={m.user_id}>
          <P>{m.name || 'Member'} is blocked.</P>
          <Button label="Unblock" ghost onPress={() => engine.setBlocked(m.user_id, false)} />
        </Card>
      ))}
      <Button label="Add someone without a smartphone" ghost onPress={() => router.push(`/paper?group=${id}`)} />
      {!group.broadcast && (
        <>
          {tree.down.length > 0 && <P>In an emergency, you check on {tree.down.map(nameOf).join(' and ')}.{tree.up ? ` ${nameOf(tree.up)} checks on you.` : ''}</P>}
          {!tree.down.length && tree.up && <P>In an emergency, {nameOf(tree.up)} checks on you.</P>}
          <ReadyScore id={id} />
        </>
      )}
    </>
  );
}

/** People who asked to join, and what came of each yes given here. */
function Joining({ group, members }: { group: Group; members: LiveMember[] }) {
  const t = useTheme();
  const engine = useEngine();
  const approving = useQuery((d) => getApproving(d, group.id), [], group.id);
  /** Everyone said yes to since this page opened. */
  const [yes, setYes] = useState<Record<string, 'working' | 'later' | 'added'>>({});
  const [problem, setProblem] = useState('');
  const nameOf = (m: LiveMember) => m.name || 'Someone new';
  const pending = members.filter((m) => m.status === 'pending' && yes[m.user_id] !== 'added');
  // Also when a yes given without a connection goes through while the page is open.
  const added = members.filter((m) => yes[m.user_id] === 'added' || (yes[m.user_id] === 'later' && m.status === 'active'));
  const text = added.length ? `${listed(added.map(nameOf))} ${added.length === 1 ? 'has' : 'have'} been added to ${group.name}.` : '';
  // Android reads both out by itself, from the live regions below.
  const news = problem || text;
  useEffect(() => {
    if (news && Platform.OS === 'ios') AccessibilityInfo.announceForAccessibility(news);
  }, [news]);

  const approve = async (user: string) => {
    if (!engine || yes[user] === 'working') return;
    const set = (to?: 'working' | 'later' | 'added') => setYes(({ [user]: _, ...rest }) => (to ? { ...rest, [user]: to } : rest));
    setProblem('');
    set('working');
    try {
      set(await engine.approve(group.id, user));
    } catch (e) {
      set();
      setProblem((e as Error).message);
    }
  };

  return (
    <>
      {!!text && (
        <View accessibilityLiveRegion="polite">
          <Card style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
            <Ionicons name="checkmark-circle" size={28} color={t.safeText} />
            <Text style={{ flex: 1, fontSize: 16, fontWeight: '700', color: t.ink }}>{text}</Text>
          </Card>
        </View>
      )}
      {!!problem && <View accessibilityLiveRegion="polite"><Card><P>{problem}</P></Card></View>}
      {pending.length > 0 && (
        <>
          <H size={17}>Would like to join</H>
          {pending.map((m) => {
            const working = yes[m.user_id] === 'working';
            return (
              <Card key={m.user_id}>
                <Text style={{ fontWeight: '700', color: t.ink }}>{nameOf(m)}</Text>
                {!working && approving.includes(m.user_id) ? <P mute>You said yes. They will be added when this phone next connects.</P> : (
                  <View style={{ flexDirection: 'row', gap: 8 }}>
                    <Button label={working ? 'Adding' : 'Yes, I know them'} spoken={working ? `Adding ${nameOf(m)}` : undefined} busy={working} color={t.safe} style={{ flex: 1 }} onPress={() => void approve(m.user_id)} />
                    {!working && <Button label="No" ghost style={{ flex: 1 }} onPress={() => engine?.removeMember(group.id, m.user_id, false)} />}
                  </View>
                )}
              </Card>
            );
          })}
        </>
      )}
      {(pending.length > 0 || added.length > 0) && <H size={17}>In the group</H>}
    </>
  );
}
const listed = (names: string[]) => (names.length > 1 ? `${names.slice(0, -1).join(', ')} and ${names[names.length - 1]}` : names[0]);
