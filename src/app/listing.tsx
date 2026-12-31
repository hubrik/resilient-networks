// Whether anyone can find a neighbourhood or town group in the search. Off until an organizer turns it on.
import { router, useLocalSearchParams, type Href } from 'expo-router';
import { useEffect, useState } from 'react';
import { LockGate } from '../components/LockGate';
import { close, Page } from '../components/Page';
import { Button, Card, Field, H, P, useOnline } from '../components/ui';
import { getGroup, getSetting, useQuery } from '../db';
import type { Listing } from '../lib/core/engine.ts';
import { afterLevel, levelInfo, levelOf } from '../lib/core/levels.ts';
import { onward } from '../lib/nav';
import { syncConfigured, useEngine } from '../lib/sync';
import { useTheme } from '../lib/theme';

export default function ListingPage() {
  // `fresh`: the group was started a moment ago.
  const { group: id = '', fresh, welcome } = useLocalSearchParams<{ group?: string; fresh?: string; welcome?: string }>();
  const { group } = useQuery((d) => getGroup(d, id), { group: null, members: [] }, id);
  const level = levelOf(group?.kind ?? '');
  const done = () => (welcome && level ? onward(afterLevel(level)) : fresh ? router.replace(`/group/${id}` as Href) : close());
  return (
    <Page title="Let people find this group" group={fresh ? undefined : group} sub={fresh ? group?.name : undefined} closeLabel={fresh ? null : undefined}>
      <LockGate><Body id={id} fresh={!!fresh} done={done} /></LockGate>
    </Page>
  );
}

function Body({ id, fresh, done }: { id: string; fresh: boolean; done: () => void }) {
  const t = useTheme();
  const engine = useEngine();
  const online = useOnline();
  const { group } = useQuery((d) => getGroup(d, id), { group: null, members: [] }, id);
  const town = useQuery((d) => getSetting(d, 'town', ''), '');
  // Undefined until the server has answered.
  const [now, setNow] = useState<Listing | null | undefined>(undefined);
  const [place, setPlace] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState('');
  const shared = !!group?.remote_id;
  useEffect(() => {
    if (!engine || !group || !online) return;
    engine.listing(id).then(setNow).catch(() => setNote('Could not check this just now. Try again later.'));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [engine, id, shared, online]);

  if (!group) return null;
  const organizer = group.state === 'local' || (group.state === 'active' && group.role === 'organizer');
  if (!engine || !syncConfigured() || !levelInfo(levelOf(group.kind))?.search || !organizer) return <><P>This is not available for this group.</P>{fresh && <Button label="Continue" onPress={done} />}</>;
  const where = (place ?? now?.place ?? town).trim();
  const run = async (fn: () => Promise<void>) => {
    setBusy(true);
    setNote('');
    try {
      await fn();
    } catch {
      setNote('That did not work. Check your connection, then try again.');
    } finally {
      setBusy(false);
    }
  };
  // "City or region" until setup says which. Older groups may not have said.
  const type = group.type === 'City or region' ? 'City' : group.type;
  const show = () => run(async () => {
    if (where.length < 2) return setNote('Add the town or area first, so people know it is the right one.');
    await engine.listGroup(id, type, where);
    if (fresh) return done();
    setNow(await engine.listing(id));
    setNote('Saved. People can find it now.');
  });
  return (
    <>
      <P>People can then find it here instead of starting a second one.</P>
      <Card>
        <H size={17}>What anyone can see</H>
        <P>{'\u2022'} Its name: {group.name}</P>
        <P>{'\u2022'} Its type: {type}</P>
        <P>{'\u2022'} The town or area you write below</P>
        <P mute size={14}>Never who is in it, how many, or anything written in it. Someone who asks to join waits until an organizer says yes.</P>
      </Card>
      {!online && <P>This needs a connection. You can turn it on later in Group settings.</P>}
      {online && (now !== undefined || !shared) && (
        <>
          <Field label="Town or area" value={place ?? now?.place ?? town} onChangeText={setPlace} placeholder="e.g. Nelson, BC" maxLength={80} />
          <P mute size={14}>Do not write a street address.</P>
          <Button busy={busy} label={now ? 'Save' : 'Let people find it'} color={t.fire} onPress={() => void show()} />
          {!!now && now.name !== group.name && <P mute size={14}>{`The search still shows the old name, “${now.name}”. Save to change it.`}</P>}
          {!!now && <Button ghost label="Stop showing it" onPress={() => void run(async () => { await engine.unlistGroup(id); setNow(null); setNote('It is no longer in the search. People who asked already are still waiting for your answer.'); })} />}
        </>
      )}
      {!!note && <Card><P>{note}</P></Card>}
      {fresh && <Button ghost label="Not now" onPress={done} />}
      {fresh && <P mute size={14}>You can change this any time in Group settings.</P>}
    </>
  );
}
