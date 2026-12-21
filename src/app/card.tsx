// Emergency card: what a first responder needs to know. Only on this phone
// and on paper; it is never shared with a group.
import { useSQLiteContext } from 'expo-sqlite';
import { useState } from 'react';
import { Platform, Text } from 'react-native';
import { LockGate } from '../components/LockGate';
import { useMyName } from '../components/MyName';
import { Page, Toggle } from '../components/Page';
import { Button, Card, Field, H, P } from '../components/ui';
import { getAnswers, getSetting, setSetting, useQuery } from '../db';
import { printWallet } from '../lib/print';

export type MedCard = { full: string; born: string; conditions: string; meds: string; allergies: string; health: string; contact: string; show: boolean };
export const EMPTY_CARD: MedCard = { full: '', born: '', conditions: '', meds: '', allergies: '', health: '', contact: '', show: false };
const FIELDS: [Exclude<keyof MedCard, 'show'>, string][] = [
  ['full', 'Full name'], ['born', 'Date of birth'], ['conditions', 'Medical conditions'], ['meds', 'Medications and doses'],
  ['allergies', 'Allergies'], ['health', 'Health card number (optional)'], ['contact', 'Who to call'],
];
/** What a responder sees. Leaves out the health card number, which they do not need on a screen. */
export function CardView({ c }: { c: MedCard }) {
  return (
    <Card>
      {FIELDS.filter(([k]) => k !== 'health' && c[k]).map(([k, label]) => (
        <P key={k}><Text style={{ fontWeight: '700' }}>{label}: </Text>{c[k]}</P>
      ))}
    </Card>
  );
}

export default function CardPage() {
  return <Page title="Emergency card"><LockGate><Load /></LockGate></Page>;
}
function Load() {
  const saved = useQuery<MedCard | null>((d) => getSetting(d, 'card', EMPTY_CARD), null);
  const contact = useQuery<string | null>(async (d) => String((await getAnswers(d)).plan?.contact ?? ''), null);
  const name = useMyName();
  if (!saved || contact === null || name === null) return null;
  return <Edit start={{ ...saved, full: saved.full || name, contact: saved.contact || contact }} />;
}
function Edit({ start }: { start: MedCard }) {
  const db = useSQLiteContext();
  const [c, setC] = useState(start);
  const [note, setNote] = useState('');
  const save = async (next: MedCard) => {
    setC(next);
    await setSetting(db, 'card', next);
  };
  return (
    <>
      <P>For a first responder, if you cannot speak for yourself. It stays on this phone and is never shared with a group.</P>
      {FIELDS.map(([k, label]) => (
        <Field key={k} label={label} value={c[k]} onChangeText={(v) => setC((x) => ({ ...x, [k]: v }))} onBlur={() => save(c)} multiline={k === 'conditions' || k === 'meds' || k === 'allergies'} maxLength={400} />
      ))}
      <Button label="Save" onPress={() => save(c).then(() => setNote('Saved.'))} />
      <Button label="Print a wallet card" ghost onPress={() => save(c).then(() => printWallet(c)).catch(() => setNote('Printing did not work on this device.'))} />
      {!!note && <P>{note}</P>}
      <Toggle label="Show it from the Emergency screen" hint="Anyone holding your unlocked phone can then open it from Emergency, without the app lock." value={c.show} onChange={(show) => save({ ...c, show })} />
      <H size={17}>On your lock screen</H>
      <P>{Platform.OS === 'ios'
        ? 'Responders look for the Medical ID on iPhones. Open the Health app, tap your picture, then Medical ID, and turn on Show When Locked. Copy the details from here.'
        : 'Responders look for the phone\'s own emergency information. Open Settings, then Safety and emergency, then Medical information, and copy the details from here.'}</P>
    </>
  );
}
