// Send a pet's details to anyone, with or without the app, or put them on paper.
import { useLocalSearchParams } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { useState } from 'react';
import { LockGate } from '../components/LockGate';
import { Page, Toggle } from '../components/Page';
import { Button, Card, H, P } from '../components/ui';
import { useQuery } from '../db';
import { petText, type Pet } from '../lib/core/pets.ts';
import { getPets, printPetPages, sendPetPages, sendPetText } from '../lib/pets';
import { useTheme } from '../lib/theme';

/** Without an `id`, all of them. */
export default function PetSend() {
  const { id } = useLocalSearchParams<{ id?: string }>();
  const pets = useQuery(getPets, [] as Pet[]).filter((p) => !id || p.id === id);
  return <Page title={pets.length === 1 ? `Send or print ${pets[0].what}` : 'Send or print my pets'}><LockGate>{pets.length > 0 && <Body pets={pets} />}</LockGate></Page>;
}

function Body({ pets }: { pets: Pet[] }) {
  const db = useSQLiteContext();
  const t = useTheme();
  const [chip, setChip] = useState(false);
  const [note, setNote] = useState('');
  const run = (what: () => Promise<unknown>) => () => {
    setNote('');
    what().catch(() => setNote('That did not work. Try again, or show them this screen.'));
  };
  const anyPhoto = pets.some((p) => p.photo || p.thumb);
  return (
    <>
      <P>For a neighbour, a boarding place or a rescuer. They do not need this app.</P>
      <Button label={anyPhoto ? 'Send with photo' : 'Send as a page'} icon="share-outline" color={t.fire} onPress={run(() => sendPetPages(db, pets, chip))} />
      <Button label="Send as a text" icon="chatbubble-outline" onPress={run(() => sendPetText(pets, chip))} />
      <Button label="Print" icon="print-outline" ghost onPress={run(() => printPetPages(db, pets, chip))} />
      {!!note && <P>{note}</P>}
      <P mute size={14}>A text gets through on a weak signal, but has no photo. With no signal at all, send the page to someone beside you with AirDrop or Quick Share.</P>
      {pets.some((p) => p.chip) && <Toggle label="Include the microchip number" hint="For a vet or a shelter. Leave it out of anything public: it helps to prove whose pet it is." value={chip} onChange={setChip} />}
      <H size={17}>What they get</H>
      <Card><P>{petText(pets, chip)}</P></Card>
      <P mute size={14}>You cannot take back what you send. To show a pet to a group and be able to stop, use the switch on the pet&apos;s page.</P>
    </>
  );
}
