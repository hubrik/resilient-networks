// Invite people who are here: they scan the code on this phone.
import { useLocalSearchParams } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';
import { ActivityIndicator } from 'react-native';
import { ConfirmFirst, InvitePage, useInviting } from '../components/Invite';
import { Qr } from '../components/Qr';
import { Button, P } from '../components/ui';
import { getInvites, getSetting, setSetting } from '../db';
import { stillGood } from '../lib/core/invite.ts';
import { useTheme } from '../lib/theme';

/** The code this phone last showed, so that opening the page again does not make another. */
type Shown = { id: string; approval: boolean };

export default function InviteInPerson() {
  const { group: id } = useLocalSearchParams<{ group: string }>();
  const t = useTheme();
  const x = useInviting(id);
  const { db, ready, approval, make, read, setApproval, setNote } = x;
  const [code, setCode] = useState<{ id: string; link: string } | null>(null);
  const [busy, setBusy] = useState(true);
  const working = useRef(false);

  /** Shows the code already in use, or makes one. A different `confirm` always needs a new code, and stops the old one. */
  const show = useCallback(async (confirm?: boolean) => {
    if (working.current) return;
    working.current = true;
    setBusy(true);
    setNote('');
    try {
      const key = `shown:${id}`;
      const had = await getSetting<Shown | null>(db, key, null);
      const live = had && (await getInvites(db, id)).find((i) => i.id === had.id);
      if (live && stillGood(live, Date.now()) && (confirm ?? had.approval) === had.approval) {
        setApproval(had.approval);
        setCode(await read(live.id));
      } else {
        const wants = confirm ?? approval;
        const made = await make({ inPerson: true, days: 1, approval: wants });
        await setSetting(db, key, { id: made.id, approval: wants } satisfies Shown);
        setApproval(wants);
        setCode(made);
        if (live && had.approval !== wants) await x.engine!.cancelInvite(live.id);
      }
    } catch {
      setNote('That did not work. Try again.');
    } finally {
      working.current = false;
      setBusy(false);
    }
    // Everything else here is made again on each draw, and only the group decides what is shown.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [db, id, approval]);

  const opened = useRef(false);
  useEffect(() => {
    if (!ready || opened.current) return;
    opened.current = true;
    void show();
  }, [ready, show]);

  return (
    <InvitePage x={x} way="person" title="Invite in person" current={code?.id} onCancel={(i) => { if (i === code?.id) setCode(null); }}>
      {code ? (
        <>
          <Qr text={code.link} label={`Code to join ${x.group?.name}`} />
          <P>In the app, they open People, tap +, then Join a group. Everyone can scan this same code today, even with no internet.</P>
        </>
      ) : busy ? <ActivityIndicator color={t.lakeText} accessibilityLabel="Making the code" /> : <Button label="Show a new code" icon="qr-code-outline" color={t.fire} onPress={() => void show()} />}
      <ConfirmFirst value={approval} onChange={(v) => void show(v)} />
      {!!code && <P mute size={13}>Changing this makes a new code, and the one above stops working.</P>}
    </InvitePage>
  );
}
