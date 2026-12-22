// Shared by the pages that show what a group keeps together.
import { Text } from 'react-native';
import type { ReactNode } from 'react';
import { NO_LIVE, getItems, getLive, useQuery, type Item } from '../db';
import { useEngine } from '../lib/sync';
import { useTheme } from '../lib/theme';
import { Confirm } from './Page';
import { Button, Card, P } from './ui';

export function useBoard(id: string, organizer: boolean) {
  const engine = useEngine();
  const live = useQuery((d) => getLive(d, id), NO_LIVE, id);
  const all = useQuery((d) => getItems(d, id), [], id);
  const nameOf = (u: string) => (!u || u === live.uid ? 'You' : live.members.find((m) => m.user_id === u)?.name || 'A member');
  const of = (...k: string[]) => all.filter((i) => k.includes(i.kind));
  const replies = (i: Item) => of('reply').filter((r) => r.data.to === i.id);
  const people = (i: Item) => replies(i).map((r) => nameOf(r.owner)).join(', ');
  const remove = (i: Item) => ((!i.owner || organizer) ? <Confirm label={i.owner ? 'Take down' : 'Remove'} sure={`Remove “${i.data.what}” for everyone?`} onConfirm={() => engine?.removeItem(i.id)} /> : null);
  const reply = (i: Item, label: string) => {
    const mine = replies(i).find((r) => !r.owner);
    return <Button label={mine ? `Take back “${label}”` : label} ghost={!!mine} onPress={() => (mine ? engine?.removeItem(mine.id) : engine?.saveItem(id, 'reply', { to: i.id }))} />;
  };
  return { engine, uid: live.uid, of, nameOf, replies, people, reply, remove };
}

export function Entry({ i, by, color, children }: { i: Item; by: string; color?: string; children?: ReactNode }) {
  const t = useTheme();
  return (
    <Card>
      <Text style={{ fontWeight: '700', fontSize: 17, color: t.ink }}>{i.data.what}</Text>
      <Text style={{ color: color ?? t.mute, fontWeight: '700', fontSize: 14 }}>{by}</Text>
      {!!i.data.detail && <P>{i.data.detail}</P>}
      {children}
    </Card>
  );
}
