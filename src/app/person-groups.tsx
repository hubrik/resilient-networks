// The groups one person is in, as far as this phone knows. Without a connection, I can say which member they are.
import { useLocalSearchParams } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { useState } from 'react';
import { Links, type LinkRow } from '../components/List';
import { LockGate } from '../components/LockGate';
import { Page } from '../components/Page';
import { Button, Card, CheckRow, Field, H, P } from '../components/ui';
import { changed, getPeople, getSetting, useQuery, type Person } from '../db';
import { getMembers, getSaid, getSharedGroups, setSaid, type Member, type Said, type SharedGroup } from '../db/shared';
import { matches } from '../lib/core/search.ts';
import { getGroupFaces } from '../lib/faces';
import { useTheme } from '../lib/theme';

/** With more members than this, a search box helps. */
const MANY = 8;

export default function PersonGroups() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const person = useQuery(getPeople, []).find((p) => p.id === id);
  return <Page title="Groups you share" sub={person?.name}><LockGate>{!!person && <Body person={person} />}</LockGate></Page>;
}

function Body({ person }: { person: Person }) {
  const { id, name } = person;
  const db = useSQLiteContext();
  const groups = useQuery(getSharedGroups, null as SharedGroup[] | null)?.filter((g) => g.person === id);
  const faces = useQuery((d) => getGroupFaces(d), {} as Record<string, string>);
  const said = useQuery((d) => getSaid(d, id), null as Said | null, id);
  const connect: LinkRow = { href: `/connect?from=${id}`, icon: 'phone-portrait-outline', title: 'Connect in person', detail: 'When you are together' };
  if (!groups) return null;
  if (groups.length) return (
    <>
      <Links rows={groups.map((g) => ({ key: g.id, href: `/group/${g.id}`, title: g.name, detail: g.type, face: { name: g.name, src: faces[g.id], square: true } }))} />
      <P mute size={14}>Only groups you are in too. You cannot see their other groups.</P>
      {said && (
        <>
          <H size={17}>{said.verified ? `You chose ${said.name}` : 'Not yet verified'}</H>
          <P>{`You said ${name} is the member called ${said.name}.${said.verified ? '' : ' Anyone can type any name, so connect in person to be sure.'}`}</P>
          {!person.no_phone && <Links rows={[connect]} />}
          <Button label={`This is not ${name}`} ghost onPress={async () => { await setSaid(db, id, null); changed(); }} />
        </>
      )}
    </>
  );
  if (person.remote_user) return <P>{`You and ${name} do not share a group that shows its members to you.`}</P>;
  if (person.no_phone) return <P>{`${name} is marked “No smartphone”, so they cannot be in a group in the app.`}</P>;
  return <Choose id={id} name={name} connect={connect} />;
}

function Choose({ id, name, connect }: { id: string; name: string; connect: LinkRow }) {
  const db = useSQLiteContext();
  const t = useTheme();
  const members = useQuery(async (d) => getMembers(d, await getSetting(d, 'userId', '')), null as Member[] | null);
  const [picked, setPicked] = useState<string | null>(null);
  const [search, setSearch] = useState('');
  const [note, setNote] = useState('');
  if (!members) return null;
  const them = members.find((m) => m.user === picked);
  // The others step aside once one is chosen, so the button is never below a long list.
  const rows = them ? [them] : members.filter((m) => matches(search, m.name, m.groups));
  const save = async () => {
    if (!them) return;
    const ok = await setSaid(db, id, them.user).catch(() => false);
    if (ok) changed();
    else setNote('That did not work. Try again.');
  };
  return (
    <>
      {members.length > 0 ? (
        <>
          <H size={20}>{`Is ${name} in one of your groups?`}</H>
          <P>Choose them to see every group you share.</P>
          {members.length > MANY && !them && <Field label="Search members" value={search} onChangeText={setSearch} autoCorrect={false} />}
          {rows.map((m) => <CheckRow key={m.user} plain label={`${m.name}, in ${m.groups}`} checked={picked === m.user} onToggle={() => setPicked(picked === m.user ? null : m.user)} />)}
          {!rows.length && <P mute>{`Nothing matches “${search.trim()}”.`}</P>}
          {!!note && <Card><P>{note}</P></Card>}
          {them && <Button label={`Yes, this is ${name}`} color={t.fire} onPress={() => void save()} />}
          <P mute size={14}>{`Your choice stays on this phone, and ${name} is not told. Members you already matched to someone are not listed.`}</P>
          <H size={17}>Not in the list?</H>
        </>
      ) : <P>{`None of your groups shows you a member who could be ${name}.`}</P>}
      <Links rows={[connect, { href: `/person-invite?id=${id}`, icon: 'person-add-outline', title: 'Invite to a group', detail: 'Also from a distance' }]} />
    </>
  );
}
