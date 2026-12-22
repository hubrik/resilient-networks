// The first minute: name, where you live, who is at home, then a first win.
// Everything can be skipped, and Emergency works from the first screen.
import { Redirect, router, useLocalSearchParams } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { useState } from 'react';
import { Text, View } from 'react-native';
import { saveMyName } from '../components/MyName';
import { Page } from '../components/Page';
import { Button, Card, Chip, Field, H, P } from '../components/ui';
import { setAnswer, setSetting } from '../db';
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
  const [hood, setHood] = useState('');
  const [size, setSize] = useState('');
  const [needs, setNeeds] = useState<string[]>([]);
  const sos = <Button label="I have an emergency now" color={t.red} onPress={() => router.push('/emergency')} />;

  if (step === 'win') {
    return (
      <Page title="You're set up" closeLabel={null}>
        <H size={24}>Your first two-minute win</H>
        <P>In an emergency, the first question is always the same: is everyone okay? Add one person you would want to reach. Someone who lives far away is ideal, because long-distance texts often get through when local ones do not.</P>
        <Button label="Add someone from my contacts" color={t.fire} onPress={() => { router.replace('/'); router.push('/person/new?pick=1'); }} />
        <Button label="Join my group or neighbourhood" onPress={() => { router.replace('/'); router.push('/join'); }} />
        <Button label="Look around first" ghost onPress={() => router.replace('/')} />
        <P mute size={14}>What you enter stays on this phone. Nothing is shared until you join or invite someone, and you choose what they see.</P>
      </Page>
    );
  }
  if (step === 'home') {
    if (region.ready && !region.id) return <Redirect href="/welcome" />;
    const next = async () => {
      if (hood.trim()) await setSetting(db, 'neighbourhood', hood.trim());
      if (size) await setAnswer(db, 'household', 'people', size);
      if (needs.length) await setAnswer(db, 'household', 'needs', needs);
      router.replace('/welcome?step=win');
    };
    return (
      <Page title="Your home" closeLabel={null}>
        <Field label="Your neighbourhood or street (optional)" value={hood} onChangeText={setHood} placeholder="e.g. Heddlestone" />
        <P mute size={14}>No address needed. It stays on this phone and suggests a name when you start a group.</P>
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
      <H size={26}>Ready together, in about a minute</H>
      <P>This app helps you get ready for emergencies, guides you through one, and lets the people around you know you are okay. It works without internet.</P>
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
