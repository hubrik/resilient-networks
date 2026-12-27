// Shared by the pages that show pets.
import Ionicons from '@expo/vector-icons/Ionicons';
import { router } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { Image, Pressable, Text, View } from 'react-native';
import { getAnswers, useQuery } from '../db';
import { petLine, sharePet, sharedWith, type Pet } from '../lib/core/pets.ts';
import { usePhoto } from '../lib/files';
import { getHomePets, getPets, smallPhoto } from '../lib/pets';
import { useEngine } from '../lib/sync';
import { useTheme } from '../lib/theme';
import { Links } from './List';
import { Toggle } from './Page';

/** The small round photo, or a paw. The name beside it says who it is, so a screen reader skips it. */
export function PetFace({ pet, size = 56 }: { pet: Pet; size?: number }) {
  const t = useTheme();
  const src = smallPhoto(pet);
  const round = { width: size, height: size, borderRadius: size / 2 };
  return (
    <View accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      {src ? <Image source={{ uri: src }} style={round} /> : (
        <View style={{ ...round, alignItems: 'center', justifyContent: 'center', backgroundColor: `${t.lakeText}1c` }}><Ionicons name="paw" size={size * 0.5} color={t.lakeText} /></View>
      )}
    </View>
  );
}

/** The whole photo, uncropped. */
export function PetPhoto({ pet }: { pet: Pet }) {
  const full = usePhoto(`db:${pet.id}`);
  const src = (pet.photo && full) || smallPhoto(pet);
  if (!src) return null;
  return <Image source={{ uri: src }} accessibilityLabel={`Photo of ${pet.what}`} resizeMode="contain" style={{ width: '100%', aspectRatio: 1, borderRadius: 16 }} />;
}

export function PetRows({ pets }: { pets: (Pet & { by?: string; group?: string })[] }) {
  const t = useTheme();
  return (
    <View style={{ backgroundColor: t.bg, borderRadius: 16, overflow: 'hidden' }}>
      {pets.map((p, i) => {
        const detail = p.by ? `${p.by}, ${p.group}` : petLine(p);
        return (
          <Pressable
            key={p.id} onPress={() => router.push(`/pet/${p.id}`)} accessibilityRole="button" accessibilityLabel={[p.what, detail].filter(Boolean).join('. ')}
            style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', gap: 14, minHeight: 80, paddingHorizontal: 14, paddingVertical: 10, borderTopWidth: i ? 1 : 0, borderColor: t.line, opacity: pressed ? 0.6 : 1 })}
          >
            <PetFace pet={p} />
            <View style={{ flex: 1, gap: 2 }}>
              <Text style={{ fontWeight: '700', fontSize: 17, color: t.ink }}>{p.what}</Text>
              {!!detail && <Text numberOfLines={2} style={{ fontSize: 14, color: t.mute }}>{detail}</Text>}
            </View>
            <Ionicons name="chevron-forward" size={20} color={t.mute} />
          </Pressable>
        );
      })}
    </View>
  );
}

/** In the household, bag and kit steps: the way to the pets, once there are any. */
export function PetsRow({ calm }: { calm: boolean }) {
  const pets = useQuery(getHomePets, []);
  const has = useQuery(async (d) => (((await getAnswers(d)).household?.pets as string[] | undefined) ?? []).some((p) => p !== 'None'), false);
  if (!pets.length && (!has || calm)) return null;
  return <Links rows={[{ href: '/pets', icon: 'paw-outline', title: pets.length ? pets.map((p) => p.what).join(', ') : 'Add your pets', detail: pets.length ? 'Their photos and details' : 'A photo and details, ready to share if you are apart' }]} />;
}

/** In "What I'm sharing": the pets a group sees, and one switch to take them all back. */
export function SharedPets({ group }: { group: string }) {
  const db = useSQLiteContext();
  const engine = useEngine();
  const pets = useQuery(async (d) => {
    const out: Pet[] = [];
    for (const p of await getPets(d)) if ((await sharedWith(d, p))[group]) out.push(p);
    return out;
  }, [], group);
  if (!engine || !pets.length) return null;
  return <Toggle label="My pets" hint={pets.map((p) => p.what).join(', ')} value onChange={async () => { for (const p of pets) await sharePet(db, engine, p.id, group, false); }} />;
}
