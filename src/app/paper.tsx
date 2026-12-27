// A neighbour without a smartphone: a name, a buddy who checks in person,
// and a printed plan card.
import { useLocalSearchParams } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { close, Confirm, Page } from '../components/Page';
import { Button, Field, P } from '../components/ui';
import { getAnswers, getGroup, useQuery, type Paper } from '../db';
import { printCard } from '../lib/print';
import { useEngine } from '../lib/sync';
import { useTheme } from '../lib/theme';

export default function PaperScreen() {
  const { group: gid, id } = useLocalSearchParams<{ group: string; id?: string }>();
  const t = useTheme();
  const engine = useEngine();
  const { group } = useQuery((d) => getGroup(d, gid), { group: null, members: [] }, gid);
  const saved = useQuery((d) => (id ? d.getFirstAsync<Paper>('SELECT * FROM paper WHERE id = ?', id) : Promise.resolve(null)), null, id);
  const answers = useQuery(getAnswers, {});
  const [f, setF] = useState({ name: '', phone: '', buddy: '', note: '' });
  const [msg, setMsg] = useState('');
  const loaded = useRef(false);
  useEffect(() => {
    if (!saved || loaded.current) return;
    loaded.current = true;
    setF({ name: saved.name, phone: saved.phone, buddy: saved.buddy, note: saved.note });
  }, [saved]);
  if (!engine || !group) return null;
  const save = async () => {
    if (!f.name.trim()) return setMsg('Add a name first.');
    await engine.savePaper(gid, { id, name: f.name.trim(), phone: f.phone.trim(), buddy: f.buddy.trim(), note: f.note.trim() });
    close();
  };
  const plan = answers.plan ?? {};
  return (
    <Page title={id ? f.name || 'Member' : 'Someone without a smartphone'}>
      <P>Ask them first. Members of {group.name} will see their name, phone number, buddy and whether they are safe.</P>
      <Field label="Name" value={f.name} onChangeText={(name) => setF({ ...f, name })} />
      <Field label="Home phone (optional)" value={f.phone} onChangeText={(phone) => setF({ ...f, phone })} keyboardType="phone-pad" />
      <Field wrap label="Buddy who checks on them in person" value={f.buddy} onChangeText={(buddy) => setF({ ...f, buddy })} placeholder="e.g. Jordan, next door" />
      <Field label="Private note, only on this phone" value={f.note} onChangeText={(note) => setF({ ...f, note })} multiline placeholder="e.g. Hard of hearing, knock loudly" />
      <Button label="Save" color={t.fire} onPress={save} />
      <Button label="Print a plan card" ghost onPress={() => {
        const s = (v: unknown) => String(v ?? '');
        printCard({ name: f.name, buddy: f.buddy, buddyPhone: '', meet: s(plan.meet), meetFar: '', route: s(answers.routes?.main), contact: '', group: group.name }).catch(() => setMsg('Could not print. Try again.'));
      }} />
      <P mute size={14}>The card starts with your own meeting place and route. Lines left empty can be filled in by hand together.</P>
      {!!msg && <P>{msg}</P>}
      {!!id && <Confirm label="Remove" sure={`Remove ${f.name} from this group's list?`} onConfirm={async () => { await engine.removePaper(id); close(); }} />}
    </Page>
  );
}
