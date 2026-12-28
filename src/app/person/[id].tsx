// Add or change one person in the network.
import { router, useLocalSearchParams } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { useEffect, useState } from 'react';
import { Linking, Text, View } from 'react-native';
import { Actions } from '../../components/Actions';
import { FacePicker } from '../../components/FacePicker';
import { Links } from '../../components/List';
import { LockGate } from '../../components/LockGate';
import { close, Confirm, Page } from '../../components/Page';
import { Button, Card, Chip, Field, P } from '../../components/ui';
import { couldBe } from '../../db/connected';
import type { Circle } from '../../content/recover';
import { addPerson, getPeople, removePerson, updatePerson, useQuery, type Person } from '../../db';
import { openCard, pickContact, shareMoreContacts } from '../../lib/contacts';
import { safetyPictures } from '../../lib/core/crypto.ts';
import { TYPES, circleOf, readRole, writeRole } from '../../lib/core/types.ts';
import { gotSheets } from '../../lib/core/sheet.ts';
import { faceUri, getFaces, setFace, shrinkFace } from '../../lib/faces';
import { useEngine } from '../../lib/sync';
import { statusLine } from '../../lib/people';
import { useTheme } from '../../lib/theme';

const BLANK = { name: '', types: [] as string[], own: '', circle: 'family' as Circle, phone: '', key: false, check: false, noPhone: false };

const NO_PHONE = 'They are marked “No smartphone”, so they cannot use the app. You can change that below.';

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
  const twice = useQuery(async (d) => (await couldBe(d, id)).length > 0, false, id);
  const [phones, setPhones] = useState<string[]>([]);
  const [note, setNote] = useState('');
  const [open, setOpen] = useState<boolean | null>(null);
  // Why their contact card did not open, when there is something to do about it.
  const [noCard, setNoCard] = useState<'denied' | 'some' | null>(null);
  // The pictures still to compare are the one thing about a connection that needs doing.
  const showPeer = !!peer && (open ?? !peer.verified);
  const face = useQuery(async (d) => (await getFaces(d, id))[id], undefined as string | undefined, id);
  // For someone new, the photo waits here until they are added.
  const [held, setHeld] = useState<string | null>(null);
  const put = (x: Partial<typeof BLANK>) => setF((o) => ({ ...o, ...x }));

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
      // A photo that cannot be read is no reason to stop.
      setHeld(c.photo ? await shrinkFace(c.photo).catch(() => null) : null);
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
    if (adding) {
      const made = await addPerson(db, { name: f.name.trim(), role: writeRole(f.types, f.own), circle: f.circle, phone, iCheckOn: f.check, noPhone: f.noPhone, keyContact: f.key });
      if (held) await setFace(db, made, held);
    } else await updatePerson(db, id, { name: f.name.trim(), role: writeRole(f.types, f.own), circle: f.circle, phone, i_check_on: f.check ? 1 : 0, no_phone: f.noPhone ? 1 : 0, key_contact: f.key ? 1 : 0 });
    if (!another) return close();
    setNote(`${f.name.trim()} added.`);
    setF(BLANK);
    setPhones([]);
    setHeld(null);
    void choose();
  };
  const card = async () => {
    setNote('');
    setNoCard(null);
    try {
      const got = await openCard({ name: f.name, phone: f.phone });
      if (got === 'missing') setNote(`${f.name} is not in this phone’s contacts, by this number or this name.`);
      if (got === 'denied' || got === 'some') setNoCard(got);
    } catch {
      setNote('Their contact card could not be opened. You can find it in your phone’s own contacts.');
    }
  };
  const dial = (scheme: 'tel' | 'sms') => !f.phone ? setNote('Add a phone number first.') : Linking.openURL(`${scheme}:${f.phone.replace(/[^\d+]/g, '')}`).catch(() => setNote('This device cannot do that.'));

  return (
    <Page title={adding ? 'Add someone' : (person as Person).name} sub={person && person.circle !== 'resources' ? statusLine(person) : undefined}>
      {adding && (
        <>
          <Button label="Choose from my contacts" color={t.fire} onPress={choose} />
          <P mute size={14}>Only the person you tap is added. Your contacts are never uploaded, and the number stays on this phone.</P>
        </>
      )}
      <FacePicker name={f.name} src={adding ? (held ? faceUri(held) : undefined) : face} who="This photo stays on this phone. Only you see it." onSave={(data) => (adding ? setHeld(data) : setFace(db, id, data))} />
      {!adding && (
        <Actions rows={[
          { icon: 'call', label: 'Call', off: !f.phone, onPress: () => dial('tel') },
          { icon: 'chatbubble', label: 'Text', off: !f.phone, onPress: () => dial('sms') },
          { icon: 'id-card', label: 'Contact info', onPress: () => void card() },
          { icon: peer ? 'checkmark-circle' : 'phone-portrait', label: peer ? 'Connected' : 'Connect', off: !peer && f.noPhone, open: peer ? showPeer : undefined, onPress: () => (peer ? setOpen(!showPeer) : f.noPhone ? setNote(NO_PHONE) : router.push(`/connect?from=${id}`)) },
          { icon: 'people', label: 'Groups', onPress: () => router.push(`/person-groups?id=${id}`) },
          { icon: 'person-add', label: 'Invite to group', off: f.noPhone, onPress: () => (f.noPhone ? setNote(NO_PHONE) : router.push(`/person-invite?id=${id}`)) },
        ]} />
      )}
      {!!note && <Card><P>{note}</P></Card>}
      {noCard && (
        <Card>
          <P>{noCard === 'denied' ? 'To open their contact info, this app needs to see your contacts. It looks only on this phone, and nothing is uploaded.' : `This app can see only some of your contacts, and ${f.name} is not one of them.`}</P>
          {noCard === 'denied'
            ? <Button label="Open settings" onPress={() => void Linking.openSettings().catch(() => {})} />
            : <Button label="Choose more contacts" onPress={() => void shareMoreContacts().then((added) => { setNoCard(null); if (added.length) setNote('Now tap Contact info again.'); }).catch(() => setNote('You can choose more contacts for this app in your phone’s settings.'))} />}
        </Card>
      )}
      <LockGate>
        {showPeer && peer && engine && (
          <Card>
            <P>{peer.verified ? 'Your phones are connected, and you did it in person. Their check-ins appear here by themselves.' : 'Your phones are connected, not yet verified. When you are together, check that both phones show the same pictures in the same order.'}</P>
            <Text style={{ fontSize: 34, letterSpacing: 4 }} accessibilityLabel="Pictures to compare">{safetyPictures(engine.me.signPub, peer.sign_pub).join(' ')}</Text>
            {!peer.verified && <Button label="They match" ghost onPress={async () => { await engine.pin(peer.user_id, peer.sign_pub, (await boxOf(db, peer.user_id)), true); setNote('Verified.'); }} />}
            <Button label="Disconnect" ghost onPress={async () => { await engine.disconnect(peer.user_id); setNote('Disconnected. They no longer get your check-ins from this connection.'); }} />
            <Button label="Block" ghost onPress={async () => { await engine.setBlocked(peer.user_id, true); close(); }} />
            <P mute size={13}>Blocking disconnects you and hides anything they send in groups you share. They are not told.</P>
          </Card>
        )}
        {twice && <Links rows={[{ href: `/connected?id=${id}`, title: 'Is this someone you already added?', detail: 'Keep one entry instead of two', icon: 'people-outline' }]} />}
        {theirs && <Links rows={[{ href: `/sheet-view?from=${theirs}`, title: 'Their rescue sheet', detail: 'Who is in their home, and where to look', icon: 'home-outline' }]} />}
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
        <Field wrap label="Anything else (optional)" value={f.own} onChangeText={(own) => put({ own })} placeholder="e.g. 2 doors down" />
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

        {!adding && (
          <Confirm label="Remove from my people" sure={`Remove ${(person as Person).name} from this phone?${peer ? ' This also disconnects your phones.' : ''} They are not told.`} onConfirm={async () => {
            if (peer && engine) await engine.disconnect(peer.user_id);
            await removePerson(db, id);
            close();
          }} />
        )}
      </LockGate>
    </Page>
  );
}
const boxOf = async (db: ReturnType<typeof useSQLiteContext>, user: string) =>
  (await db.getFirstAsync<{ box_pub: string }>('SELECT box_pub FROM peers WHERE user_id = ?', user))!.box_pub;
