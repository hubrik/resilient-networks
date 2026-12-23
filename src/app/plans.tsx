// Plans: one for each scenario, for every home and group. Each one is ready to use before anyone changes it.
import { useLocalSearchParams } from 'expo-router';
import { Basics, filledIn } from '../components/Basics';
import { Fold } from '../components/Fold';
import { Links } from '../components/List';
import { Page } from '../components/Page';
import { H, P } from '../components/ui';
import { PLANS } from '../content/plans';
import { byDanger } from '../lib/core/plans.ts';
import { useOwners } from '../lib/plans';

export default function Plans() {
  const { group } = useLocalSearchParams<{ group?: string }>();
  const all = useOwners();
  const owners = all?.filter((o) => !group || o.id === group);
  const one = owners?.length === 1 ? owners[0] : undefined;
  return (
    <Page title="Plans" sub={group ? one?.name : undefined}>
      {!!owners && (
        <>
          <P>What to do, and in what order. Read one now, while it is calm, and make it fit you.</P>
          <Links
            rows={byDanger(PLANS, one?.dangers).map((p) => ({
              key: p.id, href: group ? `/plan/${p.id}?group=${group}` : `/plan/${p.id}`, icon: `${p.icon}-outline` as 'flame-outline', title: p.title,
              detail: one ? `${one.changedAt[p.id] ? 'Your own plan' : 'Starter plan'} · ${p.summary}` : owners.map((o) => `${o.name}: ${o.changedAt[p.id] ? 'own plan' : 'starter'}`).join(' · '),
            }))}
          />
          <H size={17}>The basics</H>
          <P mute>Every plan uses these, so you only save them once.</P>
          {one ? <Basics owner={one} /> : owners.map((o) => (
            <Fold key={o.id} title={o.name} detail={`${filledIn(o)} of ${o.basics.length} saved`} icon={o.side === 'home' ? 'home-outline' : 'people-outline'}>
              <Basics owner={o} />
            </Fold>
          ))}
        </>
      )}
    </Page>
  );
}
