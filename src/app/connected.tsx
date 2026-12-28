// Two phones have just connected: says so, and asks whether this is someone already in My people.
import { router, useLocalSearchParams } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { useState } from 'react';
import { LockGate } from '../components/LockGate';
import { Page } from '../components/Page';
import { Button, Card, CheckRow, Field, H, P } from '../components/ui';
import { changed, getPeople, useQuery } from '../db';
import { couldBe, isFinished, joinEntries, type Entry } from '../db/connected';
import { useTheme } from '../lib/theme';

/** With more people than this, a search box helps. */
const MANY = 8;

export default function Connected() {
  /** `from` is the person whose page Connect was tapped on. */
  const { id, from } = useLocalSearchParams<{ id: string; from?: string }>();
  const db = useSQLiteContext();
  const t = useTheme();
  const person = useQuery(getPeople, []).find((p) => p.id === id);
  const finished = useQuery((d) => isFinished(d, id), null as boolean | null, id);
  const others = useQuery((d) => couldBe(d, id), [] as Entry[], id);
  const [picked, setPicked] = useState<string | null>(null);
  const [search, setSearch] = useState('');
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState('');
  if (!person || finished === null) return null;

  const open = (who: string) => router.replace(`/person/${who}`);
  const same = others.find((p) => p.id === picked);
  const wanted = search.trim().toLocaleLowerCase();
  const rows = others
    .filter((p) => p.id === picked || p.name.toLocaleLowerCase().includes(wanted))
    .sort((a, b) => Number(b.id === from) - Number(a.id === from));
  const join = async () => {
    if (!same) return;
    setBusy(true);
    try {
      if (await joinEntries(db, id, same.id)) {
        changed();
        return open(same.id);
      }
      setNote('That did not work. Try again.');
    } catch {
      setNote('That did not work. Try again.');
    }
    setBusy(false);
  };

  return (
    <Page title={finished ? 'Connected' : 'Almost connected'}>
      <H size={24}>{finished ? `Connected to ${person.name}` : `Connecting to ${person.name}`}</H>
      <P>{finished ? 'Their check-ins will appear on their page, with the groups you are both in.' : 'It finishes by itself once both phones have been online.'}</P>
      {!same && <Button label={`Open ${person.name}’s page`} color={t.fire} onPress={() => open(id)} />}
      {others.length > 0 && (
        <LockGate>
          <H size={17}>Is this someone you already added?</H>
          <P mute size={14}>Choose them to keep one entry instead of two. Only choose someone if you are sure it is their phone.</P>
          {others.length > MANY && <Field label="Search my people" value={search} onChangeText={setSearch} />}
          {rows.map((p) => <CheckRow key={p.id} plain label={p.phone ? `${p.name}, ${p.phone}` : p.name} checked={picked === p.id} onToggle={() => setPicked(picked === p.id ? null : p.id)} />)}
          {!!note && <Card><P>{note}</P></Card>}
          {same && (
            <>
              <P>{`${same.name} keeps the name, number and photo you gave them, and becomes the connected one.`}</P>
              <Button label={`Yes, this is ${same.name}`} color={t.fire} busy={busy} onPress={() => void join()} />
            </>
          )}
        </LockGate>
      )}
    </Page>
  );
}
