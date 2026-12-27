// Invite people who are here: they scan the code on this phone.
import { useLocalSearchParams } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';
import { ActivityIndicator } from 'react-native';
import { InvitePage, ToInvitation, useInviting, useStillWorks, type Made } from '../components/Invite';
import { Qr } from '../components/Qr';
import { Button, P } from '../components/ui';
import { changed, getInvites } from '../db';
import { stillGood } from '../lib/core/invite.ts';
import { useTheme } from '../lib/theme';

export default function InviteInPerson() {
  const { group: id } = useLocalSearchParams<{ group: string }>();
  const t = useTheme();
  const x = useInviting(id);
  const { db, ready, approval, make, read, setNote } = x;
  const [code, setCode] = useState<Made | null>(null);
  const [busy, setBusy] = useState(true);
  const works = useStillWorks(code?.id);

  /** Shows a code this phone already made today, or makes one. Never one with another answer to who confirms people. */
  const show = useCallback(async () => {
    setBusy(true);
    setNote('');
    try {
      const had = (await getInvites(db, id)).find((i) => i.in_person && i.approval !== null && !!i.approval === approval && stillGood(i, Date.now()));
      setCode(had ? await read(had.id) : await make({ inPerson: true, days: 1 }));
      changed();
    } catch {
      setNote('That did not work. Try again.');
    } finally {
      setBusy(false);
    }
    // Everything else here is made again on each draw.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [db, id, approval]);

  const opened = useRef(false);
  useEffect(() => {
    if (!ready || opened.current) return;
    opened.current = true;
    void show();
  }, [ready, show]);

  return (
    <InvitePage x={x} title="Invite in person">
      {code && works ? (
        <>
          <Qr text={code.link} label={`Code to join ${x.group?.name}`} />
          <P>In the app, they open People, tap +, then Join a group. Everyone can scan this same code today, even with no internet.</P>
          <ToInvitation id={code.id} />
        </>
      ) : busy ? <ActivityIndicator color={t.lakeText} accessibilityLabel="Making the code" /> : <Button label="Show a new code" icon="qr-code-outline" color={t.fire} onPress={() => void show()} />}
    </InvitePage>
  );
}
