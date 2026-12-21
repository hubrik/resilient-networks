// Pick, don't upload: the phone's own picker hands over only the person who
// was tapped. The older ("legacy") picker is used on purpose. It returns that
// contact directly, so iPhones need no contacts permission; the newer one
// returns an id that cannot be read without access to the whole address book.
import * as Contacts from 'expo-contacts/legacy';
import { Platform } from 'react-native';

export type Picked = { name: string; phones: string[] };
export async function pickContact(): Promise<Picked | 'denied' | null> {
  if (Platform.OS === 'android' && !(await Contacts.requestPermissionsAsync()).granted) return 'denied';
  const c = await Contacts.presentContactPickerAsync();
  if (!c) return null;
  const phones = (c.phoneNumbers ?? []).map((p) => p.number ?? '').filter(Boolean);
  return { name: c.name || [c.firstName, c.lastName].filter(Boolean).join(' '), phones: [...new Set(phones)] };
}
