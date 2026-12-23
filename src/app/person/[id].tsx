// Add or change one person in the network.
import { router, useLocalSearchParams } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { useEffect, useState } from 'react';
import { Linking, Text, View } from 'react-native';
import { Links } from '../../components/List';
import { close, Page } from '../../components/Page';
import { Button, Card, Chip, Field, H, P } from '../../components/ui';
import type { Circle } from '../../content/recover';
import { getSharedGroups, type SharedGroup } from '../../db/shared';
import { addPerson, getPeople, removePerson, updatePerson, useQuery, type Person } from '../../db';
import { pickContact } from '../../lib/contacts';
import { safetyPictures } from '../../lib/core/crypto.ts';
import { TYPES, circleOf, readRole, writeRole } from '../../lib/core/types.ts';
import { gotSheets } from '../../lib/core/sheet.ts';
import { useEngine } from '../../lib/sync';
import { useTheme } from '../../lib/theme';

const BLANK = { name: '', types: [] as string[], own: '', circle: 'family' as Circle, phone: '', key: false, check: false, noPhone: false };

export default function PersonScreen() {
  const { id, pick } = useLocalSearchParams<{ id: string; pick?: string }>();
  const person = useQuery(getPeople, []).find((p) => p.id === id);
  if (id !== 'new' && !person) return null;
  return <PersonForm id={id} pick={pick} person={person} />;
}

function PersonForm({ id, pick, person }: { id: string; pick?: string; person?: Person }) {
  const db = useSQLiteContext();
  const t = useTheme();
  const engine = useEngine();
  const adding = id === 'new';
  const peer = useQuery(
    (d) => d.getFirstAsync<{ user_id: string; sign_pub: string; verified: number }>('SELECT r.* FROM peers r JOIN people p ON p.remote_user = r.user_id WHERE p.id = ?', id), null,
  );
  const theirs = useQuery(async (d) => (await gotSheets(d)).find((x) => x.user === person?.remote_user)?.group ?? null, null, `${person?.remote_user}`);
  const [f, setF] = useState(person
    ? { name: person.name, ...readRole(person.role, person.circle), circle: person.circle, phone: person.phone ?? '', key: !!person.key_contact, check: !!person.i_check_on, noPhone: !!person.no_phone }
    : BLANK);
  const [phones, setPhones] = useState<string[]>([]);
  const [note, setNote] = useState('');
  const put = (x: Partial<typeof BLANK>) => setF((o) => ({ ...o, ...x }));

  const groups = useQuery(getSharedGroups, [] as SharedGroup[]).filter((g) => g.person === id);
  const tick = (x: (typeof TYPES)[number]) => {
    const on = !f.types.includes(x.label);
    const types = on ? [...f.types, x.label] : f.types.filter((l) => l !== x.label);
    // Ticking turns on what the type usually means. Unticking leaves other choices alone.
    put({ types, circle: circleOf(types), ...(on && x.key && { key: true }), ...(x.check && { check: on }) });
  };

  const choose = async () => {
    try {
      const c = await pickContact();
      if (c === 'denied') return setNote('Contacts are turned off for this app. You can type the name and number instead.');
      if (!c) return;
      put({ name: c.name, phone: c.phones[0] ?? '' });
      setPhones(c.phones);
      setNote('');
    } catch {
      setNote('The contact list could not be opened. You can type the name and number instead.');
    }
  };
  useEffect(() => {
    if (!pick) return;
    // iPhones cannot open the contact list while this screen is still sliding in.
    const timer = setTimeout(() => void choose(), 600);
    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const save = async (another = false) => {
    if (!f.name.trim()) return setNote('Add a name first.');
    const phone = f.phone.trim();
    if (adding) await addPerson(db, { name: f.name.trim(), role: writeRole(f.types, f.own), circle: f.circle, phone, iCheckOn: f.check, noPhone: f.noPhone, keyContact: f.key });
    else await updatePerson(db, id, { name: f.name.trim(), role: writeRole(f.types, f.own), circle: f.circle, phone, i_check_on: f.check ? 1 : 0, no_phone: f.noPhone ? 1 : 0, key_contact: f.key ? 1 : 0 });
    if (!another) return close();
    setNote(`${f.name.trim()} added.`);
    setF(BLANK);
    setPhones([]);
    void choose();
  };
  const dial = (scheme: 'tel' | 'sms') => Linking.openURL(`${scheme}:${f.phone.replace(/[^\d+]/g, '')}`).catch(() => setNote('This device cannot do that.'));

  return (
    <Page title={adding ? 'Add someone' : (person as Person).name}>
      {adding && (
        <>
          <Button label="Choose from my contacts" color={t.fire} onPress={choose} />
          <P mute size={14}>Only the person you tap is added. Your contacts are never uploaded, and the number stays on this phone.</P>
        </>
      )}
      {!adding && !!f.phone && (
        <View style={{ flexDirection: 'row', gap: 10 }}>
          <Button label="Call" onPress={() => dial('tel')} style={{ flex: 1 }} />
          <Button label="Text" onPress={() => dial('sms')} style={{ flex: 1 }} />
        </View>
      )}
      {!!note && <Card><P>{note}</P></Card>}
      {groups.length > 0 && (
        <>
          <H size={17}>Groups you share</H>
          <Links rows={groups.map((g) => ({ href: `/group/${g.id}`, title: g.name, icon: 'people-outline' }))} />
        </>
      )}
      <Field label="Name" value={f.name} onChangeText={(name) => put({ name })} placeholder="e.g. Jordan" />
      <Field label="Phone number" value={f.phone} onChangeText={(phone) => put({ phone })} keyboardType="phone-pad" placeholder="Used for calls and texts" />
      {phones.length > 1 && (
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
          {phones.map((p) => <Chip key={p} label={p} on={f.phone === p} onPress={() => put({ phone: p })} />)}
        </View>
      )}
      <Text style={{ fontWeight: '700', color: t.ink }}>Who are they to you?</Text>
      <P mute size={14}>Tap all that fit. Only you see this.</P>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
        {TYPES.map((x) => <Chip key={x.label} label={x.label} on={f.types.includes(x.label)} onPress={() => tick(x)} />)}
      </View>
      <Field label="Anything else (optional)" value={f.own} onChangeText={(own) => put({ own })} placeholder="e.g. 2 doors down" />
      <Text style={{ fontWeight: '700', color: t.ink }}>In an emergency</Text>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
        <Chip label="Text them my check-ins" on={f.key} onPress={() => put({ key: !f.key })} />
        <Chip label="I'll check on them" on={f.check} onPress={() => put({ check: !f.check })} />
        <Chip label="No smartphone" on={f.noPhone} onPress={() => put({ noPhone: !f.noPhone })} />
      </View>
      {adding ? (
        <>
          <Button label="Add" color={t.fire} onPress={() => save()} />
          <Button label="Add, then choose another" ghost onPress={() => save(true)} />
        </>
      ) : (
        <Button label="Save" onPress={() => save()} />
      )}

      {!adding && engine && (
        <Card>
          <H size={17}>Connected phones</H>
          {peer ? (
            <>
              <P>{peer.verified ? 'Verified: you connected in person.' : 'Connected, not yet verified. When you are together, check that both phones show the same pictures in the same order.'}</P>
              <Text style={{ fontSize: 34, letterSpacing: 4 }} accessibilityLabel="Pictures to compare">{safetyPictures(engine.me.signPub, peer.sign_pub).join(' ')}</Text>
              {theirs && <Links rows={[{ href: `/sheet-view?from=${theirs}`, title: 'Their rescue sheet', detail: 'Who is in their home, and where to look', icon: 'home-outline' }]} />}
              {!peer.verified && <Button label="They match" ghost onPress={async () => { await engine.pin(peer.user_id, peer.sign_pub, (await boxOf(db, peer.user_id)), true); setNote('Verified.'); }} />}
              <Button label="Disconnect" ghost onPress={async () => { await engine.disconnect(peer.user_id); setNote('Disconnected. They no longer get your check-ins from this connection.'); }} />
              <Button label="Block" ghost onPress={async () => { await engine.setBlocked(peer.user_id, true); close(); }} />
              <P mute size={13}>Blocking disconnects you and hides anything they send in groups you share. They are not told.</P>
            </>
          ) : (
            <>
              <P>If they use the app, connect in person and their check-ins and the groups you share appear here by themselves.</P>
              <Button label="Connect in person" onPress={() => router.push('/connect')} />
            </>
          )}
        </Card>
      )}
      {!adding && (
        <Button label="Remove from my people" ghost onPress={async () => {
          if (peer && engine) await engine.disconnect(peer.user_id);
          await removePerson(db, id);
          close();
        }} />
      )}
    </Page>
  );
}
const boxOf = async (db: ReturnType<typeof useSQLiteContext>, user: string) =>
  (await db.getFirstAsync<{ box_pub: string }>('SELECT box_pub FROM peers WHERE user_id = ?', user))!.box_pub;
