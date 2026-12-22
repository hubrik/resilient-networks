// Start a group: a name and what kind it is.
import { router, useLocalSearchParams } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { useState } from 'react';
import { Text, View } from 'react-native';
import { Page } from '../components/Page';
import { Button, Chip, Field, P } from '../components/ui';
import { GROUP_KINDS, addGroup, getSetting, useQuery } from '../db';
import { useTheme } from '../lib/theme';

export default function NewGroup() {
  const db = useSQLiteContext();
  const t = useTheme();
  const hood = useQuery((d) => getSetting(d, 'neighbourhood', ''), '');
  const { kind: asked } = useLocalSearchParams<{ kind?: string }>();
  const [name, setName] = useState('');
  const [kind, setKind] = useState<string>(GROUP_KINDS.find((k) => k === asked) ?? 'Family');
  const [note, setNote] = useState('');
  const create = async () => {
    if (!name.trim()) return setNote('Give it a name first.');
    router.replace(`/group/${await addGroup(db, name.trim(), kind)}`);
  };
  return (
    <Page title="Start a group">
      <Field label="Name" value={name} onChangeText={setName} maxLength={80} placeholder={`e.g. ${hood || 'Our street'}`} />
      <Text style={{ fontWeight: '700', color: t.ink }}>Who is it for?</Text>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
        {GROUP_KINDS.map((k) => <Chip key={k} label={k} on={kind === k} onPress={() => setKind(k)} />)}
      </View>
      {!!note && <P>{note}</P>}
      <Button label="Create group" color={t.fire} onPress={create} />
      <P mute size={14}>It stays on this phone until you invite someone. You choose what each group can see.</P>
    </Page>
  );
}
