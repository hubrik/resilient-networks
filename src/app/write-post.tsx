// Writes a post for everyone, or changes one. A member's goes to the organizers as a suggestion.
import { router, useLocalSearchParams } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { useEffect, useRef, useState } from 'react';
import { View } from 'react-native';
import { DateField } from '../components/DateField';
import { LockGate } from '../components/LockGate';
import { close, Page, Toggle } from '../components/Page';
import { usePosts } from '../components/Notices';
import { Button, Card, Chip, Field, H, P } from '../components/ui';
import { STARTERS } from '../content/posts';
import { NO_LIVE, getGroup, getItem, getLive, getRoom, getSetting, setSetting, useQuery, type Item } from '../db';
import { MAX_OPTIONS, MAX_PINS, POST_TYPES, postData, postOf, seenKey, type PostType } from '../lib/core/news.ts';
import { useEngine } from '../lib/sync';

type Draft = { title: string; body: string; type: PostType; pin: boolean; until: number | null; options?: string[] };
const EMPTY: Draft = { title: '', body: '', type: 'update', pin: false, until: null };
type Start = { draft: Draft; old?: Item; from?: string; source?: string; suggestion?: string; /** A draft from the organizers' room. */ shared?: string };

export default function WritePost() {
  const { group = '', id, pass, suggestion, shared } = useLocalSearchParams<{ group?: string; id?: string; pass?: string; suggestion?: string; shared?: string }>();
  // Read once: what is being typed must not be replaced when something else in the group changes.
  const db = useSQLiteContext();
  const [start, setStart] = useState<Start | null>(null);
  useEffect(() => {
    let live = true;
    void (async (): Promise<Start> => {
      const src = await (id || pass || suggestion || shared ? getItem(db, (id || pass || suggestion || shared)!) : null);
      if (!src) return { draft: await getSetting<Draft>(db, `draft:${group}`, EMPTY) };
      const p = postOf(src as never);
      // A suggestion or an old post has no title of its own.
      const [title, body] = p.title ? [p.title, p.body] : [p.body.split('\n')[0].slice(0, 100), p.body.split('\n')[0].length > 100 ? p.body : p.body.split('\n').slice(1).join('\n')];
      const draft = { title, body, type: p.type, pin: id ? p.pin : false, until: p.until ?? null, options: p.options };
      if (id) return { draft, old: src };
      if (suggestion) return { draft, suggestion };
      if (shared) return { draft: { ...draft, pin: p.pin }, shared };
      const { group: g } = await getGroup(db, src.group_id);
      return { draft, from: p.from ?? g?.name, source: seenKey(p) };
    })().then((s) => { if (live) setStart(s); });
    return () => { live = false; };
  }, [db, group, id, pass, suggestion, shared]);
  return <Page title={id ? 'Change a post' : 'Write a post'}><LockGate>{start && <Form key={group} gid={group} {...start} />}</LockGate></Page>;
}

function Form({ gid, draft, old, from, source, suggestion, shared }: Start & { gid: string }) {
  const db = useSQLiteContext();
  const engine = useEngine();
  const { group } = useQuery((d) => getGroup(d, gid), { group: null, members: [] }, gid);
  const live = useQuery((d) => getLive(d, gid), NO_LIVE, gid);
  const room = useQuery((d) => getRoom(d, gid), null, gid);
  const { current } = usePosts(gid);
  const [d, setD] = useState(draft);
  const [now] = useState(Date.now);
  const [sure, setSure] = useState(false);
  const [note, setNote] = useState('');
  const typed = useRef<Draft | null>(null); // what is not saved yet
  const keeps = !old && !from && !suggestion && !shared;
  // A draft survives leaving the page, or the app being closed.
  useEffect(() => {
    if (!keeps) return;
    typed.current = d;
    const wait = setTimeout(() => { typed.current = null; void setSetting(db, `draft:${gid}`, d); }, 400);
    return () => clearTimeout(wait);
  }, [db, gid, keeps, d]);
  useEffect(() => () => { if (typed.current) void setSetting(db, `draft:${gid}`, typed.current); }, [db, gid]);
  if (!group || !engine) return null;
  const organizer = group.role === 'organizer';
  const set = (x: Partial<Draft>) => { setD({ ...d, ...x }); setSure(false); setNote(''); };
  const people = live.members.filter((m) => m.status === 'active' && !m.me).length;
  const options = d.options?.length ? d.options : ['Yes', 'No'];
  const pinned = current.filter((p) => p.pin && p.id !== old?.id).length;

  const send = async () => {
    if (!d.title.trim()) return setNote('Write a title first.');
    if (d.type === 'ask' && new Set(options.map((o) => o.trim()).filter(Boolean)).size < 2) return setNote('Write at least two different answers.');
    if (organizer && d.type === 'urgent' && !sure) return setSure(true);
    const data = postData({ ...d, options, from, source, suggestion }, Date.now(), old as never);
    await engine.saveItem(gid, organizer ? 'notice' : 'suggest', organizer ? data : { what: data.what, title: data.title, type: data.type }, old?.id);
    if (shared) await engine.removeItem(shared);
    typed.current = null;
    if (keeps) await setSetting(db, `draft:${gid}`, EMPTY);
    if (from) router.replace(`/news?group=${gid}`); else close();
  };

  const keep = async () => {
    if (!d.title.trim()) return setNote('Write a title first.');
    await engine.saveItem(room!.id, 'draft', postData({ ...d, options: d.type === 'ask' ? options : undefined }, Date.now()), shared);
    typed.current = null;
    if (keeps) await setSetting(db, `draft:${gid}`, EMPTY);
    close();
  };

  return (
    <>
      <P mute size={14}>{organizer ? `For everyone in ${group.name}.${from ? ` Passed on from ${from}.` : ''}` : 'An organizer reads it first, and decides whether to post it. Leave out anything private.'}</P>
      {keeps && !d.title && !d.body && (
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
          {STARTERS.map((s) => <Chip key={s.label} label={s.label} on={false} onPress={() => set({ title: s.title, body: s.body, type: s.type })} />)}
        </View>
      )}
      <Field label="Title" value={d.title} onChangeText={(title) => set({ title })} maxLength={100} />
      <Field label="More (optional)" value={d.body} onChangeText={(body) => set({ body })} multiline maxLength={1500} style={{ minHeight: 110, textAlignVertical: 'top' }} />
      <H size={17}>What kind of post?</H>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
        {POST_TYPES.filter((x) => organizer || x.type !== 'ask').map((x) => <Chip key={x.type} label={x.label} on={d.type === x.type} onPress={() => set({ type: x.type })} />)}
      </View>
      <P mute size={14}>{POST_TYPES.find((x) => x.type === d.type)!.hint}</P>
      {d.type === 'ask' && options.map((o, n) => (
        <Field key={n} label={`Answer ${n + 1}`} value={o} onChangeText={(v) => set({ options: options.map((x, i) => (i === n ? v : x)) })} maxLength={60} />
      ))}
      {d.type === 'ask' && options.length < MAX_OPTIONS && <Button label="Add an answer" ghost onPress={() => set({ options: [...options, ''] })} />}
      {organizer && (
        <>
          <DateField label="Until (optional)" value={d.until} start={now + 86400_000} min={now} optional onChange={(v) => set({ until: v === null ? null : new Date(v).setHours(23, 59, 0, 0) })} />
          <Toggle label="Pin to the top" hint={pinned >= MAX_PINS && !d.pin ? `${MAX_PINS} posts are pinned already. Unpin one first.` : 'Stays above newer posts'} value={d.pin} onChange={(pin) => { if (!pin || pinned < MAX_PINS) set({ pin }); }} />
          <Card>
            <P size={15}>Never write evacuation orders here. People see those in Official alerts, in the agency’s own words.</P>
            <Button ghost label="Open official alerts" onPress={() => router.push('/alerts')} />
          </Card>
        </>
      )}
      {!!note && <P>{note}</P>}
      {sure ? (
        <Card style={{ gap: 10 }}>
          <P>Send this to {people === 1 ? 'the 1 other person here' : `all ${people} other people here`} now? Urgent posts ask everyone to answer.</P>
          <Button label="Yes, send it" onPress={() => void send()} />
          <Button label="Go back" ghost onPress={() => setSure(false)} />
        </Card>
      ) : <Button label={old ? 'Save the change' : organizer ? 'Send' : 'Suggest it'} onPress={() => void send()} />}
      {organizer && !!room && !old && !sure && <Button label="Keep it in the organizers’ room" ghost onPress={() => void keep()} />}
      {!!shared && !sure && <Button label="Delete this draft" ghost onPress={() => void engine.removeItem(shared).then(close)} />}
      {!!old && <P mute size={14}>If you change the words, the post says so, people see it as new, and an urgent one asks for “Got it” again.</P>}
    </>
  );
}
