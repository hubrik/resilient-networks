// Emergency cards: mine, and one for each person I care for.
import { router } from 'expo-router';
import { Links } from '../components/List';
import { LockGate } from '../components/LockGate';
import { Page } from '../components/Page';
import { Button, H, P } from '../components/ui';
import { checkedOn } from '../components/Vital';
import { useQuery } from '../db';
import { isBlank, needsCopy, type MedCard, type OtherCard } from '../lib/core/card.ts';
import { getMyCard, getOtherCards } from '../lib/vital';

const add = () => router.push('/card?id=new');

export default function Cards() {
  return <Page title="Emergency cards"><LockGate><Body /></LockGate></Page>;
}
function Body() {
  const mine = useQuery(getMyCard, null as MedCard | null);
  const others = useQuery(getOtherCards, [] as OtherCard[]);
  if (!mine) return null;
  return (
    <>
      <P>What a paramedic needs to know when someone cannot speak for themselves.</P>
      <Links rows={[{ href: '/card', title: 'My card', icon: 'medkit-outline', detail: isBlank(mine) ? 'Not filled in yet' : needsCopy(mine) ? "Changed since you copied it to your phone's medical screen" : checkedOn(mine.checked) }]} />
      <H size={17}>People I care for</H>
      {others.length > 0 && <Links rows={others.map((c) => ({ key: c.id, href: `/card?id=${c.id}`, title: c.full || 'No name yet', detail: checkedOn(c.checked), icon: 'person-outline' }))} />}
      <Button label="Add a card for someone else" icon="add" ghost onPress={add} />
      <P mute size={14}>For a child, or a parent you look after. If they are an adult, ask them first. The cards stay on this phone.</P>
    </>
  );
}
