// Every pet in one place: mine, and those that people in my groups chose to show.
import { router, useLocalSearchParams } from 'expo-router';
import { Linking } from 'react-native';
import { LockGate } from '../components/LockGate';
import { Page } from '../components/Page';
import { PetRows } from '../components/Pets';
import { Button, H, P } from '../components/ui';
import { getGroup, useQuery } from '../db';
import type { Pet } from '../lib/core/pets.ts';
import { getPets, getSharedPets, type SharedPet } from '../lib/pets';
import { sharedWith } from '../lib/core/pets.ts';
import { useRegion } from '../lib/region';
import { useTheme } from '../lib/theme';
import { named } from '../lib/core/kind.ts';

const add = () => router.push('/pet-edit');

/** `group` shows only what one group sees. */
export default function Pets() {
  const { group } = useLocalSearchParams<{ group?: string }>();
  if (group) return <OfGroup id={group} />;
  return <Page title="Pets" action={{ icon: 'add', label: 'Add a pet', onPress: add }}><LockGate><Mine /></LockGate></Page>;
}

function Mine() {
  const t = useTheme();
  const inBC = useRegion().id?.startsWith('ca-bc');
  const pets = useQuery(getPets, null as Pet[] | null);
  const theirs = useQuery((d) => getSharedPets(d), [] as SharedPet[]);
  if (!pets) return null;
  return (
    <>
      {pets.length ? <PetRows pets={pets} /> : (
        <>
          <P>If you are apart in an emergency, a photo and a few details help people find your pet and look after it. They stay on this phone until you share them.</P>
          <Button label="Add a pet" icon="paw" color={t.fire} onPress={add} />
        </>
      )}
      {pets.length > 1 && <Button label="Send or print them all" icon="share-outline" ghost onPress={() => router.push('/pet-send')} />}
      {theirs.length > 0 && <><H size={18}>From my groups</H><PetRows pets={theirs} /></>}
      {inBC && (
        <>
          <P mute size={14}>Nowhere for them to stay, or need help with an animal? The BC SPCA helpline can tell you what is available.</P>
          <Button label="Call 1-855-622-7722" icon="call-outline" ghost onPress={() => void Linking.openURL('tel:18556227722').catch(() => {})} />
        </>
      )}
    </>
  );
}

function OfGroup({ id }: { id: string }) {
  const { group } = useQuery((d) => getGroup(d, id), { group: null, members: [] }, id);
  const theirs = useQuery((d) => getSharedPets(d, { group: id }), [] as SharedPet[], id);
  const mine = useQuery(async (d) => {
    const out: Pet[] = [];
    for (const p of await getPets(d)) if ((await sharedWith(d, p))[id]) out.push(p);
    return out;
  }, [] as Pet[], id);
  return (
    <Page title="Pets" sub={named(group)}>
      <LockGate>
        {theirs.length > 0 && <PetRows pets={theirs} />}
        {mine.length > 0 && <><H size={18}>Mine, shown here</H><PetRows pets={mine} /></>}
        {!theirs.length && !mine.length && <P>No one shows a pet here now.</P>}
      </LockGate>
    </Page>
  );
}
