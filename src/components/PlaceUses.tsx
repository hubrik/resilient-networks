// Which groups a place matters to, and what each of their plans does there.
import type { Href } from 'expo-router';
import { useState } from 'react';
import { Text, View } from 'react-native';
import { PLANS, planOf } from '../content/plans';
import { getPlaces, useQuery, type Item } from '../db';
import { named } from '../lib/core/kind.ts';
import { sidesFor } from '../lib/core/plans.ts';
import { inPlans, usedBy, type PlanPart, type Spot } from '../lib/core/relevance.ts';
import { ourSide, useOwners, type Owner } from '../lib/plans';
import { useTheme } from '../lib/theme';
import { Links, type LinkRow } from './List';
import { typeName } from './PlaceInfo';
import { Button, H, P } from './ui';

const FEW = 5;
const spot = (i: Item & { group?: string }): Spot => ({ id: i.id, group_id: i.group_id, group: i.group, type: i.data.type, what: i.data.what, lat: i.data.lat, lon: i.data.lon });
/** Every moment of every plan, as this home or group has it. */
const planParts = (o: Owner): PlanPart[] => PLANS.flatMap((p) => sidesFor(p.sides, o.side).flatMap((side) => {
  const ours = ourSide(p, side, o);
  return side.moments.map((m) => ({ plan: p.id, moment: m.id, jobs: ours.jobs(m).shown, roles: ours.rolesAt(m) }));
}));

export function PlaceUses({ place }: { place: Item }) {
  const t = useTheme();
  const owners = useOwners();
  const places = useQuery((d): Promise<(Item & { group?: string })[] | null> => getPlaces(d), null);
  const [all, setAll] = useState(false);
  const me = places?.find((p) => p.id === place.id);
  if (!owners || !places || !me) return null;
  const uses = usedBy(spot(me), places.map(spot), owners);
  const danger = uses.filter((u) => u.saved.includes('hazard')).map((u) => u.name);
  const home = owners.some((o) => !o.id);
  const hoods = owners.filter((o) => o.side === 'hood').map((o) => o.id);
  // Whoever saved the place comes first, then the others who use it.
  const rank = (id: string) => { const n = uses.findIndex((u) => u.id === id); return n < 0 ? uses.length : n; };
  const sorted = [...owners].sort((a, b) => rank(a.id) - rank(b.id));
  const plans = sorted.flatMap((o) => inPlans(place.data, o, uses, hoods, planParts(o)).map((u): LinkRow & { who: string } => {
    const plan = planOf(u.plan)!;
    const moment = plan.sides.flatMap((s) => s.moments).find((m) => m.id === u.moment)!;
    return {
      who: o.id, key: `${o.id} ${u.plan} ${u.moment}`, icon: `${plan.icon}-outline` as 'flame-outline', title: `${plan.title} · ${moment.title}`,
      detail: [...u.jobs, u.roles.length ? `${u.roles.length === 1 ? 'Role' : 'Roles'} that use it: ${u.roles.join(', ')}` : ''].filter(Boolean).join('\n'),
      href: `/plan-moment?id=${u.plan}&group=${o.id}&moment=${u.moment}` as Href,
    };
  }));
  // One more is no longer than a button that says so.
  const shown = all || plans.length <= FEW + 1 ? plans : plans.slice(0, FEW);
  return (
    <>
      <H>{place.data.type === 'hazard' ? 'Who marked it' : 'Who uses it'}</H>
      <Links
        rows={uses.map((u) => ({
          key: u.id || 'home', href: (u.id ? `/group/${u.id}` : home ? '/plans' : '/places') as Href, icon: u.id ? 'people-outline' : home ? 'home-outline' : 'person-outline', title: u.name,
          detail: [owners.find((o) => o.id === u.id)?.type, ...(u.saved.length ? u.saved.map(typeName) : u.titles), u.called ? `saved as “${u.called}”` : ''].filter(Boolean).join(' · '),
          tone: u.saved.includes('hazard') ? t.redText : undefined,
        }))}
      />
      <H>In your plans</H>
      {danger.length > 0 && plans.length > 0 && <Text style={{ fontSize: 16, lineHeight: 22, color: t.redText }}>{`${danger.join(' and ')} marked it as a danger, but these plans still use it. Talk it over, and choose somewhere else if it is not safe.`}</Text>}
      {sorted.filter((o) => shown.some((r) => r.who === o.id)).map((o) => (
        <View key={o.id} style={{ gap: 8 }}>
          <H size={17}>{named(o)}</H>
          <Links rows={shown.filter((r) => r.who === o.id)} />
        </View>
      ))}
      {!plans.length && <P mute>{place.data.type === 'hazard' ? 'No plan sends anyone here.' : 'No plan uses it yet. Name it in one of a plan’s jobs or roles, and it shows here.'}</P>}
      {shown.length < plans.length && <Button label={`Show all ${plans.length}`} ghost onPress={() => setAll(true)} />}
    </>
  );
}
