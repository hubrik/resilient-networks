// Three questions after a practice or a real event.
import { useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { close, Page, Toggle } from '../components/Page';
import { Button, Field, P } from '../components/ui';
import { getGroup, useQuery } from '../db';
import { useEngine } from '../lib/sync';
import { named } from '../lib/core/kind.ts';

export default function Lessons() {
  const { group: id = '', what = 'After an event' } = useLocalSearchParams<{ group?: string; what?: string }>();
  const engine = useEngine();
  const { group } = useQuery((d) => getGroup(d, id), { group: null, members: [] }, id);
  const [good, setGood] = useState('');
  const [hard, setHard] = useState('');
  const [change, setChange] = useState('');
  const [share, setShare] = useState(true);
  const [note, setNote] = useState('');
  const canShare = group?.state === 'active' && !group.broadcast;
  const save = async () => {
    if (!engine) return;
    const d = { what, good: good.trim(), hard: hard.trim(), change: change.trim() };
    if (!d.good && !d.hard && !d.change) return setNote('Answer at least one.');
    await engine.saveItem(canShare && share ? id : '', 'lesson', d);
    if (d.change) await engine.saveItem('', 'fix', { what: d.change });
    close();
  };
  return (
    <Page title="What we learned" sub={named(group)}>
      <P>Two minutes while it is fresh.</P>
      <Field label="What went well?" value={good} onChangeText={setGood} multiline maxLength={600} />
      <Field label="What was hard?" value={hard} onChangeText={setHard} multiline maxLength={600} />
      <Field label="What one thing will you change?" value={change} onChangeText={setChange} multiline maxLength={200} />
      <P mute size={14}>The one thing you will change goes on your Home page until it is done.</P>
      {canShare && <Toggle label={`Share with ${group.name}`} hint="Off keeps it on this phone." value={share} onChange={setShare} />}
      {!!note && <P>{note}</P>}
      <Button label="Save" onPress={save} />
    </Page>
  );
}
