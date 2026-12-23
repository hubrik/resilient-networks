// For the desk at a reception centre: what BC's evacuee registration form asks for, on one screen.
import { router } from 'expo-router';
import { LockGate } from '../components/LockGate';
import { Page } from '../components/Page';
import { Button, H, P } from '../components/ui';
import { Lines } from '../components/Vital';
import { useQuery } from '../db';
import type { Pet } from '../lib/core/pets.ts';
import type { Sheet } from '../lib/core/sheet.ts';
import { getPets } from '../lib/pets';
import { getSheet } from '../lib/vital';

export default function SheetRegister() {
  const s = useQuery(getSheet, null as Sheet | null);
  const pets = useQuery(getPets, [] as Pet[]);
  return <Page title="For registration"><LockGate>{s && <Body s={s} pets={pets} />}</LockGate></Page>;
}
function Body({ s, pets }: { s: Sheet; pets: Pet[] }) {
  const kinds = [...new Set(pets.map((p) => p.type || 'Other'))].map((k) => `${k}: ${pets.filter((p) => (p.type || 'Other') === k).length}`);
  const missing = s.people.filter((p) => !p.born).map((p) => p.name);
  return (
    <>
      <P>Hold this up, or read it out, at a reception centre. Take your ID as well.</P>
      <H size={18}>People in the household</H>
      <Lines rows={s.people.map((p, i) => [`${i + 1}. ${p.name}`, p.born ? `Born ${p.born}` : 'Birth date not filled in'])} />
      <Lines rows={[['Home address', s.address || 'Not filled in'], ['Home insurance', s.insurance || 'Not filled in'], ['Pets', kinds.join(', ') || 'None']]} />
      {(missing.length > 0 || !s.address || !s.insurance) && <Button label="Fill in what is missing" ghost onPress={() => router.push('/sheet')} />}
      <P mute size={14}>Whoever writes this down keeps it under their own privacy rules, not this app&apos;s.</P>
    </>
  );
}
