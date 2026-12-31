// What you share with one group, and the things about it that rarely change.
import { router, useLocalSearchParams } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { useState } from 'react';
import { View } from 'react-native';
import { FacePicker } from '../components/FacePicker';
import { LeaveGroup } from '../components/LeaveGroup';
import { Links, type LinkRow } from '../components/List';
import { LocationShare } from '../components/LocationShare';
import { LockGate } from '../components/LockGate';
import { Confirm, Page, Toggle } from '../components/Page';
import { ReadyToggle } from '../components/Readiness';
import { Button, Card, Chip, Field, H, P } from '../components/ui';
import { kindOf } from '../content/kinds';
import { NO_LIVE, getGroup, getLive, getPeople, getRoom, getStepDown, setGroupShare, setQuiet, toggleMember, useQuery } from '../db';
import { levelInfo, levelOf } from '../lib/core/levels.ts';
import { canLink } from '../lib/core/links.ts';
import { REPLIES_KEY } from '../lib/core/news.ts';
import { THUMB_MAX } from '../lib/core/pets.ts';
import { PURPOSE_KEY, purposeOf } from '../lib/core/setup.ts';
import { getGroupFaces } from '../lib/faces';
import { useEngine } from '../lib/sync';
import { useWork } from '../lib/todo';
import { otherKind } from '../lib/core/kind.ts';

const CALLED: Record<string, string> = { Family: 'a family', 'Extended family': 'an extended family' };

export default function GroupSettings() {
  const { group: id = '' } = useLocalSearchParams<{ group?: string }>();
  const { group } = useQuery((d) => getGroup(d, id), { group: null, members: [] }, id);
  return <Page title="Group settings" group={group}><LockGate><Body id={id} /></LockGate></Page>;
}

function Body({ id }: { id: string }) {
  const db = useSQLiteContext();
  const engine = useEngine();
  const { group, members } = useQuery((d) => getGroup(d, id), { group: null, members: [] }, id);
  const { work } = useWork(id);
  const people = useQuery(getPeople, []).filter((p) => p.circle !== 'resources');
  const face = useQuery(async (d) => (await getGroupFaces(d, id))[id], undefined as string | undefined, id);
  const [edit, setEdit] = useState<{ name: string; purpose: string } | null>(null);
  if (!group) return null;
  const on = group.state === 'active';
  const local = group.state === 'local';
  const kind = kindOf(group.kind);
  const small = kind?.part === 'close';
  const other = otherKind(group.kind);

  return (
    <>
      {((group.role === 'organizer' && on) || local) && engine && (
        <FacePicker square name={group.name} src={face} max={THUMB_MAX} who={local ? 'People you invite to this group will see it.' : 'Everyone in this group sees it.'} onSave={(data) => engine.setGroupPhoto(id, data)} />
      )}
      {!local && group.state !== 'left' && (
        <>
          <H size={17}>What this group can see</H>
          <P mute size={14}>Your name, and what you turn on here.</P>
          <Toggle label="My check-ins" hint="“I'm safe”, “I need help”, and when you open Emergency." value={!!group.share_status} onChange={(v) => setGroupShare(db, id, 'share_status', v)} />
          {engine && !group.broadcast && !kindOf(group.kind)?.noLocation && <LocationShare id={id} level={group.share_location} />}
          {engine && on && small && (
            <Toggle label="We live together" hint="Shares your household plan and kit list, so everyone at home sees and edits the same one. Every member of this group can see it." value={!!group.household} onChange={(v) => engine.setHousehold(id, v)} />
          )}
          {on && !group.broadcast && <ReadyToggle id={id} />}
        </>
      )}

      {local && kind?.choice && (
        <Toggle label="Members see each other" hint="Choose before you invite anyone. If this is off, only organizers see who is here and their check-ins." value={!group.broadcast} onChange={(v) => setQuiet(db, id, !v)} />
      )}

      {(local || members.length > 0) && (
        <>
          <H size={17}>For practice on this phone</H>
          <P mute size={14}>{people.length ? 'Choose who from My people to include when you practice. This does not invite them.' : 'Add people in My people to include them when you practice.'}</P>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
            {people.map((p) => {
              const picked = members.some((m) => m.id === p.id);
              return <Chip key={p.id} label={p.name} on={picked} onPress={() => toggleMember(db, id, p.id, !picked)} />;
            })}
          </View>
        </>
      )}

      <H size={17}>About this group</H>
      {on && <Links rows={[{ href: `/log?group=${id}`, title: 'What organizers did', detail: 'Everyone in the group can see this', icon: 'list-outline' }, ...(canLink(group.kind) ? [{ href: `/linked?group=${id}`, title: 'Linked groups', detail: 'Your community, city or region', icon: 'git-network-outline' } as LinkRow] : [])]} />}
      {((group.role === 'organizer' && on) || local) && engine && !!levelInfo(levelOf(group.kind))?.search && (
        <Links rows={[{ href: `/listing?group=${id}`, title: 'Let people find this group', detail: 'Show its name and area in the search', icon: 'search-outline' }]} />
      )}
      {((group.role === 'organizer' && on) || local) && engine && (edit ? (
        <Card style={{ gap: 10 }}>
          <Field label="Group name" value={edit.name} onChangeText={(name) => setEdit({ ...edit, name })} maxLength={80} />
          <Field label="What it is for (optional)" value={edit.purpose} onChangeText={(purpose) => setEdit({ ...edit, purpose })} multiline maxLength={600} placeholder="e.g. Checking on each other on our street" />
          <Button label="Save" onPress={async () => {
            if (!edit.name.trim()) return setEdit(null);
            await engine.setGroupInfo(id, edit.name.trim(), edit.purpose.trim());
            // A city also answers this in its setup, and the two stay the same.
            if (work.rows[PURPOSE_KEY]) await engine.setSetup(id, PURPOSE_KEY, { v: edit.purpose.trim(), on: Date.now(), by: work.uid || undefined });
            setEdit(null);
          }} />
          <Button label="Cancel" ghost onPress={() => setEdit(null)} />
        </Card>
      ) : <Button label="Change the name or purpose" ghost onPress={() => setEdit({ name: group.name, purpose: purposeOf(group, work.rows) })} />)}
      {((group.role === 'organizer' && on) || local) && engine && kind && other && (
        <>
          <P>{`This is ${CALLED[group.kind]} group: ${kind.about[0].toLowerCase() + kind.about.slice(1)}.`}</P>
          <Confirm
            label={`Change to ${CALLED[other]} group`}
            sure={other === 'Family'
              ? `A family group is for the people in one home. Setup shows the steps for a home, and keeps what you did so far in case you change back. ${local ? '' : 'Everyone in the group can then change its plans.'}`.trim()
              : `An extended family group is for relatives in several homes. Setup shows the steps for relatives, and keeps what you did so far in case you change back. ${local ? 'Your home, work and school places go back to being yours alone.' : 'Only organizers can then change its plans. Homes, workplaces and schools saved here go back to whoever added them, and “We live together” turns off for everyone.'}`}
            onConfirm={() => void engine.setKind(id, other)}
          />
        </>
      )}
      {on && group.role === 'organizer' && engine && !group.broadcast && group.kind !== 'Organization' && (
        <Toggle label="Replies to news" hint="Members can write short replies under a post. Everyone sees them." value={work.rows[REPLIES_KEY]?.v !== false} onChange={(v) => engine.setSetup(id, REPLIES_KEY, { v })} />
      )}
      {on && engine && group.role === 'organizer' && <HandOver id={id} />}
      <LeaveGroup group={group} />
    </>
  );
}

/** Handing over: someone else has to be an organizer first, so a group is never left without one. */
function HandOver({ id }: { id: string }) {
  const engine = useEngine()!;
  const live = useQuery((d) => getLive(d, id), NO_LIVE, id);
  const asked = useQuery((d) => getStepDown(d, id), null, id);
  const room = useQuery((d) => getRoom(d, id), null, id);
  const alone = !!room && !room.people.some((p) => !p.me && p.inside && p.opened);
  const others = live.members.filter((m) => !m.me && m.status === 'active' && m.role === 'organizer');
  return (
    <>
      <H size={17}>Organizers</H>
      <P>{others.length ? `You and ${others.map((m) => m.name || 'someone else').join(', ')}.` : 'Only you. A second organizer keeps the group going if you are away or lose your phone.'}</P>
      <Button label={others.length ? 'Add an organizer' : 'Choose a second organizer'} ghost onPress={() => router.push(`/everyone?group=${id}`)} />
      {asked && !asked.error ? (
        <Card>
          <P>You will stop being an organizer when this phone next connects. What you wrote stays.</P>
          <Button label="Stay an organizer" ghost onPress={() => engine.stayOrganizer(id)} />
        </Card>
      ) : others.length > 0 && (
        <Confirm
          label="Step down as organizer"
          sure={`You stay in the group as a member, and everything you made stays. Invitations you sent stop working. You can no longer open the organizers’ room.${alone ? ' No other organizer has opened it yet, so everything in it would be lost.' : ''} To be an organizer again, another organizer has to choose you.`}
          onConfirm={() => engine.stepDown(id)}
        />
      )}
      {!!asked?.error && <P>{asked.error === 'last organizer' ? 'You are the only organizer, so you still are one. Choose someone else first.' : 'That could not be done yet, so you are still an organizer. Try again later.'}</P>}
    </>
  );
}
