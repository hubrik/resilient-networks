// Pick, don't upload: the phone's own picker hands over only the person who
// was tapped. The older ("legacy") picker is used on purpose. It returns that
// contact directly, so iPhones need no contacts permission; the newer one
// returns an id that cannot be read without access to the whole address book.
import * as Contacts from 'expo-contacts/legacy';
import { Platform } from 'react-native';
import { findCard } from './core/contactmatch.ts';

export type Picked = { name: string; phones: string[]; /** Where their photo is for now, if they have one. */ photo?: string };
export async function pickContact(): Promise<Picked | 'denied' | null> {
  if (Platform.OS === 'android' && !(await Contacts.requestPermissionsAsync()).granted) return 'denied';
  const c = await Contacts.presentContactPickerAsync();
  if (!c) return null;
  const phones = (c.phoneNumbers ?? []).map((p) => p.number ?? '').filter(Boolean);
  return { name: c.name || [c.firstName, c.lastName].filter(Boolean).join(' '), phones: [...new Set(phones)], photo: (c.rawImage ?? c.image)?.uri };
}

/**
 * Opens someone's own card in this phone's contacts. Unlike picking, this needs permission to read contacts, so it
 * is asked for only here. The search happens on this phone, and nothing found is kept.
 * `some` means the person let the app see only some contacts, and this one is not among them.
 */
export async function openCard(who: { name: string; phone: string }): Promise<'shown' | 'denied' | 'some' | 'missing'> {
  const allowed = await Contacts.requestPermissionsAsync();
  if (!allowed.granted) return 'denied';
  const { data } = await Contacts.getContactsAsync({ fields: [Contacts.Fields.Name, Contacts.Fields.PhoneNumbers] });
  const card = findCard(data, who);
  if (!card?.id) return allowed.accessPrivileges === 'limited' ? 'some' : 'missing';
  await Contacts.presentFormAsync(card.id, null, { cancelButtonTitle: 'Done' });
  return 'shown';
}
/** iPhones only: lets the person add to the contacts this app may see. */
export const shareMoreContacts = () => Contacts.presentAccessPickerAsync();
