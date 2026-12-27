// When a group meets: what is next, what still needs a date, and what has been.
import { router, useLocalSearchParams } from 'expo-router';
import { Links, type LinkRow } from '../components/List';
import { LockGate } from '../components/LockGate';
import { longDay, useMeetings } from '../components/Meeting';
import { Page } from '../components/Page';
import { Button, Card, H, P } from '../components/ui';
import { heads, isOver, nextDate, rsvps, type Meeting } from '../lib/core/meetings.ts';
import { when } from '../lib/when';
import { named } from '../lib/core/kind.ts';

export default function MeetingsPage() {
  const { group: id = '' } = useLocalSearchParams<{ group?: string }>();
  const x = useMeetings(id);
  if (!x.group) return <Page title="Meetings"><P>This group is not on this phone.</P></Page>;
  return (
    <Page title="Meetings" sub={named(x.group)}>
      <LockGate>{x.group.broadcast ? <P>Members do not see each other in this group, so it has no meetings.</P> : <Lists id={id} x={x} />}</LockGate>
    </Page>
  );
}

function Lists({ id, x }: { id: string; x: ReturnType<typeof useMeetings> }) {
  const { meetings, now, organizer, items, unsent } = x;
  const over = (m: Meeting) => m.off || isOver(m, now);
  const open = meetings.filter((m) => !over(m)).sort((a, b) => (a.at ?? 0) - (b.at ?? 0));
  const past = meetings.filter(over).sort((a, b) => (b.when ?? 0) - (a.when ?? 0));
  // One that repeats, has been, and has nothing after it yet.
  const again = organizer ? past.find((m) => m.repeat && !m.off && m.at && !meetings.some((o) => o.after === m.id)) : undefined;
  const row = (m: Meeting): LinkRow => {
    const r = rsvps(m.id, items);
    const mine = r.find((a) => !a.owner);
    const answer = m.at === null ? (mine?.dates.length ? 'You answered' : 'Which dates work for you?') : mine?.going === 'yes' ? 'You are coming' : mine?.going === 'no' ? 'You are not coming' : mine?.going === 'maybe' ? 'You might come' : 'Can you come?';
    return {
      key: m.id, href: `/meeting?group=${id}&id=${m.id}`, icon: 'calendar-outline', title: m.title,
      detail: [m.at === null ? 'Finding a date' : when(m.at), heads(r) ? `${heads(r)} coming` : '', answer, unsent.includes(m.id) ? 'Waiting to send' : ''].filter(Boolean).join(' · '),
    };
  };
  return (
    <>
      {organizer && <Button label="Plan a meeting" onPress={() => router.push(`/plan-meeting?group=${id}`)} />}
      {again && (
        <Card>
          <P>{again.title} happens {again.repeat === 'month' ? 'every month' : again.repeat === 'season' ? 'every season' : 'every year'}. The next one would be {longDay(nextDate(again.at!, again.repeat!, now))}.</P>
          <Button label="Plan the next one" ghost onPress={() => router.push(`/plan-meeting?group=${id}&after=${again.id}`)} />
        </Card>
      )}
      {open.length === 0 && <P mute>No meetings planned.{organizer ? '' : ' Organizers add them here.'}</P>}
      {open.length > 0 && <Links rows={open.map(row)} />}
      {past.length > 0 && <H size={17}>Before</H>}
      {past.length > 0 && <Links rows={past.slice(0, 30).map((m) => ({ key: m.id, href: `/meeting?group=${id}&id=${m.id}`, icon: 'time-outline', title: m.title, detail: m.off ? 'Cancelled' : when(m.when ?? 0) }))} />}
    </>
  );
}
