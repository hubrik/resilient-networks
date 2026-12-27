// What the three ways to invite share. Each has its own page: in person, from a distance, and on a poster.
import { useSQLiteContext } from 'expo-sqlite';
import { useState, type ReactNode } from 'react';
import { kindOf } from '../content/kinds';
import { getGroup, getInvites, useQuery, type Invite } from '../db';
import { wayOf, type Way } from '../lib/core/invite.ts';
import { named } from '../lib/core/kind.ts';
import { linkFor } from '../lib/invites';
import { useEngine } from '../lib/sync';
import { MyName, useMyName } from './MyName';
import { Page, Row, Toggle } from './Page';
import { Button, Card, H, P } from './ui';

export function useInviting(id: string) {
  const db = useSQLiteContext();
  const engine = useEngine();
  const name = useMyName();
  const { group } = useQuery((d) => getGroup(d, id), { group: null, members: [] }, id);
  const [asks, setApproval] = useState<boolean | null>(null);
  const [note, setNote] = useState('');
  const approval = asks ?? !!kindOf(group?.kind ?? '')?.confirm;

  const read = async (inv: string) => {
    const payload = await engine!.invitePayload(inv);
    if (!payload) throw new Error('This invitation is not on this phone.');
    const row = await db.getFirstAsync<{ code: string | null }>('SELECT code FROM invites WHERE id = ?', inv);
    return { id: inv, link: linkFor(payload), code: row?.code ?? null };
  };
  return {
    id, db, engine, group, approval, setApproval, note, setNote, read,
    /** The group is loaded and this person has a name to put on the invitation. */
    ready: !!group && !!engine && !!name,
    make: async (o: { inPerson?: boolean; code?: boolean; days?: number; approval?: boolean }) => read(await engine!.invite(id, { approval, ...o })),
    guard: (fn: () => Promise<void>) => () => {
      setNote('');
      fn().catch(() => setNote('That did not work. Try again.'));
    },
  };
}
export type Inviting = ReturnType<typeof useInviting>;

/** `current` is the invitation already on the screen, which the list says instead of naming it again. */
export function InvitePage({ x, way, title, current, onCancel, children }: { x: Inviting; way: Way; title: string; current?: string; onCancel?: (id: string) => void; children: ReactNode }) {
  const invites = useQuery((d) => getInvites(d, x.id), [] as Invite[], x.id).filter((i) => wayOf(i) === way);
  if (!x.group || !x.engine) return null;
  const { engine } = x;
  return (
    <Page title={title} sub={named(x.group)}>
      <MyName />
      {x.ready && children}
      {!!x.note && <Card><P>{x.note}</P></Card>}
      {invites.length > 0 && <H size={17}>Invitations that still work</H>}
      {invites.map((i) => (
        <Row
          key={i.id}
          title={i.id === current ? 'The code above' : i.code ?? (i.in_person ? 'Code shown in person' : 'Link')}
          detail={`Until ${new Date(i.expires_at).toLocaleDateString()}`}
          right={<Button label="Cancel" ghost onPress={() => void engine.cancelInvite(i.id).then(() => onCancel?.(i.id))} />}
        />
      ))}
    </Page>
  );
}

export function ConfirmFirst({ value, onChange }: { value: boolean; onChange: (v: boolean) => void }) {
  return <Toggle label="I confirm each person first" hint={value ? 'People who join wait until an organizer says yes.' : 'Anyone with the invitation joins right away.'} value={value} onChange={onChange} />;
}
