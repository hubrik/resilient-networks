// "If I die": one page to print and keep with the will. It points to things; it is never the thing itself.
import { useSQLiteContext } from 'expo-sqlite';
import { useState } from 'react';
import { Text } from 'react-native';
import { LockGate } from '../components/LockGate';
import { useMyName } from '../components/MyName';
import { Page } from '../components/Page';
import { Tick } from '../components/Task';
import { Button, Card, H, LinkButton, P } from '../components/ui';
import { checkedOn, Fields, StillRight } from '../components/Vital';
import { setSetting, useQuery } from '../db';
import { LETTER_FIELDS, letterReady, looksSecret, type Letter, type LetterTick } from '../lib/core/letter.ts';
import { printLetter } from '../lib/print';
import { useTheme } from '../lib/theme';
import { getLetter, getMyCard } from '../lib/vital';

const TICKS: { key: LetterTick; label: string; info: string; link: { label: string; url: string } }[] = [
  { key: 'notice', label: 'Tell the wills registry where my will is', info: 'In BC, a wills notice tells the province where your will is kept. While you are alive, only you or a lawyer can search for it.', link: { label: 'BC wills registry', url: 'https://www2.gov.bc.ca/gov/content/life-events/death/wills-registry' } },
  { key: 'organ', label: 'Decide about organ donation', info: 'Hospital staff check the registry, and your family is shown your form. Writing it in this app does not count as consent.', link: { label: 'BC Transplant: register your decision', url: 'https://www.transplant.bc.ca/organ-donation/register-as-an-organ-donor/about-the-organ-donor-registry' } },
  { key: 'apple', label: 'Name an Apple Legacy Contact', info: 'For an iPhone, iPad or Mac. That person can ask Apple for your photos, notes and mail, but not your saved passwords.', link: { label: 'Apple: add a Legacy Contact', url: 'https://support.apple.com/102631' } },
  { key: 'google', label: 'Set up Google Inactive Account Manager', info: 'Google tells the people you choose after your account has been quiet for as long as you set.', link: { label: 'Google: Inactive Account Manager', url: 'https://support.google.com/accounts/answer/3036546' } },
];

export default function LetterPage() {
  return <Page title="If I die"><LockGate><Load /></LockGate></Page>;
}
function Load() {
  const l = useQuery(getLetter, null as Letter | null);
  const card = useQuery(getMyCard, null as Awaited<ReturnType<typeof getMyCard>> | null);
  const name = useMyName();
  return l && card && name !== null && <Edit start={l} name={card.full || name} />;
}
function Edit({ start, name }: { start: Letter; name: string }) {
  const db = useSQLiteContext();
  const t = useTheme();
  const [l, setL] = useState(start);
  const [note, setNote] = useState('');
  const save = async (next: Letter) => {
    setL(next);
    await setSetting(db, 'letter', next);
  };
  const keep = () => save({ ...l, checked: Date.now() });
  const secret = looksSecret(l);
  return (
    <>
      <P>One page that tells your family where things are and who to call. Print it, and keep it with your will.</P>
      <Card style={{ borderLeftWidth: 5, borderLeftColor: t.fire }}>
        <Text style={{ fontWeight: '800', color: t.ink }}>This is not a will</Text>
        <P size={15}>Do not write who should get what. That belongs in your will, which needs its own signing and witnesses.</P>
      </Card>
      <StillRight checked={start.checked} onYes={() => void keep()} />
      <Fields fields={LETTER_FIELDS} value={l} onChange={(k, v) => setL((o) => ({ ...o, [k]: v }))} />
      {secret && <P>It looks as if there is a password or PIN in here. Leave those out: write where they are kept instead.</P>}
      <Button label="Save" color={t.fire} onPress={() => void keep().then(() => setNote('Saved on this phone. Your family cannot open it here, so print it.'))} />
      {letterReady(l) && <Button label="Print the page" icon="print-outline" ghost onPress={() => { setNote(''); void keep().then(() => printLetter(name, l)).catch(() => setNote('Printing did not work on this device.')); }} />}
      {!!note && <P>{note}</P>}
      <P mute size={14}>{checkedOn(l.checked)}. It stays on this phone, and nobody is told anything by this app if you die or go quiet.</P>
      <H size={18}>Also worth doing</H>
      {TICKS.map((x) => (
        <Card key={x.key}>
          <Tick label={x.label} checked={!!l.done[x.key]} onToggle={() => void save({ ...l, done: { ...l.done, [x.key]: !l.done[x.key] } })} />
          <P mute size={14}>{x.info}</P>
          <LinkButton link={x.link} />
        </Card>
      ))}
      <P mute size={13}>Not legal advice, and not yet reviewed by a lawyer.</P>
    </>
  );
}
