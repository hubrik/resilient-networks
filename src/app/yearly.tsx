// Once a year: are the people, places, supplies and next practice still right? A short list, not setup again.
import { router, useLocalSearchParams, type Href } from 'expo-router';
import { LockGate } from '../components/LockGate';
import { Page } from '../components/Page';
import { Button, Card, H, P } from '../components/ui';
import { NO_LIVE, getItems, getLive, useQuery } from '../db';
import { yearlyKey, type YearlyKey } from '../lib/core/yearly.ts';
import { useEngine } from '../lib/sync';
import { useWork } from '../lib/todo';
import { yearlyFor } from '../lib/yearly';
import { named } from '../lib/core/kind.ts';

const day = (ms: number) => new Date(ms).toLocaleDateString(undefined, { year: 'numeric', month: 'long', day: 'numeric' });
const count = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;

export default function Yearly() {
  const { group: id = '' } = useLocalSearchParams<{ group?: string }>();
  const w = useWork(id);
  if (!w.group) return <Page title="Yearly check"><P>This group is not on this phone.</P></Page>;
  return <Page title="Yearly check" sub={named(w.group)}><LockGate><Body id={id} w={w} /></LockGate></Page>;
}

function Body({ id, w }: { id: string; w: ReturnType<typeof useWork> }) {
  const engine = useEngine();
  const live = useQuery((d) => getLive(d, id), NO_LIVE, id);
  const items = useQuery((d) => getItems(d, id), [], id);
  const s = yearlyFor(w.group!, w.work.rows, w.now);
  const n = (kind: string) => items.filter((i) => i.kind === kind).length;
  const old = items.filter((i) => i.kind === 'pantry' && !!i.data.expires && i.data.expires < w.now + 60 * 86400_000).length;
  const about: Record<YearlyKey, { title: string; ask: string; now: string; go: { label: string; href: Href }; yes: string }> = {
    contacts: {
      title: 'People', ask: 'Has anyone moved in, moved away or changed their number? Does everyone without a phone still have a buddy?',
      now: `${count(live.members.filter((m) => m.status === 'active').length, 'member')}, and ${count(live.paper.length, 'person', 'people')} without a smartphone`,
      go: { label: 'See everyone', href: `/everyone?group=${id}` }, yes: 'The people are right',
    },
    places: { title: 'Places', ask: 'Can everyone still get to each place? Does the hall still have the same key holder?', now: count(n('place'), 'place'), go: { label: 'See the places', href: `/places?group=${id}` }, yes: 'The places are right' },
    supplies: {
      title: 'Supplies', ask: 'What needs using up, replacing or testing?', now: `${count(n('pantry'), 'thing')} in the pantry${old ? `, ${old} past or near the date` : ''}`,
      go: { label: 'See the pantry', href: `/board?group=${id}&tab=pantry` }, yes: 'The supplies are right',
    },
    practice: {
      title: 'Next practice', ask: 'When will you next practice together?', now: w.work.facts.drills ? `${count(w.work.facts.drills, 'practice')} in the last year` : 'No practice in the last year',
      go: w.group!.broadcast ? { label: 'Open Practice', href: `/practice?group=${id}` } : { label: 'Plan it', href: `/plan-meeting?group=${id}` }, yes: 'A date is set',
    },
  };
  return (
    <>
      <P>{s.complete ? `All checked. The next one is due ${day(s.next)}.` : 'About ten minutes, on your own or at a meeting. Everyone in the group can see what was checked.'}</P>
      {s.items.map(({ key, on, done }) => {
        const a = about[key];
        return (
          <Card key={key} style={{ gap: 8 }}>
            <H size={17}>{a.title}</H>
            <P>{a.ask}</P>
            <P mute size={14}>{a.now}. {on ? `Last checked ${day(on)}.` : 'Not checked yet.'}</P>
            <Button label={a.go.label} ghost onPress={() => router.push(a.go.href)} />
            {w.organizer && (done
              ? <Button label="Take back" ghost onPress={() => void engine?.setSetup(id, yearlyKey(key), { v: false })} />
              : <Button label={a.yes} onPress={() => void engine?.setSetup(id, yearlyKey(key), { v: true, on: Date.now(), by: w.work.uid || undefined })} />)}
          </Card>
        );
      })}
      {!w.organizer && <P mute>Organizers tick these. Tell one of them if something has changed.</P>}
    </>
  );
}
