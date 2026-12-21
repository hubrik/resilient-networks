// One group: how everyone is, who is in it, and what you share with it.
import { router, useLocalSearchParams } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { useState } from 'react';
import { Linking, Pressable, Text, View } from 'react-native';
import { LockGate } from '../../components/LockGate';
import { close, Confirm, Page, Toggle } from '../../components/Page';
import { when } from '../../components/PersonRow';
import { Button, Card, Chip, Field, H, P } from '../../components/ui';
import { NO_LIVE, getGroup, getLive, getPeople, setGroupShare, toggleMember, useQuery } from '../../db';
import { joinError } from '../../lib/invites';
import { syncConfigured, useEngine } from '../../lib/sync';
import { DrillCards } from '../../components/DrillCard';
import { LocationShare } from '../../components/LocationShare';
import { Notices } from '../../components/Notices';
import { GroupReady } from '../../components/Readiness';
import { useNow } from '../../components/LateCard';
import { checkInTree, overdue } from '../../lib/core/plan.ts';
import { getTimers } from '../../lib/reminders';
import { openMap } from '../../lib/whereabouts';
import { useTheme } from '../../lib/theme';

export default function GroupScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { group } = useQuery((d) => getGroup(d, id), { group: null, members: [] }, id);
  if (!group) return <Page title="Group"><P>This group is not on this phone.</P></Page>;
  return <Page title={group.name} sub={group.kind}><LockGate><GroupBody id={id} /></LockGate></Page>;
}

type Look = 'help' | 'waiting' | 'safe';
type Line = { id: string; name: string; look: Look; detail: string; paper?: boolean; phone?: string };
const ORDER: Record<Look, number> = { help: 0, waiting: 1, safe: 2 };

function GroupBody({ id }: { id: string }) {
  const db = useSQLiteContext();
  const t = useTheme();
  const engine = useEngine();
  const { group, members } = useQuery((d) => getGroup(d, id), { group: null, members: [] }, id);
  const live = useQuery((d) => getLive(d, id), NO_LIVE, id);
  const failed = useQuery((d) => joinError(d, id), null, id);
  const people = useQuery(getPeople, []);
  const timers = Object.fromEntries(useQuery(getTimers, []).filter((x) => x.group_id === id).map((x) => [x.user_id, x]));
  const places = Object.fromEntries(useQuery((d) => d.getAllAsync<{ user_id: string; lat: number; lon: number; exact: number; at: number }>('SELECT * FROM locations WHERE group_id = ? AND lat IS NOT NULL', id), [], id).map((x) => [x.user_id, x]));
  const now = useNow();
  const late = Object.fromEntries(Object.entries(timers).filter(([, x]) => overdue(x, x.safeAt, now)));
  const [open, setOpen] = useState<string | null>(null);
  const [edit, setEdit] = useState<{ name: string; purpose: string } | null>(null);
  if (!group) return null;

  const { rollcall, helpers } = live;
  const organizer = group.role === 'organizer' && group.state === 'active';
  const active = live.members.filter((m) => m.status === 'active');
  const tree = checkInTree(active.map((m) => ({ id: m.user_id, organizer: m.role === 'organizer' })), live.uid);
  const pending = live.members.filter((m) => m.status === 'pending');
  const nameOf = (user: string) => (user === live.uid ? 'You' : active.find((m) => m.user_id === user)?.name || 'Member');
  // During a roll call only answers given since it started count.
  const since = rollcall?.started_at ?? 0;
  const lines: Line[] = [
    ...active.filter((m) => !m.me && !m.blocked).map((m): Line => {
      const fresh = !!m.at && m.at >= since;
      const look: Look = !fresh ? 'waiting' : m.checkin === 'help' ? 'help' : m.checkin === 'safe' ? 'safe' : 'waiting';
      return { id: m.user_id, name: m.name || 'Member', look, detail: !fresh ? 'No word yet' : `${look === 'help' ? 'Needs help' : look === 'safe' ? 'Safe' : 'Opened Emergency'}, ${when(m.at!)}` };
    }),
    ...live.paper.map((p): Line => {
      const look: Look = p.status === 'unknown' || p.status_at < since ? 'waiting' : p.status;
      return { id: p.id, name: p.name, paper: true, phone: p.phone, look, detail: [look === 'waiting' ? 'No word yet' : `${look === 'help' ? 'Needs help' : 'Safe'}, ${when(p.status_at)}`, p.buddy && `buddy: ${p.buddy}`].filter(Boolean).join(' · ') };
    }),
  ].sort((a, b) => ORDER[a.look] - ORDER[b.look]);
  const count = (l: Look) => lines.filter((x) => x.look === l).length;
  const color = { help: t.redText, waiting: t.mute, safe: t.safeText };
  const hidden = !!group.broadcast && !organizer;

  return (
    <>
      {!!failed && <Card><P>{failed.error}</P></Card>}
      {group.state === 'joining' && !failed && <Card><P>You will finish joining as soon as you have a connection. Nothing else to do.</P></Card>}
      {group.state === 'pending' && <Card><P>An organizer needs to confirm you. You will see the group here once they do.</P></Card>}
      {group.state === 'left' && <Card><P>You are no longer in this group. If that is a surprise, ask an organizer to invite you again.</P></Card>}
      {!!group.purpose && <P>{group.purpose}</P>}

      {(group.state === 'local' || organizer) && engine && syncConfigured() && (
        <Button label="Invite people" color={t.fire} onPress={() => router.push(`/invite?group=${id}`)} />
      )}

      {group.state === 'active' && <Button label="Meeting places and shelters" ghost onPress={() => router.push(`/places?group=${id}`)} />}

      {group.state === 'active' && engine && <Notices group={id} organizer={organizer} />}
      {group.state === 'active' && engine && !hidden && <DrillCards only={id} />}
      {group.state === 'active' && engine && !hidden && (
        <>
          <H size={17}>{rollcall ? 'Roll call' : 'How everyone is'}</H>
          {rollcall && <P mute size={14}>Started {when(rollcall.started_at)}. Each person answers with one tap.</P>}
          {lines.length > 0 && (
            <View style={{ flexDirection: 'row', gap: 8 }}>
              {([['safe', 'Safe'], ['waiting', 'No word'], ['help', 'Need help']] as [Look, string][]).map(([k, label]) => (
                <Card key={k} style={{ flex: 1, alignItems: 'center', gap: 0 }}>
                  <Text style={{ fontSize: 28, fontWeight: '800', color: color[k] }}>{count(k)}</Text>
                  <P mute size={13}>{label}</P>
                </Card>
              ))}
            </View>
          )}
          {lines.length === 0 && <P mute size={14}>No one else has joined yet. Invite people, or add neighbours who do not have a smartphone.</P>}
          {lines.map((l) => {
            const member = active.find((m) => m.user_id === l.id);
            const helper = helpers[l.id];
            return (
              <Card key={l.id}>
                <Pressable onPress={() => setOpen(open === l.id ? null : l.id)} accessibilityRole="button" accessibilityState={{ expanded: open === l.id }} style={{ minHeight: 44, justifyContent: 'center' }}>
                  <Text style={{ fontWeight: '700', color: t.ink }}>{l.name}{l.paper ? ' (no smartphone)' : ''}{member?.role === 'organizer' ? ' · organizer' : ''}</Text>
                  <Text style={{ color: color[l.look], fontWeight: '700', fontSize: 14 }}>{l.detail}</Text>
                  {helper && <P mute size={13}>{nameOf(helper)} {helper === live.uid ? 'are' : 'is'} checking on them</P>}
                </Pressable>
                {late[l.id] && <Text style={{ color: t.redText, fontWeight: '700' }}>Did not check in by {when(late[l.id].due)}{late[l.id].note ? `: ${late[l.id].note}` : ''}</Text>}
                {!late[l.id] && timers[l.id] && <P mute size={13}>Will check in by {when(timers[l.id].due)}{timers[l.id].note ? `: ${timers[l.id].note}` : ''}</P>}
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
          {organizer && (rollcall ? <Button label="End the roll call" ghost onPress={() => engine.endRollcall(rollcall.id)} /> : <Button label="Start a roll call" onPress={() => engine.startRollcall(id)} />)}
          <Button label="Add someone without a smartphone" ghost onPress={() => router.push(`/paper?group=${id}`)} />
        </>
      )}
      {group.state === 'active' && hidden && <Card><P>In a group this size, only organizers see check-ins. Yours reach them if you leave sharing on.</P></Card>}

      {organizer && pending.length > 0 && (
        <>
          <H size={17}>Waiting for you to confirm</H>
          {pending.map((m) => (
            <Card key={m.user_id}>
              <Text style={{ fontWeight: '700', color: t.ink }}>{m.name || 'Someone new'}</Text>
              <View style={{ flexDirection: 'row', gap: 8 }}>
                <Button label="Yes, I know them" color={t.safe} style={{ flex: 1 }} onPress={() => engine?.approve(id, m.user_id)} />
                <Button label="No" ghost style={{ flex: 1 }} onPress={() => engine?.removeMember(id, m.user_id, false)} />
              </View>
            </Card>
          ))}
        </>
      )}

      {group.state === 'active' && engine && !group.broadcast && (
        <>
          <H size={17}>Together</H>
          <GroupReady id={id} />
          {tree.down.length > 0 && <P>In the check-in tree you check on {tree.down.map(nameOf).join(' and ')}.{tree.up ? ` ${nameOf(tree.up)} checks on you.` : ''}</P>}
          {!tree.down.length && tree.up && <P>In the check-in tree, {nameOf(tree.up)} checks on you.</P>}
          <Button label="Skills, needs, pantry and meetings" onPress={() => router.push(`/board?group=${id}`)} />
        </>
      )}

      {group.state === 'active' && <Button label="What organizers did" ghost onPress={() => router.push(`/log?group=${id}`)} />}

      <Button label="Practice with this group" color={t.lake2} onPress={() => router.push(`/practice?group=${id}`)} />

      {group.state !== 'local' && group.state !== 'left' && (
        <>
          <H size={17}>What this group can see</H>
          <P mute size={14}>Your name, and what you turn on here.</P>
          <Toggle label="My check-ins" hint="“I'm safe”, “I need help”, and when you open Emergency." value={!!group.share_status} onChange={(v) => setGroupShare(db, id, 'share_status', v)} />
          {engine && !group.broadcast && <LocationShare id={id} level={group.share_location} />}
          {engine && group.state === 'active' && !group.broadcast && group.kind !== 'Community' && group.kind !== 'Neighbourhood' && (
            <Toggle label="We live together" hint="Shares your household plan and kit list, so everyone at home sees and edits the same one. Every member of this group can see it." value={!!group.household} onChange={(v) => engine.setHousehold(id, v)} />
          )}
        </>
      )}

      {(group.state === 'local' || members.length > 0) && (
        <>
          <H size={17}>For practice on this phone</H>
          <P mute size={14}>{people.length ? 'Choose who from My people to include when you practice. This does not invite them.' : 'Add people in My people to include them when you practice.'}</P>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
            {people.filter((p) => p.circle !== 'resources').map((p) => {
              const on = members.some((m) => m.id === p.id);
              return <Chip key={p.id} label={p.name} on={on} onPress={() => toggleMember(db, id, p.id, !on)} />;
            })}
          </View>
        </>
      )}

      {(organizer || group.state === 'local') && engine && (edit ? (
        <Card style={{ gap: 10 }}>
          <Field label="Group name" value={edit.name} onChangeText={(name) => setEdit({ ...edit, name })} maxLength={80} />
          <Field label="What it is for (optional)" value={edit.purpose} onChangeText={(purpose) => setEdit({ ...edit, purpose })} multiline maxLength={300} placeholder="e.g. Checking on each other on our street" />
          <Button label="Save" onPress={async () => {
            if (edit.name.trim()) await engine.setGroupInfo(id, edit.name.trim(), edit.purpose.trim());
            setEdit(null);
          }} />
        </Card>
      ) : <Button label="Change the name or purpose" ghost onPress={() => setEdit({ name: group.name, purpose: group.purpose })} />)}
      {engine && (
        <Confirm
          label={group.state === 'local' || group.state === 'left' ? 'Delete from this phone' : 'Leave this group'}
          sure={group.state === 'local' || group.state === 'left' ? 'This removes the group from this phone.' : 'You stop sharing with this group and stop seeing it. You need a new invitation to come back.'}
          onConfirm={async () => {
            await engine.leave(id);
            close();
          }}
        />
      )}
    </>
  );
}
