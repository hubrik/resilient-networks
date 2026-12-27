// What the three ways to invite share. Each has its own page: in person, from a distance, and on a poster.
import type { Href } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { useState, type ReactNode } from 'react';
import { kindOf } from '../content/kinds';
import { getGroup, getInvite, getSetting, useQuery } from '../db';
import { named } from '../lib/core/kind.ts';
import { linkFor } from '../lib/invites';
import { useEngine } from '../lib/sync';
import { Links } from './List';
import { MyName, useMyName } from './MyName';
import { Page } from './Page';
import { Card, P } from './ui';

/** Whether an organizer confirms each person who joins with a new invitation: what was chosen on the invite page, or what suits this kind of group. Null while loading. */
export const confirmKey = (group: string) => `confirmFirst:${group}`;
export function useConfirmFirst(group: string, kind: string | undefined) {
  const chosen = useQuery<{ v: boolean | null } | null>(async (d) => ({ v: await getSetting<boolean | null>(d, confirmKey(group), null) }), null, group);
  return chosen && kind !== undefined ? chosen.v ?? !!kindOf(kind)?.confirm : null;
}

export type Made = { id: string; link: string; code: string | null };

export function useInviting(id: string) {
  const db = useSQLiteContext();
  const engine = useEngine();
  const name = useMyName();
  const { group } = useQuery((d) => getGroup(d, id), { group: null, members: [] }, id);
  const [note, setNote] = useState('');
  const approval = useConfirmFirst(id, group?.kind);

  const read = async (inv: string): Promise<Made> => {
    const payload = await engine!.invitePayload(inv);
    if (!payload) throw new Error('This invitation is not on this phone.');
    return { id: inv, link: linkFor(payload), code: (await getInvite(db, inv))?.code ?? null };
  };
  return {
    db, engine, group, approval, note, setNote, read,
    /** The group is loaded and this person has a name to put on the invitation. */
    ready: !!group && !!engine && !!name && approval !== null,
    make: async (o: { inPerson?: boolean; code?: boolean; days?: number; name?: string }) => read(await engine!.invite(id, { ...o, approval: approval! })),
    guard: (fn: () => Promise<void>) => () => {
      setNote('');
      fn().catch(() => setNote('That did not work. Try again.'));
    },
  };
}

export function InvitePage({ x, title, children }: { x: ReturnType<typeof useInviting>; title: string; children: ReactNode }) {
  if (!x.group || !x.engine) return null;
  return (
    <Page title={title} sub={named(x.group)}>
      <MyName />
      {x.ready && children}
      {!!x.note && <Card><P>{x.note}</P></Card>}
    </Page>
  );
}

/** False once the invitation on the screen has been cancelled, which happens on its own page. */
export function useStillWorks(id: string | undefined) {
  const row = useQuery((d) => (id ? getInvite(d, id) : Promise.resolve(null)), null, id);
  return !(row && row.id === id && row.cancelled);
}

export const invitation = (id: string) => `/invitation?id=${id}` as Href;
export function ToInvitation({ id }: { id: string }) {
  return <Links rows={[{ href: invitation(id), icon: 'create-outline', title: 'Name this code', detail: 'Also shows who joined, and lets you cancel it' }]} />;
}
