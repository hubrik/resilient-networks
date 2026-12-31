// The first minutes, from the inside out: you, then your family, your circles and your town (level.tsx).
// Everything can be skipped, and Emergency works from the first screen.
import { Redirect, router, useLocalSearchParams } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { useState } from 'react';
import { Text, View } from 'react-native';
import { saveMyName } from '../components/MyName';
import { Page } from '../components/Page';
import { Button, Card, Chip, Field, H, P } from '../components/ui';
import { Rings } from '../components/Rings';
import { getPeople, setAnswer, setSetting, useQuery } from '../db';
import { onward } from '../lib/nav';
import { useRegion } from '../lib/region';
import { useTheme } from '../lib/theme';

const HOME = [['1', 'Just me'], ['2', '2 of us'], ['3', '3'], ['4', '4'], ['5', '5 or more']];
const NEEDS = ['Mobility', 'Daily medication', 'Powered medical equipment', 'Young children', 'None'];

export default function Welcome() {
  const { step } = useLocalSearchParams<{ step?: string }>();
  const db = useSQLiteContext();
  const t = useTheme();
  const region = useRegion();
  const [name, setName] = useState('');
  const people = useQuery(getPeople, []);
  const [hood, setHood] = useState('');
  const [town, setTown] = useState('');
  const [size, setSize] = useState('');
  const [needs, setNeeds] = useState<string[]>([]);
  const sos = <Button label="I have an emergency now" color={t.red} onPress={() => router.push('/emergency')} />;

  if (step === 'win') {
    return (
      <Page title="Step 1 of 4: You" closeLabel={null}>
        <H size={24}>Who would you want to reach first?</H>
        <P>In an emergency, the first question is always the same: is everyone okay? Someone who lives far away is ideal, because long-distance texts often get through when local ones do not.</P>
        {people.length > 0 && <Card><P>{`Added: ${people.map((p) => p.name).join(', ')}`}</P></Card>}
        <Button label={people.length ? 'Add someone else' : 'Add someone from my contacts'} ghost={people.length > 0} color={t.fire} onPress={() => router.push('/person/new?pick=1')} />
        {people.length > 0 ? <Button label="Continue" color={t.fire} onPress={() => onward('/level?at=family&welcome=1')} />
          : <Button label="Do this later" ghost onPress={() => onward('/level?at=family&welcome=1')} />}
        <P mute size={14}>What you enter stays on this phone. Nothing is shared until you join or invite someone, and you choose what they see.</P>
        {sos}
      </Page>
    );
  }
  if (step === 'home') {
    if (region.ready && !region.id) return <Redirect href="/welcome" />;
    const next = async () => {
      if (hood.trim()) await setSetting(db, 'neighbourhood', hood.trim());
      if (town.trim()) await setSetting(db, 'town', town.trim());
      if (size) await setAnswer(db, 'household', 'people', size);
      if (needs.length) await setAnswer(db, 'household', 'needs', needs);
      router.replace('/welcome?step=win');
    };
    return (
      <Page title="Step 1 of 4: You" closeLabel={null}>
        <Field label="Your neighbourhood or street (optional)" value={hood} onChangeText={setHood} placeholder="e.g. Heddlestone" />
        <Field label="Your town or city (optional)" value={town} onChangeText={setTown} placeholder="e.g. Nelson" />
        <P mute size={14}>No address needed. They stay on this phone, and help you look for groups that already exist.</P>
        <Text style={{ fontWeight: '700', color: t.ink }}>How many people live with you?</Text>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
          {HOME.map(([v, l]) => <Chip key={v} label={l} on={size === v} onPress={() => setSize(v)} />)}
        </View>
        <Text style={{ fontWeight: '700', color: t.ink }}>Does anyone need extra help?</Text>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
          {NEEDS.map((n) => (
            <Chip key={n} label={n} on={needs.includes(n)} onPress={() => setNeeds(n === 'None' ? ['None'] : needs.includes(n) ? needs.filter((x) => x !== n) : [...needs.filter((x) => x !== 'None'), n])} />
          ))}
        </View>
        <Button label="Continue" color={t.fire} onPress={next} />
        {sos}
      </Page>
    );
  }
  return (
    <Page title="Welcome" closeLabel={null}>
      <View style={{ backgroundColor: t.lake2, borderRadius: 20, padding: 12 }}><Rings lit={{ you: 1, family: 0, near: 0, town: 0 }} width="76%" /></View>
      <H size={26}>Start with you, then work outward</H>
      <P>First yourself, then your family, your circles (neighbours, relatives and friends) and your town. This app helps you all get ready for an emergency, and guides you through one. It works without internet.</P>
      <Field label="What should people call you?" value={name} onChangeText={setName} autoComplete="given-name" placeholder="First name is fine" />
      <Button label="Continue" color={t.fire} onPress={async () => {
        if (name.trim()) await saveMyName(db, name);
        router.replace('/region?welcome=1');
      }} />
      {sos}
      <Card>
        <P size={14}>This app does not replace 911 or official alerts. If you are in danger, call 911.</P>
      </Card>
      <Button label="I'm moving from another phone" ghost onPress={() => router.push('/move')} />
      <Button label="I have my 12 backup words" ghost onPress={() => router.push('/account?recover=1')} />
    </Page>
  );
}
