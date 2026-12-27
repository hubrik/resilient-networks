// The organizers' room: notes, people who may need help, and drafts, for the organizers who were let in and nobody else.
import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';
import { Adder } from '../components/Adder';
import { Links } from '../components/List';
import { LockGate } from '../components/LockGate';
import { Confirm, Page } from '../components/Page';
import { Button, Card, Field, H, P } from '../components/ui';
import { getGroup, getItems, getRoom, useQuery, type Item } from '../db';
import { useEngine } from '../lib/sync';
import { when } from '../lib/when';
import { named } from '../lib/core/kind.ts';

const list = (names: string[]) => (names.length > 1 ? `${names.slice(0, -1).join(', ')} and ${names[names.length - 1]}` : names[0]);

export default function Room() {
  const { group: id = '' } = useLocalSearchParams<{ group?: string }>();
  const { group } = useQuery((d) => getGroup(d, id), { group: null, members: [] }, id);
  const organizer = !!group && (group.state === 'local' || (group.state === 'active' && group.role === 'organizer'));
  return (
    <Page title="Organizers’ room" sub={named(group)}>
      <LockGate>{organizer ? <Body id={id} /> : <P>Only organizers can open this page.</P>}</LockGate>
    </Page>
  );
}

function Body({ id }: { id: string }) {
  const room = useQuery((d) => getRoom(d, id), undefined, id);
  const engine = useEngine();
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);
  if (room === undefined) return null;
  if (!engine) return <P>This needs the version of the app that connects to other phones.</P>;
  if (!room) return (
    <>
      <P>A private place for planning notes, news you are not ready to send, and people who may need help. Members cannot read it.</P>
      <P>You start alone in it, and choose which organizers to let in. Everyone in the group can see that a room was opened, but not what is in it.</P>
      {!!note && <P>{note}</P>}
      <Button label={busy ? 'Opening' : 'Open the room'} onPress={() => {
        if (busy) return;
        setBusy(true);
        setNote('');
        engine.openRoom(id).catch((e: Error) => setNote(e.message)).finally(() => setBusy(false));
      }} />
      <P mute size={14}>Opening it needs a connection. After that, it works offline.</P>
    </>
  );
  return <Inside id={id} room={room} />;
}

function Inside({ id, room }: { id: string; room: NonNullable<Awaited<ReturnType<typeof getRoom>>> }) {
  const engine = useEngine()!;
  const items = useQuery((d) => getItems(d, room.id), [], room.id);
  const [note, setNote] = useState('');
  const of = (kind: string) => items.filter((i) => i.kind === kind);
  const inside = room.people.filter((p) => p.inside && !p.me);
  const outside = room.people.filter((p) => !p.inside);
  const drafts = of('draft');
  return (
    <>
      <P>{inside.length ? `You and ${list(inside.map((p) => p.name || 'an organizer'))} can read this. Nobody else can.` : 'Only you can read this.'}</P>
      {room.asks && <P>{room.asks.name || 'An organizer'} is using the room, but your phone has not heard who let them in. Until you let them in, you will not see anything new here. Ask the others first.</P>}
      {outside.map((p) => (
        <Confirm
          key={p.user_id} label={`Let ${p.name || 'an organizer'} in`}
          sure={`${p.name || 'This organizer'} will be able to read everything here, also what was written before. Do this only if you know they are an organizer.`}
          onConfirm={() => engine.letIntoRoom(id, p.user_id).then(() => setNote(''), (e: Error) => setNote(e.message))}
        />
      ))}
      {inside.some((p) => p.waiting) && <P mute size={14}>{list(inside.filter((p) => p.waiting).map((p) => p.name || 'Someone'))} will be let in when you next have a connection.</P>}
      {!!note && <P>{note}</P>}

      <H size={17}>People who may need help</H>
      <P mute size={14}>Ask each person first, and tell them who will see it. Write only what helps you reach them.</P>
      {of('person').map((i) => <Entry key={i.id} item={i} room={room.id} names={PERSON} />)}
      <Adder label="Add a person" ghost>{(close) => <Form names={PERSON} onSave={(d) => engine.saveItem(room.id, 'person', d).then(close)} />}</Adder>

      <H size={17}>Planning notes</H>
      {of('page').map((i) => <Entry key={i.id} item={i} room={room.id} names={NOTE} />)}
      <Adder label="Write a note" ghost>{(close) => <Form names={NOTE} onSave={(d) => engine.saveItem(room.id, 'page', d).then(close)} />}</Adder>

      <H size={17}>News you are not ready to send</H>
      {drafts.length > 0 && <Links rows={drafts.map((i) => ({ key: i.id, href: `/write-post?group=${id}&shared=${i.id}`, icon: 'document-text-outline', title: String((i.data as { title?: string }).title ?? i.data.what), detail: `Changed ${when(i.at)}` }))} />}
      <Button label="Write a draft" ghost onPress={() => router.push(`/write-post?group=${id}`)} />
      {!drafts.length && <P mute size={14}>Choose “Keep it in the organizers’ room” instead of “Send”.</P>}
    </>
  );
}

type Names = { what: string; detail: string; missing: string };
const PERSON: Names = { what: 'Name, and where they are', detail: 'What would help, and who checks on them', missing: 'Write a name first.' };
const NOTE: Names = { what: 'Title', detail: 'Note', missing: 'Write a title first.' };

function Form({ names, start, onSave }: { names: Names; start?: Item['data']; onSave: (d: { what: string; detail: string }) => Promise<unknown> }) {
  const [what, setWhat] = useState(start?.what ?? '');
  const [detail, setDetail] = useState(start?.detail ?? '');
  const [note, setNote] = useState('');
  return (
    <>
      <Field label={names.what} value={what} onChangeText={setWhat} maxLength={120} />
      <Field label={names.detail} value={detail} onChangeText={setDetail} multiline maxLength={2000} />
      {!!note && <P>{note}</P>}
      <Button label="Save" onPress={() => (what.trim() ? void onSave({ what: what.trim(), detail: detail.trim() }) : setNote(names.missing))} />
    </>
  );
}

function Entry({ item, room, names }: { item: Item; room: string; names: Names }) {
  const engine = useEngine()!;
  const [editing, setEditing] = useState(false);
  return (
    <Card style={{ gap: 8 }}>
      {editing ? (
        <>
          <Form names={names} start={item.data} onSave={(d) => engine.saveItem(room, item.kind, d, item.id).then(() => setEditing(false))} />
          <Button label="Cancel" ghost onPress={() => setEditing(false)} />
          <Confirm label="Delete" sure="It goes from every organizer’s phone." onConfirm={() => engine.removeItem(item.id)} />
        </>
      ) : (
        <>
          <View style={{ gap: 4 }}>
            <H size={17}>{item.data.what}</H>
            {!!item.data.detail && <P>{item.data.detail}</P>}
          </View>
          <Button label="Change" ghost onPress={() => setEditing(true)} />
        </>
      )}
    </Card>
  );
}
