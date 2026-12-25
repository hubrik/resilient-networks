// One post: the whole text, how to answer it, and what an organizer can do with it.
import * as SMS from 'expo-sms';
import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Text, View } from 'react-native';
import { useBoard } from '../components/Board';
import { LockGate } from '../components/LockGate';
import { LABEL, PostLine, useMarkRead, usePosts } from '../components/Notices';
import { close, Confirm, Page } from '../components/Page';
import { Choice } from '../components/Choice';
import { Button, Card, Field, H, P } from '../components/ui';
import { NO_LIVE, getGroup, getGroups, getLive, useQuery } from '../db';
import { MAX_PINS, REPLIES_KEY, answersTo, asText, canReply, tally, typeLabel, type Post, type Vote } from '../lib/core/news.ts';
import { printNotice } from '../lib/print';
import { useEngine } from '../lib/sync';
import { useTheme } from '../lib/theme';
import { useWork } from '../lib/todo';
import { when } from '../lib/when';

export default function PostPage() {
  const { group = '', id = '' } = useLocalSearchParams<{ group?: string; id?: string }>();
  return <Page title="News"><LockGate><Body group={group} id={id} /></LockGate></Page>;
}

function Body({ group: gid, id }: { group: string; id: string }) {
  const t = useTheme();
  const { group } = useQuery((d) => getGroup(d, gid), { group: null, members: [] }, gid);
  const live = useQuery((d) => getLive(d, gid), NO_LIVE, gid);
  const organizer = group?.role === 'organizer';
  const { engine, nameOf } = useBoard(gid, organizer);
  const { work } = useWork(gid);
  const posts = usePosts(gid);
  const p = [...posts.current, ...posts.older].find((x) => x.id === id);
  const item = posts.items.find((i) => i.id === id);
  useMarkRead(p ? [p] : []);
  const [say, setSay] = useState('');
  const [more, setMore] = useState(false);
  const [note, setNote] = useState('');
  if (!group || !p || !item || !engine) return <P>This post is not here any more.</P>;

  const { acks, helpers, says } = answersTo(p, posts.replies);
  const toggle = (mine: { id: string } | undefined, data: Record<string, unknown>) => void (mine ? engine.removeItem(mine.id) : engine.saveItem(gid, 'reply', { to: id, ...data }));
  const myAck = acks.find((r) => !r.owner);
  const myHelp = helpers.find((r) => !r.owner);
  const open = canReply(group, work.rows[REPLIES_KEY]?.v === false, p);
  const others = live.members.filter((m) => m.status === 'active' && !m.me);
  const silent = others.filter((m) => m.user_id !== p.owner && !acks.some((r) => r.owner === m.user_id));
  const change = (patch: Record<string, unknown>) => void engine.saveItem(gid, 'notice', { ...item.data, posted: p.posted, ...patch }, id);

  return (
    <>
      <PostLine p={p} unsent={posts.unsent.includes(id)} />
      {!!p.title && <H size={24}>{p.title}</H>}
      {!!p.body && <Text selectable style={{ fontSize: 17, lineHeight: 25, color: t.ink }}>{p.body}</Text>}
      <P mute size={14}>{LABEL}{p.from ? ` Passed on from ${p.from}.` : ''}{p.until ? ` ${p.until > posts.now ? 'Until' : 'Ended'} ${when(p.until)}.` : ''}</P>

      {!!p.meeting && posts.items.some((i) => i.id === p.meeting) && <Button label="Open the meeting" ghost onPress={() => router.push(`/meeting?group=${gid}&id=${p.meeting}`)} />}
      {p.type === 'urgent' && !!p.owner && <Button label={myAck ? 'Take back “Got it”' : 'Got it'} ghost={!!myAck} onPress={() => toggle(myAck, { ack: true, of: p.changed ?? 0 })} />}
      {p.options.length > 0 && <Question gid={gid} p={p} votes={posts.votes} nameOf={nameOf} counts={!group.broadcast || organizer} />}
      {p.type === 'help' && (!!p.owner || helpers.length > 0) && (
        <>
          {helpers.length > 0 && <P>Can help: {helpers.map((r) => nameOf(r.owner)).join(', ')}</P>}
          {!!p.owner && <Button label={myHelp ? 'Take back “I can help”' : 'I can help'} ghost={!!myHelp} onPress={() => toggle(myHelp, {})} />}
          {!!myHelp && <P mute size={14}>It is on your to-do list for this group.</P>}
        </>
      )}
      {organizer && p.type === 'urgent' && others.length > 0 && (
        <Card>
          <H size={17}>{others.length - silent.length} of {others.length} said “Got it”</H>
          {silent.length > 0 && <P>No answer yet: {silent.slice(0, 20).map((m) => m.name || 'A member').join(', ')}{silent.length > 20 ? ` and ${silent.length - 20} more` : ''}</P>}
          {silent.length > 0 && <P mute size={14}>Try them another way, or ask someone nearby to knock.</P>}
        </Card>
      )}

      {(open || says.length > 0) && <H size={17}>Replies</H>}
      {says.map((r) => (
        <Card key={r.id}>
          <P mute size={14}>{nameOf(r.owner)}, {when(r.at)}</P>
          <P>{r.say}</P>
          {(!r.owner || organizer) && <Confirm label={r.owner ? 'Take down' : 'Remove'} sure="Remove this reply for everyone?" onConfirm={() => engine.removeItem(r.id)} />}
          {!!r.owner && <Button label="Report" ghost onPress={() => router.push(`/report?group=${gid}&user=${r.owner}&item=${r.id}`)} />}
        </Card>
      ))}
      {open ? (
        <>
          <Field label="Reply to everyone" value={say} onChangeText={setSay} multiline maxLength={300} />
          <Button ghost label="Send reply" onPress={() => {
            if (!say.trim()) return;
            void engine.saveItem(gid, 'reply', { to: id, say: say.trim() });
            setSay('');
          }} />
        </>
      ) : says.length > 0 && <P mute size={14}>Replies are closed.</P>}
      {!!p.owner && <Button label="Report this post" ghost onPress={() => router.push(`/report?group=${gid}&user=${p.owner}&item=${id}`)} />}

      {organizer && (
        <>
          <Button label="Change it" ghost onPress={() => router.push(`/write-post?group=${gid}&id=${id}`)} />
          {!more ? <Button label="More" ghost onPress={() => setMore(true)} /> : (
            <View style={{ gap: 14 }}>
              <Button ghost label={p.pin ? 'Unpin' : 'Pin to the top'} onPress={() => (p.pin || posts.current.filter((x) => x.pin).length < MAX_PINS ? change({ pin: !p.pin }) : setNote(`Only ${MAX_PINS} posts can be pinned. Unpin one first.`))} />
              {!group.broadcast && group.kind !== 'Organization' && <Button ghost label={p.quiet ? 'Allow replies' : 'Close replies'} onPress={() => change({ quiet: !p.quiet })} />}
              <PassOn from={gid} id={id} />
              <Button ghost label="Print it" onPress={() => void printNotice(group.name, { title: p.title, body: [p.body, ...p.options.map((o) => `• ${o}`)].filter(Boolean).join('\n'), when: when(p.changed ?? p.posted), type: typeLabel(p.type) }).catch(() => setNote('Printing did not work on this phone.'))} />
              <Button ghost label="Text it to people without the app" onPress={() => void (async () => {
                if (!(await SMS.isAvailableAsync())) return setNote('This device cannot send texts.');
                await SMS.sendSMSAsync(live.paper.map((x) => x.phone).filter(Boolean), asText(p, group.name));
              })().catch(() => setNote('That did not work. Try again.'))} />
              <Confirm label="Take down" sure="Remove this post for everyone?" onConfirm={() => { void engine.removeItem(id); close(); }} />
            </View>
          )}
          {!!note && <P>{note}</P>}
        </>
      )}
    </>
  );
}

/** One tap to answer, and one to change it. */
function Question({ gid, p, votes, nameOf, counts }: { gid: string; p: Post; votes: Vote[]; nameOf: (u: string) => string; counts: boolean }) {
  const engine = useEngine();
  const mine = votes.find((v) => !v.owner && v.data.to === p.id);
  return tally(p, votes).map(({ label, who }, n) => {
    const on = who.includes('');
    // In a group where members do not see each other, only organizers get the answers.
    const detail = !counts ? undefined : who.length ? `${who.length}: ${who.slice(0, 8).map(nameOf).join(', ')}${who.length > 8 ? '…' : ''}` : 'No one yet';
    return <Choice key={label} title={label} detail={detail} on={on} onPress={() => void (on ? engine?.removeItem(mine!.id) : engine?.saveItem(gid, 'vote', { to: p.id, of: p.changed ?? 0, pick: n }, mine?.id))} />;
  });
}

/** Copies the post to another group this person organizes, by way of the writing page. */
function PassOn({ from, id }: { from: string; id: string }) {
  const [open, setOpen] = useState(false);
  const groups = useQuery(getGroups, []).filter((g) => g.id !== from && g.state === 'active' && g.role === 'organizer');
  if (!groups.length) return null;
  if (!open) return <Button ghost label="Pass it on to another group" onPress={() => setOpen(true)} />;
  return (
    <Card style={{ gap: 10 }}>
      <P>Which group? You can change the words before it goes. It will say which group it came from.</P>
      {groups.map((g) => <Choice key={g.id} title={g.name} detail={g.kind} onPress={() => router.push(`/write-post?group=${g.id}&pass=${id}`)} />)}
    </Card>
  );
}
