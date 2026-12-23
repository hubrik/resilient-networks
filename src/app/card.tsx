// One emergency card: what a first responder needs to know. Only on this phone
// and on paper; it is never shared with a group.
import * as Crypto from 'expo-crypto';
import { router, useLocalSearchParams } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { useState } from 'react';
import { Platform, Text } from 'react-native';
import { Links } from '../components/List';
import { LockGate } from '../components/LockGate';
import { useMyName } from '../components/MyName';
import { close, Confirm, Page, Toggle } from '../components/Page';
import { Button, Card, P } from '../components/ui';
import { checkedOn, Fields, Lines, RemindMe, StillRight } from '../components/Vital';
import { getAnswers, useQuery } from '../db';
import { CARD_FIELDS, EMPTY_CARD, FORM_LINE, needsCopy, screenLines, type CardKey, type MedCard } from '../lib/core/card.ts';
import { useTheme } from '../lib/theme';
import { getCard, removeCard, saveCard } from '../lib/vital';

/** What a responder sees. Leaves out the health card number, which they do not need on a screen. */
export function CardView({ c }: { c: MedCard }) {
  return (
    <>
      <Lines rows={screenLines(c)} />
      {c.form && <Card><P>{FORM_LINE}</P></Card>}
      <P mute size={14}>{checkedOn(c.checked)}.</P>
    </>
  );
}

/** `id` is a card for someone else, or "new" to add one. Without it, this person's own. */
export default function CardPage() {
  const { id } = useLocalSearchParams<{ id?: string }>();
  return <Page title={id === 'new' ? 'Add a card' : id ? 'Emergency card' : 'My emergency card'}><LockGate><Load key={id} id={id} /></LockGate></Page>;
}
function Load({ id }: { id?: string }) {
  const adding = id === 'new';
  const saved = useQuery<MedCard | null | undefined>((d) => (adding ? Promise.resolve(EMPTY_CARD) : getCard(d, id)), undefined);
  const contact = useQuery<string | null>(async (d) => String((await getAnswers(d)).plan?.contact ?? ''), null);
  const name = useMyName();
  if (saved === undefined || contact === null || name === null) return null;
  if (!saved) return <P>This card is not on this phone.</P>;
  return <Edit id={id} saved={saved} start={id ? saved : { ...saved, full: saved.full || name, contact: saved.contact || contact }} />;
}
function Edit({ id, saved, start }: { id?: string; saved: MedCard; start: MedCard }) {
  const db = useSQLiteContext();
  const t = useTheme();
  const adding = id === 'new';
  const mine = !id;
  const [c, setC] = useState(start);
  const [more, setMore] = useState(() => CARD_FIELDS.some((f) => f.more && start[f.key]));
  const [note, setNote] = useState('');
  const put = (x: Partial<MedCard>) => setC((o) => ({ ...o, ...x }));
  const typed = (key: CardKey, v: string) => put({ [key]: v });
  const save = async () => {
    if (!mine && !c.full.trim()) return setNote('Add a name first.');
    // Where it was copied and what is printed are chosen on other pages, so those are kept as they were saved.
    const next = { ...c, hide: saved.hide, copied: saved.copied, checked: Date.now() };
    setC(next);
    const at = adding ? Crypto.randomUUID() : id;
    await saveCard(db, next, at);
    if (adding) return router.replace(`/card?id=${at}`);
    setNote(mine && needsCopy(next) ? "Saved. Your phone's own medical screen still shows the old details." : 'Saved.');
  };
  const q = id ? `?id=${id}` : '';
  return (
    <>
      <P>{mine ? 'For a first responder, if you cannot speak for yourself.' : 'For a first responder, if they cannot speak for themselves.'} It stays on this phone and is never sent to anyone.</P>
      <StillRight checked={saved.checked} onYes={() => void save()} />
      {mine && needsCopy(saved) && (
        <Card style={{ borderLeftWidth: 5, borderLeftColor: t.fire }}>
          <Text style={{ fontWeight: '800', fontSize: 17, color: t.ink }}>Your phone still shows the old details</Text>
          <P>This card changed after you copied it to your phone&apos;s medical screen.</P>
          <Button label="Copy it again" onPress={() => router.push('/card-phone')} />
        </Card>
      )}
      <Fields fields={CARD_FIELDS.filter((f) => !f.more)} value={c} onChange={typed} />
      {more ? (
        <>
          <Fields fields={CARD_FIELDS.filter((f) => f.more)} value={c} onChange={typed} />
          <P mute size={14}>A name here does not give someone the right to decide. In BC that takes a representation agreement. Without one, the law sets who is asked first, starting with a spouse.</P>
        </>
      ) : <Button label="Add more details" icon="add" ghost onPress={() => setMore(true)} />}
      {!more && <P mute size={14}>Who makes health decisions, doctor, pharmacy and health card number.</P>}
      <Toggle label="A signed No CPR or MOST form is on the fridge" hint="The card only says where the form is. Paramedics need the signed form itself, or a MedicAlert No CPR bracelet or necklet." value={c.form} onChange={(form) => put({ form })} />
      <Toggle label="Show it from the Emergency screen" hint="Anyone holding your unlocked phone can then open it from Emergency, without the app lock." value={c.show} onChange={(show) => put({ show })} />
      <Button label="Save" color={t.fire} onPress={() => void save()} />
      {!!note && <P>{note}</P>}
      {!adding && (
        <>
          <Links rows={[
            ...(mine ? [{ href: '/card-phone' as const, title: "Put it on your phone's lock screen", detail: Platform.OS === 'ios' ? 'Medical ID, step by step' : 'Emergency information, step by step', icon: 'lock-closed-outline' as const }] : []),
            { href: `/card-print${q}`, title: 'Print it', detail: 'For the fridge and the wallet', icon: 'print-outline' },
          ]} />
          <P mute size={14}>{checkedOn(saved.checked)}.</P>
          <RemindMe />
          {!mine && <Confirm label="Delete this card" sure={`Delete the card for ${saved.full || 'this person'} from this phone?`} onConfirm={() => void removeCard(db, id!).then(close)} />}
        </>
      )}
      <P mute size={13}>Not yet reviewed by a paramedic.</P>
    </>
  );
}
