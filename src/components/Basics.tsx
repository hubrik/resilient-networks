// The few facts every plan of a home or group uses. Each row opens the place where it is saved.
import type { Href } from 'expo-router';
import type { Owner } from '../lib/plans';
import { useTheme } from '../lib/theme';
import { Links } from './List';

export const filledIn = (o: Owner) => o.basics.filter((b) => b.value).length;

export function Basics({ owner }: { owner: Owner }) {
  const t = useTheme();
  return <Links rows={owner.basics.map((b) => ({ key: b.key, href: b.href as Href, title: b.title, detail: b.value || 'Not saved yet', tone: b.value ? undefined : t.fireText }))} />;
}
