// Invite people with a poster: a page with a QR code and a short code that lasts 30 days.
import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { invitation, InvitePage, useInviting } from '../components/Invite';
import { Button, Field, P } from '../components/ui';
import { POSTER_DAYS } from '../lib/core/invite.ts';
import { useTheme } from '../lib/theme';

export default function InvitePoster() {
  const { group: id } = useLocalSearchParams<{ group: string }>();
  const t = useTheme();
  const x = useInviting(id);
  const [name, setName] = useState('');
  const [busy, setBusy] = useState(false);
  return (
    <InvitePage x={x} title="Print a poster">
      <P>One page with a code to scan and a short code to type. Both work for {POSTER_DAYS} days.</P>
      <Field label="Where will it go? (optional)" value={name} onChangeText={setName} placeholder="e.g. Community hall door" maxLength={60} />
      {!x.approval && <P mute size={14}>Anyone who walks past can scan it and join right away. To say yes to each person first, go back and turn that on.</P>}
      <Button label="Make the poster" icon="document-text-outline" color={t.fire} onPress={x.guard(async () => {
        if (busy) return;
        setBusy(true);
        // Its own page shows the poster and prints it. Back from there goes to the choices, not to a second poster.
        try { router.replace(invitation((await x.make({ code: true, days: POSTER_DAYS, name: name.trim() })).id)); } finally { setBusy(false); }
      })} />
    </InvitePage>
  );
}
