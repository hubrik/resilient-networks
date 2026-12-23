// Plans: one for each scenario, for every home and group. Each one is ready to use before anyone changes it.
import { useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Basics, filledIn } from '../components/Basics';
import { Fold } from '../components/Fold';
import { Links } from '../components/List';
import { Page } from '../components/Page';
import { H, P } from '../components/ui';
import { PLANS, type PlanScenario } from '../content/plans';
import { gaps } from '../lib/core/gaps.ts';
import { byDanger } from '../lib/core/plans.ts';
import { useOwners, type Owner } from '../lib/plans';

/** The one thing to know about a plan: practised, made their own, or as it came. */
const stateOf = (o: Owner, p: PlanScenario) => {
  const tried = Math.max(0, ...p.sides.map((s) => o.practised[`${p.id}.${s.id}`] ?? 0));
  return tried ? `practised ${new Date(tried).toLocaleDateString([], { month: 'short', year: 'numeric' })}` : o.changedAt[p.id] ? 'own plan' : 'starter plan';
};
const upper = (x: string) => x[0].toUpperCase() + x.slice(1);

export default function Plans() {
  const { group } = useLocalSearchParams<{ group?: string }>();
  const all = useOwners();
  const owners = all?.filter((o) => !group || o.id === group);
  const [now] = useState(() => Date.now());
  const found = all && owners ? gaps(all, now).filter((g) => !g.talk && owners.some((o) => o.id === g.owner)).length : 0;
  const one = owners?.length === 1 ? owners[0] : undefined;
  return (
    <Page title="Plans" sub={group ? one?.name : undefined}>
      {!!owners && (
        <>
          <P>What to do, and in what order. Read one now, while it is calm, and make it fit you.</P>
          <Links
            rows={byDanger(PLANS, one?.dangers).map((p) => ({
              key: p.id, href: group ? `/plan/${p.id}?group=${group}` : `/plan/${p.id}`, icon: `${p.icon}-outline` as 'flame-outline', title: p.title,
              detail: one ? `${upper(stateOf(one, p))} · ${p.summary}` : owners.map((o) => `${o.name}: ${stateOf(o, p)}`).join(' · '),
            }))}
          />
          <Links rows={[{ href: group ? `/check-plans?group=${group}` : '/check-plans', icon: 'search-outline', title: 'Check my plans', detail: found ? `${found} ${found === 1 ? 'gap' : 'gaps'} to look at` : 'Nothing is missing' }]} />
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
