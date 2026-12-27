// What everyone in a group should know, now or three months later.
import { router, useLocalSearchParams } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { useState } from 'react';
import { Links } from '../components/List';
import { LockGate } from '../components/LockGate';
import { LABEL, PostCard, useMarkRead, usePosts } from '../components/Notices';
import { Confirm, Page } from '../components/Page';
import { Button, Card, Field, H, P } from '../components/ui';
import { getGroup, getSetting, getToPass, setSetting, useQuery } from '../db';
import { answersTo, findPosts, type Post } from '../lib/core/news.ts';
import { useEngine } from '../lib/sync';
import { when } from '../lib/when';
import { named } from '../lib/core/kind.ts';

const MANY = 50;

export default function News() {
  const { group: id = '', older } = useLocalSearchParams<{ group?: string; older?: string }>();
  const { group } = useQuery((d) => getGroup(d, id), { group: null, members: [] }, id);
  if (!group) return <Page title="News"><P>This group is not on this phone.</P></Page>;
  return (
    <Page title={older ? 'Older posts' : 'News'} sub={named(group)}>
      <LockGate>{older ? <Older id={id} /> : <Current id={id} organizer={group.role === 'organizer'} />}</LockGate>
    </Page>
  );
}

function Current({ id, organizer }: { id: string; organizer: boolean }) {
  const engine = useEngine();
  const { current, older, unsent, replies, suggestions } = usePosts(id);
  useMarkRead(current);
  const note = (p: Post) => {
    const a = answersTo(p, replies);
    return [p.type === 'help' && a.helpers.length && `${a.helpers.length} can help`, a.says.length && `${a.says.length} ${a.says.length === 1 ? 'reply' : 'replies'}`].filter(Boolean).join(' · ');
  };
  const db = useSQLiteContext();
  const down = useQuery((d) => (organizer ? getToPass(d, id) : Promise.resolve([])), [], `${id}${organizer}`);
  const waiting = suggestions.filter((s) => organizer || !s.owner);
  return (
    <>
      <P mute size={14}>{LABEL.replace('From an organizer.', 'From this group’s organizers.').replace('Not an official alert', 'Not official alerts')}</P>
      {organizer && <Button label="Write to everyone" onPress={() => router.push(`/write-post?group=${id}`)} />}
      {down.length > 0 && <H size={17}>From linked groups</H>}
      {down.slice(0, 3).map(({ from, larger, post, key }) => (
        <Card key={key} style={{ gap: 8 }}>
          <P mute size={14}>{from}, {when(post.changed ?? post.posted)}{post.changed ? '. Changed' : ''}</P>
          <P>{post.title || post.body}</P>
          <Button label="Read it" ghost onPress={() => router.push(`/post?group=${larger}&id=${post.id}`)} />
          <Button label="Pass it on" onPress={() => router.push(`/write-post?group=${id}&pass=${post.id}`)} />
          <Button label="Not this one" ghost onPress={() => void getSetting<string[]>(db, 'notPassed', []).then((s) => setSetting(db, 'notPassed', [...s, `${id}|${key}`].slice(-200)))} />
        </Card>
      ))}
      {organizer && waiting.length > 0 && <H size={17}>Suggested by members</H>}
      {waiting.map((s) => (
        <Card key={s.id}>
          <P>{s.data.what}</P>
          {organizer && s.owner ? (
            <>
              <Button label="Read and post it" onPress={() => router.push(`/write-post?group=${id}&suggestion=${s.id}`)} />
              <Confirm label="Not this one" sure="Remove this suggestion?" onConfirm={() => engine?.removeItem(s.id)} />
            </>
          ) : (
            <>
              <P mute size={14}>You suggested this. An organizer decides whether to post it.</P>
              <Button ghost label="Take it back" onPress={() => void engine?.removeItem(s.id)} />
            </>
          )}
        </Card>
      ))}
      {current.length === 0 && <P mute>No news right now.</P>}
      {current.map((p) => <PostCard key={p.id} p={p} group={id} unsent={unsent.includes(p.id)} note={note(p)} />)}
      {!organizer && <Button ghost label="Suggest a post" onPress={() => router.push(`/write-post?group=${id}`)} />}
      {older.length > 0 && <Links rows={[{ href: `/news?group=${id}&older=1`, icon: 'archive-outline', title: 'Older posts', detail: `${older.length}` }]} />}
    </>
  );
}

function Older({ id }: { id: string }) {
  const { older } = usePosts(id);
  const [words, setWords] = useState('');
  const hits = findPosts(older, words);
  return (
    <>
      <Field label="Search" value={words} onChangeText={setWords} autoCorrect={false} />
      {hits.length === 0 && <P mute>{words ? 'Nothing found.' : 'No older posts.'}</P>}
      {hits.slice(0, MANY).map((p) => <PostCard key={p.id} p={p} group={id} />)}
      {hits.length > MANY && <P mute size={14}>Showing the newest {MANY} of {hits.length}. Search to find the rest.</P>}
    </>
  );
}
