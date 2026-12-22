// People: my groups, then the people I would want to reach.
import { Links, type LinkRow } from '../components/List';
import { LateCard } from '../components/LateCard';
import { LockGate } from '../components/LockGate';
import { when } from '../components/PersonRow';
import { RollcallPrompt } from '../components/RollcallPrompt';
import { Screen } from '../components/Screen';
import { Button, H, P } from '../components/ui';
import { CIRCLES, type Circle } from '../content/recover';
import { getPeople, useQuery, type Person } from '../db';
import { getGroupRows } from '../lib/roster';
import { useTheme } from '../lib/theme';
import { router } from 'expo-router';

export default function People() {
  return (
    <Screen title="People" action={{ icon: 'add', label: 'Add or join', href: '/add' }}>
      <RollcallPrompt />
      <LateCard />
      <LockGate><Network /></LockGate>
    </Screen>
  );
}

const ORDER = Object.keys(CIRCLES) as Circle[];

function Network() {
  const t = useTheme();
  const people = useQuery(getPeople, null as Person[] | null);
  const groups = useQuery(getGroupRows, null as Awaited<ReturnType<typeof getGroupRows>> | null);
  if (!people || !groups) return null;
  const mine = people.filter((p) => p.circle !== 'resources').sort((a, b) => ORDER.indexOf(a.circle) - ORDER.indexOf(b.circle));
  const local = people.filter((p) => p.circle === 'resources');
  const row = (p: Person): LinkRow => {
    const status = p.status === 'unknown' ? 'No word yet' : `${p.status === 'safe' ? 'Safe' : 'Needs help'}${p.status_at ? `, ${when(p.status_at)}` : ''}`;
    return {
      key: p.id, href: `/person/${p.id}`, title: p.name,
      detail: [p.role, p.i_check_on ? 'you check on them' : '', p.no_phone ? 'no smartphone' : '', status].filter(Boolean).join(' · '),
      tone: p.status === 'safe' ? t.safeText : p.status === 'help' ? t.redText : undefined,
    };
  };
  return (
    <>
      <H size={18}>Groups</H>
      {groups.length > 0
        ? <Links rows={groups.map((g) => ({ key: g.id, href: `/group/${g.id}`, icon: 'people-outline', title: g.name, detail: g.summary, tone: g.look === 'help' ? t.redText : undefined }))} />
        : (
          <>
            <P mute>A group is your family, your street or your community, checking on each other.</P>
            <Button label="Join or start a group" ghost onPress={() => router.push('/add')} />
          </>
        )}
      <H size={18}>My people</H>
      {mine.length > 0
        ? <Links rows={mine.map(row)} />
        : (
          <>
            <P mute>Who would you want to reach in an emergency? Start with someone at home and someone who lives far away.</P>
            <Button label="Add from my contacts" color={t.fire} onPress={() => router.push('/person/new?pick=1')} />
          </>
        )}
      {local.length > 0 && (
        <>
          <H size={18}>{CIRCLES.resources}</H>
          <Links rows={local.map((p) => ({ key: p.id, href: `/person/${p.id}`, title: p.name, detail: p.role }))} />
        </>
      )}
    </>
  );
}
