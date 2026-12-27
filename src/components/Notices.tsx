// News from a group's organizers. Always labelled as theirs, so it cannot be
// taken for an official alert.
import Ionicons from '@expo/vector-icons/Ionicons';
import { router } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { useEffect } from 'react';
import { Pressable, Text, View } from 'react-native';
import { getItems, getSetting, getShared, getUnsent, setSetting, useQuery } from '../db';
import { answersTo, postOf, seenKey, sortPosts, typeLabel, type Answer, type Post, type Vote } from '../lib/core/news.ts';
import { meetingOf } from '../lib/core/meetings.ts';
import { useEngine } from '../lib/sync';
import { useTheme } from '../lib/theme';
import { when } from '../lib/when';
import { useNow } from './LateCard';
import { Button, Card, P } from './ui';

const DAY = 86400_000;
export const LABEL = 'From an organizer. Not an official alert.';

const useSeen = () => useQuery((d) => getSetting<string[]>(d, 'noticesSeen', []), []);
export const short = (p: Post) => { const s = p.title || p.body.split('\n')[0]; return s.length > 60 ? `${s.slice(0, 60)}…` : s; };
/** Written by someone else, lately, and not read since its words last changed. */
const isFresh = (p: Post, seen: string[], now: number) => !!p.owner && (p.changed ?? p.posted) > now - 7 * DAY && !seen.includes(seenKey(p));

export function usePosts(group: string) {
  const now = useNow();
  const seen = useSeen();
  const items = useQuery((d) => getItems(d, group), [], group);
  const unsent = useQuery((d) => getUnsent(d, group), [], group);
  const notices = items.filter((i) => i.kind === 'notice');
  const used = new Set<string | undefined>(notices.map((i) => (i.data as { suggestion?: string }).suggestion));
  return {
    ...sortPosts(notices as never, now), now, seen, unsent, items,
    replies: items.filter((i) => i.kind === 'reply') as Answer[],
    votes: items.filter((i) => i.kind === 'vote') as unknown as Vote[],
    suggestions: items.filter((i) => i.kind === 'suggest' && !used.has(i.id)),
  };
}

/** One line each for the group page: news not read yet, and the next meeting. */
export function useNews(group: string) {
  const { current, seen, now, items } = usePosts(group);
  const fresh = current.find((p) => isFresh(p, seen, now));
  const urgent = current.find((p) => p.type === 'urgent' && isFresh(p, seen, now));
  const next = items.filter((i) => i.kind === 'meeting').map(meetingOf).filter((m) => (m.at ?? 0) > now).sort((a, b) => a.at! - b.at!)[0];
  return { summary: fresh ? `New: ${short(fresh)}` : current[0] ? short(current[0]) : 'Nothing new', meetings: next ? `Next: ${when(next.at!)}` : 'None planned', next: !!next, urgent: urgent && short(urgent) };
}

/** Marks these as read. Read here is read on the home screen too. */
export function useMarkRead(posts: Post[]) {
  const db = useSQLiteContext();
  const seen = useSeen();
  const unread = posts.filter((p) => p.owner && !seen.includes(seenKey(p))).map(seenKey).join(' ');
  useEffect(() => {
    if (!unread) return;
    void getSetting<string[]>(db, 'noticesSeen', []).then((s) => setSetting(db, 'noticesSeen', [...new Set([...s, ...unread.split(' ')])].slice(-200)));
  }, [db, unread]);
}

/** The kind of post, how old it is, and anything a reader must know before trusting it. */
export function PostLine({ p, unsent }: { p: Post; unsent?: boolean }) {
  const t = useTheme();
  return (
    <View style={{ gap: 2 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
        {p.pin && <Ionicons name="pin" size={14} color={t.mute} accessibilityLabel="Pinned" />}
        <Text style={{ fontWeight: '700', fontSize: 14, color: p.type === 'urgent' ? t.redText : t.lakeText }}>{typeLabel(p.type)}</Text>
        <P mute size={14}>{when(p.posted)}</P>
      </View>
      {!!p.changed && <Text style={{ fontWeight: '700', fontSize: 14, color: t.ink }}>Changed {when(p.changed)}</Text>}
      {unsent && <P mute size={14}>Waiting to send. It goes when this phone has a connection.</P>}
    </View>
  );
}

/** A post in a list. Opens to the whole text. */
export function PostCard({ p, group, unsent, note }: { p: Post; group: string; unsent?: boolean; note?: string }) {
  const t = useTheme();
  return (
    <Pressable
      onPress={() => router.push(`/post?group=${group}&id=${p.id}`)} accessibilityRole="button"
      style={({ pressed }) => ({ backgroundColor: t.bg, borderRadius: 16, padding: 14, gap: 6, opacity: pressed ? 0.6 : 1, borderLeftWidth: p.type === 'urgent' ? 4 : 0, borderColor: t.red })}
    >
      <PostLine p={p} unsent={unsent} />
      {!!p.title && <Text style={{ fontWeight: '800', fontSize: 17, color: t.ink }}>{p.title}</Text>}
      {!!p.body && <Text numberOfLines={p.pin ? 6 : 3} style={{ fontSize: 16, lineHeight: 22, color: t.ink }}>{p.body}</Text>}
      {p.options.length > 0 && <P mute size={14}>{p.options.join(', ')}</P>}
      {!!note && <P mute size={14}>{note}</P>}
    </Pressable>
  );
}

/** New posts in every group until read. An urgent one stays until it is answered. */
export function useFreshPosts() {
  const now = useNow();
  const seen = useSeen();
  const shared = useQuery((d) => getShared(d, 'notice', 'reply'), []);
  const replies = shared.filter((i) => i.kind === 'reply') as unknown as Answer[];
  const answered = (p: Post) => answersTo(p, replies).acks.some((r) => !r.owner);
  return shared.filter((i) => i.kind === 'notice').map((i) => ({ i, p: postOf(i as never) }))
    .filter(({ p }) => !p.until || p.until > now)
    .filter(({ p }) => (p.type === 'urgent' ? !!p.owner && p.posted > now - 7 * DAY && !answered(p) : isFresh(p, seen, now)))
    .sort((a, b) => Number(b.p.type === 'urgent') - Number(a.p.type === 'urgent') || b.p.posted - a.p.posted).slice(0, 3);
}

/** Urgent posts, in full on the home screen. The others are a row under "More things". */
export function UrgentNotices() {
  const db = useSQLiteContext();
  const t = useTheme();
  const engine = useEngine();
  const seen = useSeen();
  const list = useFreshPosts().filter(({ p }) => p.type === 'urgent');
  return list.map(({ i, p }) => (
    <Card key={i.id} style={{ borderLeftWidth: 4, borderColor: t.red }}>
      <Text style={{ color: t.ink, fontWeight: '800' }}>{i.group}</Text>
      <PostLine p={p} />
      {!!p.title && <Text style={{ fontWeight: '800', fontSize: 17, color: t.ink }}>{p.title}</Text>}
      {!!p.body && <Text numberOfLines={4} style={{ fontSize: 16, lineHeight: 22, color: t.ink }}>{p.body}</Text>}
      <P mute size={13}>{LABEL}</P>
      {p.options.length > 0 && <P mute size={14}>{p.options.join(', ')}</P>}
      <Button ghost label={p.options.length ? 'Answer' : 'Read it'} onPress={() => router.push(`/post?group=${i.group_id}&id=${i.id}`)} />
      <Button ghost label="Got it" onPress={() => {
        void setSetting(db, 'noticesSeen', [...seen, seenKey(p)].slice(-200));
        void engine?.saveItem(i.group_id, 'reply', { to: i.id, ack: true, of: p.changed ?? 0 });
      }} />
    </Card>
  ));
}
