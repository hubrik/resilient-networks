// Invite people with a poster: a page with a QR code and a short code that lasts 30 days.
import { useLocalSearchParams } from 'expo-router';
import { ConfirmFirst, InvitePage, useInviting } from '../components/Invite';
import { Button, P } from '../components/ui';
import { POSTER_DAYS } from '../lib/core/invite.ts';
import { printPoster } from '../lib/print';
import { useTheme } from '../lib/theme';

export default function InvitePoster() {
  const { group: id } = useLocalSearchParams<{ group: string }>();
  const t = useTheme();
  const x = useInviting(id);
  return (
    <InvitePage x={x} way="poster" title="Print a poster">
      <P>One page with a code to scan and a short code to type. Both work for {POSTER_DAYS} days.</P>
      <ConfirmFirst value={x.approval} onChange={x.setApproval} />
      {!x.approval && <P mute size={14}>Anyone who walks past can scan a poster, so turning this on is a good idea.</P>}
      <Button label="Print the poster" icon="print-outline" color={t.fire} onPress={x.guard(async () => {
        const made = await x.make({ code: true, days: POSTER_DAYS });
        await printPoster(x.group!.name, made.link, made.code!);
      })} />
    </InvitePage>
  );
}
