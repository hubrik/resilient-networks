// One pet: a large photo and what someone needs to know, ready to hold up or send.
import { router, useLocalSearchParams } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { Text } from 'react-native';
import { LockGate } from '../../components/LockGate';
import { close, Confirm, Page, Toggle } from '../../components/Page';
import { PetPhoto } from '../../components/Pets';
import { Button, Card, H, P } from '../../components/ui';
import { getGroup, getGroups, getItem, getLive, NO_LIVE, useQuery } from '../../db';
import { petFacts, petOf, sharePet, sharedWith, type Pet } from '../../lib/core/pets.ts';
import { useEngine } from '../../lib/sync';
import { useTheme } from '../../lib/theme';
import { named } from '../../lib/core/kind.ts';

export default function PetScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const pet = useQuery(async (d) => {
    const i = await getItem(d, id);
    return i?.kind === 'pet' ? petOf(i) : null;
  }, null as Pet | null, id);
  if (!pet) return <Page title="Pet"><P>This pet is not on this phone.</P></Page>;
  const mine = !pet.group_id;
  return (
    <Page title={pet.what} sub={pet.type} action={mine ? { icon: 'create-outline', label: `Change ${pet.what}'s details`, onPress: () => router.push(`/pet-edit?id=${id}`) } : undefined}>
      <LockGate><Body pet={pet} mine={mine} /></LockGate>
    </Page>
  );
}

function Body({ pet, mine }: { pet: Pet; mine: boolean }) {
  const t = useTheme();
  const facts = petFacts(pet, { chip: true, own: mine });
  return (
    <>
      {/* A new photo keeps the pet's id, so the key makes it load again. */}
      <PetPhoto key={pet.thumb} pet={pet} />
      {mine && !pet.photo && !pet.thumb && <Button label="Add a photo" icon="camera-outline" ghost onPress={() => router.push(`/pet-edit?id=${pet.id}`)} />}
      {facts.length > 0 && (
        <Card style={{ gap: 12 }}>
          {facts.map(([label, v]) => (
            <Text key={label} selectable style={{ fontSize: 17, lineHeight: 24, color: t.ink }}><Text style={{ fontSize: 14, color: t.mute }}>{label}{'\n'}</Text>{v}</Text>
          ))}
        </Card>
      )}
      {mine ? (
        <>
          <Button label="Send or print" icon="share-outline" color={t.fire} onPress={() => router.push(`/pet-send?id=${pet.id}`)} />
          <InGroups pet={pet} />
        </>
      ) : <Theirs pet={pet} />}
    </>
  );
}

/** Only groups where everyone sees each other: in the others, members do not know who else would see it. */
function InGroups({ pet }: { pet: Pet }) {
  const db = useSQLiteContext();
  const engine = useEngine();
  const groups = useQuery(getGroups, []).filter((g) => g.state === 'active' && !g.broadcast);
  const shared = useQuery((d) => sharedWith(d, pet), {} as Record<string, string>, JSON.stringify(pet.shared));
  if (!engine || !groups.length) return null;
  return (
    <>
      <H size={17}>Show {pet.what} to a group</H>
      <P mute size={14}>Every member sees a small photo and the details above, and gets your changes. They never see the microchip number or who could take {pet.what} in.</P>
      {groups.map((g) => <Toggle key={g.id} label={named(g)} value={!!shared[g.id]} onChange={(on) => void sharePet(db, engine, pet.id, g.id, on)} />)}
    </>
  );
}

function Theirs({ pet }: { pet: Pet }) {
  const engine = useEngine();
  const { group } = useQuery((d) => getGroup(d, pet.group_id), { group: null, members: [] }, pet.group_id);
  const live = useQuery((d) => getLive(d, pet.group_id), NO_LIVE, pet.group_id);
  const who = live.members.find((m) => m.user_id === pet.owner)?.name || 'A member';
  return (
    <>
      <P mute>{who} shares this with {group?.name}.</P>
      {group?.role === 'organizer' && engine && <Confirm label="Take down" sure={`Remove ${pet.what} from this group for everyone?`} onConfirm={() => { void engine.removeItem(pet.id); close(); }} />}
    </>
  );
}
