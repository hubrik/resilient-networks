// Paper for an emergency card: a large sheet for the fridge, a small card for the wallet.
import { useLocalSearchParams } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { useState } from 'react';
import { View } from 'react-native';
import { LockGate } from '../components/LockGate';
import { Page } from '../components/Page';
import { Button, Chip, CheckRow, H, P } from '../components/ui';
import { useQuery } from '../db';
import { CARD_FIELDS, type CardKey, type MedCard, type Paper } from '../lib/core/card.ts';
import { printFridge, printWallet } from '../lib/print';
import { useTheme } from '../lib/theme';
import { getCard, saveCard } from '../lib/vital';

export default function CardPrint() {
  const { id } = useLocalSearchParams<{ id?: string }>();
  const c = useQuery((d) => getCard(d, id), null as MedCard | null, id);
  return <Page title="Print the card" sub={c?.full}><LockGate>{c && <Body c={c} id={id} />}</LockGate></Page>;
}

const TEXT: Record<Paper, string> = {
  fridge: 'One page in large type. Paramedics are trained to look on the fridge for medical papers. Keep it inside your home.',
  wallet: 'A small card to cut out and carry with your ID.',
};
function Body({ c, id }: { c: MedCard; id?: string }) {
  const db = useSQLiteContext();
  const t = useTheme();
  const [paper, setPaper] = useState<Paper>('fridge');
  const [note, setNote] = useState('');
  const filled = CARD_FIELDS.filter((f) => c[f.key].trim());
  const toggle = (k: CardKey) => {
    const hide = c.hide[paper];
    void saveCard(db, { ...c, hide: { ...c.hide, [paper]: hide.includes(k) ? hide.filter((x) => x !== k) : [...hide, k] } }, id);
  };
  if (!filled.length) return <P>Fill in the card first, then print it here.</P>;
  return (
    <>
      <View style={{ flexDirection: 'row', gap: 8 }}>
        <Chip label="Fridge sheet" on={paper === 'fridge'} onPress={() => setPaper('fridge')} />
        <Chip label="Wallet card" on={paper === 'wallet'} onPress={() => setPaper('wallet')} />
      </View>
      <P>{TEXT[paper]}</P>
      <H size={17}>What it shows</H>
      {filled.map((f) => <CheckRow key={f.key} plain label={f.label} checked={!c.hide[paper].includes(f.key)} onToggle={() => toggle(f.key)} />)}
      <Button label="Print" icon="print-outline" color={t.fire} onPress={() => { setNote(''); (paper === 'fridge' ? printFridge : printWallet)(c).catch(() => setNote('Printing did not work on this device.')); }} />
      {!!note && <P>{note}</P>}
      <P mute size={14}>Anyone who finds the paper can read it. When the card changes, print it again and throw out the old one.</P>
    </>
  );
}
